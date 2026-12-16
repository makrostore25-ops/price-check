/* เช็คราคา — web app สำหรับมือถือและ HHT
   อ่าน PDF ใบ Price Change Check จากโฟลเดอร์ pdf/ ใน repo GitHub (เว็บเดียวกับแอป)
   ข้อมูลที่อ่านแล้วเก็บใน IndexedDB (ใช้ออฟไลน์ได้) · การติ๊กเปลี่ยนป้ายเก็บใน localStorage ของแต่ละเครื่อง */
(() => {
'use strict';
const CFG = Object.assign({ KEEP_DAYS: 14, ABNORMAL_PCT: 30 }, window.APP_CONFIG || {});
const $ = s => document.querySelector(s);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = n => n.toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const TM = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
const dayLbl = d => d.slice(0, 2) + ' ' + TM[+d.slice(3, 5) - 1];
const dnum = d => d.slice(6) + d.slice(3, 5) + d.slice(0, 2);
const params = new URLSearchParams(location.search);

if (window.pdfjsLib) pdfjsLib.GlobalWorkerOptions.workerSrc = 'vendor/pdf.worker.min.js';

// ---------- storage ----------
const LS = {
  get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v) } catch (e) { return d } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)) } catch (e) {} }
};
let checked = new Set(LS.get('pc-checked-v1', []));
const saveChecked = () => LS.set('pc-checked-v1', [...checked]);
const key = r => r.day + '|' + r.art + '|' + r.t;

const idb = () => new Promise((ok, no) => {
  try {
    const q = indexedDB.open('price-check', 1);
    q.onupgradeneeded = () => q.result.createObjectStore('days', { keyPath: 'day' });
    q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error);
  } catch (e) { no(e) }
});
async function dbAll() { try { const db = await idb(); return await new Promise((ok, no) => { const q = db.transaction('days').objectStore('days').getAll(); q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error) }) } catch (e) { return [] } }
async function dbPut(o) { try { const db = await idb(); db.transaction('days', 'readwrite').objectStore('days').put(o) } catch (e) {} }
async function dbDel(day) { try { const db = await idb(); db.transaction('days', 'readwrite').objectStore('days').delete(day) } catch (e) {} }

// ---------- data ----------
const DAYS = new Map(); // day -> {day, store, summary, rows, ok, fileId, modified, name}
let latest = null, byArt = new Map();
function rebuild() {
  const days = [...DAYS.keys()].sort((a, b) => dnum(a).localeCompare(dnum(b)));
  latest = days.length ? DAYS.get(days[days.length - 1]) : null;
  byArt = new Map();
  for (const d of days) for (const r of DAYS.get(d).rows) { r.day = d; (byArt.get(r.art) || byArt.set(r.art, []).get(r.art)).push(r) }
  // รายการซ้ำ: ราคาใหม่เท่ากับครั้งก่อนที่สินค้านี้ถูกปรับ → ป้ายบนชั้นควรเป็นราคานี้อยู่แล้ว
  for (const rs of byArt.values()) {
    let prev = null;
    for (const r of rs) { if (r.dir === 'S') continue; r.rep = prev && Math.abs(prev.n - r.n) < 1e-9 ? prev.day : ''; prev = r }
  }
  const store = latest && latest.store;
  $('#ttl').textContent = 'เช็คราคา' + (store ? ' · ' + store : '');
  document.title = $('#ttl').textContent;
  // drop checks of days no longer kept
  const keep = new Set(days); let changed = false;
  for (const k of checked) if (!keep.has(k.split('|')[0])) { checked.delete(k); changed = true }
  if (changed) saveChecked();
  render();
}
const pct = r => r.o ? (r.n - r.o) / r.o * 100 : 0;
const abn = r => r.dir !== 'S' && (!!r.al || Math.abs(pct(r)) >= CFG.ABNORMAL_PCT);
function verify(p) {
  const c = {}; for (const r of p.rows) if (r.dir !== 'S') c[r.div + r.dir] = (c[r.div + r.dir] || 0) + 1;
  const ks = Object.keys(p.summary).filter(x => x !== 'Total'); if (!ks.length) return null;
  return ks.every(x => (c[x + 'U'] || 0) === p.summary[x][0] && (c[x + 'D'] || 0) === p.summary[x][1]);
}
async function parsePdf(buf, label, onPage) {
  const doc = await pdfjsLib.getDocument({ data: new Uint8Array(buf), disableFontFace: true, isEvalSupported: false }).promise;
  let text = '';
  for (let p = 1; p <= doc.numPages; p++) {
    const tc = await (await doc.getPage(p)).getTextContent();
    text += PCParser.itemsToText(tc.items);
    if (onPage && (p % 4 === 0 || p === doc.numPages)) onPage(p, doc.numPages);
  }
  doc.destroy();
  const r = PCParser.parseText(text);
  if (!r.day || !r.rows.length) throw new Error(label + ': ไม่พบรายการราคา');
  return r;
}

// ---------- PDF source: โฟลเดอร์ pdf/ ใน repo GitHub (เว็บเดียวกับแอป) ----------
const nameDay = n => { const m = n.match(/(\d{2})-(\d{2})-(\d{4})/); return m ? m[0] : null };
const gh = (() => { // makrostore25-ops.github.io/price-check/ -> owner, repo
  const m = location.hostname.match(/^([^.]+)\.github\.io$/i); if (!m) return null;
  const seg = location.pathname.split('/').filter(Boolean);
  return { owner: CFG.GITHUB_OWNER || m[1], repo: CFG.GITHUB_REPO || seg[0] || (m[1] + '.github.io') };
})();
const folder = (CFG.PDF_FOLDER || 'pdf').replace(/^\/|\/$/g, '');
const configured = !!gh || params.has('repo');
async function listFiles() {
  // 1) ถาม GitHub ว่ามีไฟล์อะไรในโฟลเดอร์ pdf (ได้ชื่อไฟล์และ sha ที่เปลี่ยนเมื่อไฟล์ถูกแก้)
  if (gh) try {
    const res = await fetch(`https://api.github.com/repos/${gh.owner}/${gh.repo}/contents/${folder}?ref=${encodeURIComponent(CFG.BRANCH || 'main')}`, { cache: 'no-cache' });
    if (res.ok) { const l = (await res.json()).filter(f => f.type === 'file' && /\.pdf$/i.test(f.name)).map(f => ({ name: f.name, id: f.sha, size: f.size, url: folder + '/' + encodeURIComponent(f.name) + '?v=' + f.sha.slice(0, 12) })); l.full = true; return l }
  } catch (e) {}
  // 2) สำรอง (เช่น GitHub จำกัดจำนวนครั้ง): ลองหาไฟล์ตามชื่อมาตรฐานย้อนหลังทีละวัน
  const out = [], now = new Date();
  for (let i = 0; i < CFG.KEEP_DAYS * 2 && out.length < CFG.KEEP_DAYS; i++) {
    const d = new Date(now); d.setDate(now.getDate() - i);
    const ds = String(d.getDate()).padStart(2, '0') + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + d.getFullYear();
    const name = (CFG.PDF_PREFIX || 'Pricing_Store025_') + ds + '.pdf', url = folder + '/' + encodeURIComponent(name);
    try { const r = await fetch(url, { method: 'HEAD', cache: 'no-cache' }); if (r.ok) { const size = +r.headers.get('content-length') || 0; out.push({ name, size, id: size ? 'len:' + size : (r.headers.get('etag') || name), url: url + (size ? '?v=s' + size : '') }) } } catch (e) {}
  }
  if (!out.length && !navigator.onLine) throw new Error('offline');
  return out;
}
const PV = 2; // เวอร์ชันการอ่าน: เปลี่ยนเลขนี้เมื่อต้องการให้ทุกเครื่องอ่านไฟล์ใหม่ทั้งหมด
let syncing = false;
// ไฟล์เดิมหรือไม่: GitHub API ให้ sha, ทางสำรองให้แค่ขนาดไฟล์ — เทียบให้ถูกทั้งสองทาง ไม่ต้องอ่านไฟล์ใหม่ทุกครั้งที่สลับทาง
const isSha = id => /^[0-9a-f]{40}$/.test(String(id || ''));
function sameFile(o, f) {
  if (!o || o.pv !== PV || o.fileId === 'stale') return false;
  if (o.fileId === f.id) return true;
  if (isSha(f.id) && isSha(o.fileId)) return false;                  // GitHub บอกว่าไฟล์ถูกแก้จริง
  if (f.size && o.size) return f.size === o.size;                    // ข้ามทาง: ดูจากขนาดไฟล์
  return !isSha(f.id);                                               // ทางสำรองไม่รู้ขนาด: ใช้ของเดิมไปก่อน
}
try { navigator.storage && navigator.storage.persist && navigator.storage.persist() } catch (e) {} // ขอให้เบราว์เซอร์ไม่ลบข้อมูลเองตอนเครื่องเต็ม
async function sync(manual) {
  if (syncing) return;
  if (!configured) { showLocal(); return }
  syncing = true; $('#syncBtn').classList.add('spin');
  try {
    const listed = await listFiles(), full = !!listed.full;
    const files = listed.map(f => ({ ...f, day: nameDay(f.name) })).filter(f => f.day);
    const per = new Map(); for (const f of files) per.set(f.day, f);
    const want = [...per.values()].sort((a, b) => dnum(b.day).localeCompare(dnum(a.day))).slice(0, CFG.KEEP_DAYS);
    const todo = want.filter(f => { const o = DAYS.get(f.day); if (sameFile(o, f)) { if (o.fileId !== f.id && !isSha(o.fileId)) { o.fileId = f.id; dbPut(o) } return false } return true });
    let fail = 0;
    for (let i = 0; i < todo.length; i++) {
      const f = todo[i];
      banner(`กำลังอ่าน ${f.name} (${i + 1}/${todo.length})`, 0);
      const res = await fetch(f.url, { cache: 'no-store' });
      if (!res.ok) { fail++; continue } // เพิ่งอัป เว็บยังไม่อัปเดต: รอบหน้าค่อยอ่าน
      const buf = await res.arrayBuffer(), got = buf.byteLength; // วัดก่อน: pdf.js ส่ง buffer ไป worker แล้ว byteLength จะเป็น 0
      const p = await parsePdf(buf, f.name, (a, b) => banner(`กำลังอ่าน ${f.name} (${i + 1}/${todo.length})`, a / b));
      // ได้ไฟล์ไม่ตรงกับที่ GitHub บอก (เว็บยังส่งฉบับเก่า) → ยังไม่จำ sha รอบหน้าจะอ่านใหม่
      const stale = !!f.size && got !== f.size;
      const o = { day: p.day, store: p.store, summary: p.summary, rows: p.rows, ok: verify(p), fileId: stale ? 'stale' : f.id, size: got, name: f.name, pv: PV };
      DAYS.set(o.day, o); dbPut(o); if (stale) fail++;
      rebuild(); // ใช้งานได้ทันทีหลังอ่านไฟล์ล่าสุดเสร็จ ไม่ต้องรอครบทุกไฟล์
    }
    // ลบวันเก่าเฉพาะเมื่อได้รายชื่อไฟล์ครบจาก GitHub (ทางสำรองอาจหาไม่ครบเพราะเน็ตสะดุด → ห้ามลบ ไม่งั้นต้องโหลดใหม่)
    if (want.length && full) { const keep = new Set(want.map(f => f.day)); for (const d of [...DAYS.keys()]) if (!keep.has(d)) { DAYS.delete(d); dbDel(d) } }
    LS.set('pc-synced', Date.now());
    banner(fail ? `มี ${fail} ไฟล์ที่เพิ่งอัปและเว็บยังไม่พร้อม — รอ 1–2 นาทีแล้วกดรีเฟรช` : null); rebuild();
    if (manual && !fail) toast(todo.length ? `อัปเดตแล้ว ${todo.length} ไฟล์` : 'ข้อมูลล่าสุดแล้ว');
  } catch (e) {
    console.error(e);
    const off = !navigator.onLine || /Failed to fetch|NetworkError|offline/i.test(e.message);
    banner(off ? 'ออฟไลน์อยู่ — ใช้ข้อมูลที่เก็บไว้ในเครื่อง' : 'ดึงไฟล์ PDF ไม่สำเร็จ — ลองกดรีเฟรชอีกครั้ง', null, !off);
    rebuild();
  } finally { syncing = false; $('#syncBtn').classList.remove('spin') }
}
function showLocal() {
  $('#localBox').hidden = false;
  if (!configured) banner('ยังไม่ได้เปิดจาก GitHub Pages — ทดสอบด้วยการเลือกไฟล์ PDF จากเครื่องได้', null);
}
$('#localFile').addEventListener('change', async e => {
  const fs = [...e.target.files]; e.target.value = '';
  for (let i = 0; i < fs.length; i++) {
    try {
      const p = await parsePdf(await fs[i].arrayBuffer(), fs[i].name, (a, b) => banner(`กำลังอ่าน ${fs[i].name} (${i + 1}/${fs.length})`, a / b));
      const o = { day: p.day, store: p.store, summary: p.summary, rows: p.rows, ok: verify(p), fileId: 'local', name: fs[i].name };
      DAYS.set(o.day, o); dbPut(o);
    } catch (err) { toast(fs[i].name + ' อ่านไม่ได้') }
  }
  banner(null); rebuild();
});

// ---------- ฐานข้อมูลสินค้า: บาร์โค้ด → ART.NO (ชุดเดียวกับแอปขอป้ายราคา) ----------
// กฎเดียวกับแอป price-tag:
//  • 13 หลัก ขึ้นต้น 250000 → หลักที่ 7–12 คือ ART.NO   (2500002503151 → 250315)
//  • 8 หลัก ขึ้นต้น 2 → หลักที่ 2–7                      (27593509 → 759350)
//  • บาร์โค้ดอื่น (EAN 13 หลักของผู้ผลิต ฯลฯ) → ค้นในฐานข้อมูลสินค้า
const strip0 = x => x.replace(/^0+(?=.)/, '');
const art13 = c => /^250000\d{7}$/.test(c) ? strip0(c.slice(6, 12)) : '';
const art8 = c => /^2\d{7}$/.test(c) ? strip0(c.slice(1, 7)) : '';
const byBarcode = new Map(), master = new Map(); // barcode -> [art], art -> {d, dept}
let prodInfo = { version: '', count: 0 };
function indexProducts(obj) {
  byBarcode.clear(); master.clear();
  for (const [bc, art, descr, dept] of obj.items || []) {
    const a = +String(art).replace(/\D/g, ''); if (!a) continue;
    if (!master.has(a)) master.set(a, { d: String(descr || ''), dept: String(dept || ''), bc: '' });
    if (!bc) continue;
    const mm = master.get(a); if (!mm.bc) mm.bc = String(bc).trim();
    const k = strip0(String(bc).trim()), arr = byBarcode.get(k);
    if (!arr) byBarcode.set(k, [a]); else if (!arr.includes(a)) arr.push(a);
  }
  prodInfo = { version: obj.version || obj.updated || '', count: master.size };
}
const PC_KEY = location.origin + '/__pc_products__', PT_KEY = location.origin + '/__ptag_products__';
async function loadProducts() {
  // 1) สำเนาในเครื่อง (ของแอปนี้ หรือของแอปขอป้ายราคาที่อยู่เว็บเดียวกัน)
  try {
    const c = await caches.open('pc-products-v1'); let r = await c.match(PC_KEY);
    if (!r) { const pt = await caches.open('ptag-db-v2'); r = await pt.match(PT_KEY) }
    if (r) indexProducts(await r.json());
  } catch (e) {}
  refreshProducts();
}
async function saveProducts(obj) { try { const c = await caches.open('pc-products-v1'); await c.put(PC_KEY, new Response(JSON.stringify(obj), { headers: { 'content-type': 'application/json' } })) } catch (e) {} }
async function refreshProducts() {
  // 2) ฐานข้อมูลล่าสุดจาก Google Sheet ของแอปขอป้ายราคา
  if (CFG.PRODUCTS_SHEET_URL) try {
    const res = await fetch(`${CFG.PRODUCTS_SHEET_URL}?action=products&v=${encodeURIComponent(prodInfo.version)}`, { cache: 'no-store' });
    const d = JSON.parse(await res.text());
    if (d.ok) { if (!d.same) { const obj = { version: d.version, items: d.items || [] }; indexProducts(obj); saveProducts(obj) } return }
  } catch (e) {}
  // 3) สำรอง: ไฟล์ products.json
  if (!prodInfo.count && CFG.PRODUCTS_JSON_URL) try {
    const res = await fetch(CFG.PRODUCTS_JSON_URL, { cache: 'no-cache' });
    if (res.ok) { const j = await res.json(); const obj = { version: j.updated || '', items: j.items || [] }; indexProducts(obj); saveProducts(obj) }
  } catch (e) {}
}
// แปลงสิ่งที่สแกน/พิมพ์ เป็น ART.NO ที่น่าจะใช่ที่สุด
function resolveArt(code) {
  const c = String(code).replace(/\D/g, ''); if (!c) return null;
  const cand = [];
  const push = a => { a = +a; if (a && !cand.includes(a)) cand.push(a) };
  push(art13(c)); (byBarcode.get(strip0(c)) || []).forEach(push); push(art8(c));
  if (c.length <= 7) push(c); // พิมพ์ ART.NO เอง
  if (!cand.length) return { art: null, code: c, via: '' };
  const inToday = a => latest && latest.rows.some(r => r.art === a && r.dir !== 'S');
  const inLatest = a => latest && latest.rows.some(r => r.art === a);
  const art = cand.find(inToday) || cand.find(inLatest) || cand.find(a => byArt.has(a)) || cand[0];
  return { art, code: c, via: c.length > 7 ? c : '' };
}

// ---------- ติ๊กร่วมกันทุกเครื่อง + ส่งให้หน้าผู้จัดการ (Google Sheet) ----------
const SHARE = !!CFG.CHECK_SHEET_URL;
// ชื่อพนักงานจำไว้แค่ในแท็บที่เปิดอยู่: ปิดเบราว์เซอร์/แท็บแล้วเปิดใหม่ หรือพักหน้าจอเกิน 30 นาที จะถามชื่อใหม่
const SS = { get: k => { try { return sessionStorage.getItem(k) || '' } catch (e) { return '' } }, set: (k, v) => { try { sessionStorage.setItem(k, v) } catch (e) {} } };
try { localStorage.removeItem('pc-name') } catch (e) {}
const NAME_IDLE = 30 * 60e3; let hiddenAt = 0;
let staff = SS.get('pc-name'), outbox = LS.get('pc-outbox', []), flushing = false;
const justSent = new Map(); // key -> เวลาที่ส่ง (กันข้อมูลชีตที่ยังไม่อัปเดตมาทับ)
const who = new Map(); // key -> ชื่อคนที่ติ๊ก
const dev = LS.get('pc-dev', '') || (() => { const d = Math.random().toString(36).slice(2, 8); LS.set('pc-dev', d); return d })();
// ---------- โหมดผู้ใช้: change = เปลี่ยนป้าย (ติ๊ก/นับความคืบหน้า), view = ดูอย่างเดียว ----------
let role = ({ view: 'view', change: 'change' })[new URLSearchParams(location.search).get('mode')] || SS.get('pc-role');
if (role) SS.set('pc-role', role);
const VIEW = () => role === 'view';
function applyRole() {
  document.body.classList.toggle('view', VIEW());
  $('#roleBtn').textContent = VIEW() ? '🔍 ดูอย่างเดียว ⇄' : role ? '🏷️ เปลี่ยนป้าย ⇄' : 'เลือกโหมด';
  const m = document.querySelector('meta[name=theme-color]'); if (m) m.content = VIEW() ? '#0a4f47' : '#2a0f3d';
  subLine(); if ($('#detail').hidden) render(); else if (detailArt) openDetail(detailArt);
}
function askRole() { const d = $('#roleDlg'); if (!d.open) d.showModal() }
$('#roleDlg').addEventListener('click', e => {
  const b = e.target.closest('[data-role]'); if (!b) return;
  role = b.dataset.role; SS.set('pc-role', role); $('#roleDlg').close(); applyRole();
  if (!VIEW() && !staff) askName(); else refocus();
});
$('#roleBtn').addEventListener('click', askRole);
function setCheck(k, on) {
  if (VIEW()) return false;
  if (SHARE && !staff) { askName(); toast('ใส่ชื่อก่อนจึงจะเปลี่ยนป้ายได้'); return false } // โหมดเปลี่ยนป้าย: ต้องมีชื่อก่อนเสมอ
  on ? checked.add(k) : checked.delete(k); saveChecked();
  if (!SHARE) return true;
  const [day, art, t] = k.split('|'), d = DAYS.get(day), r = d && d.rows.find(x => x.art === +art && x.t === t);
  outbox = outbox.filter(x => x.k !== k).concat([{ k, day, art: +art, t, on: on ? 1 : 0, name: staff || 'ไม่ระบุชื่อ', dev, div: r ? r.div : '', desc: r ? r.desc : '', o: r ? r.o : '', n: r ? r.n : '' }]);
  LS.set('pc-outbox', outbox); on ? who.set(k, staff) : who.delete(k); if (!setCheck.hold) flush();
  return true;
}
async function flush() {
  if (!SHARE || flushing || !outbox.length || !navigator.onLine) return;
  flushing = true; const batch = outbox.slice(0, 200); let ok = false;
  try {
    const res = await fetch(CFG.CHECK_SHEET_URL, { method: 'POST', body: JSON.stringify({ events: batch }) });
    const j = await res.json();
    if (j.ok) { ok = true; outbox = outbox.filter(x => !batch.includes(x)); LS.set('pc-outbox', outbox); const t = Date.now(); batch.forEach(x => justSent.set(x.k, t)) }
  } catch (e) {} finally { flushing = false }
  if (outbox.length) setTimeout(flush, ok ? 300 : 8000);
}
async function pullShared() {
  if (!SHARE || !latest) return;
  try {
    const res = await fetch(`${CFG.CHECK_SHEET_URL}?action=state&day=${encodeURIComponent(latest.day)}`, { cache: 'no-store' });
    const j = await res.json(); if (!j.ok) return;
    const pend = new Set(outbox.map(x => x.k)); let ch = false;
    for (const [k, v] of Object.entries(j.items || {})) {
      if (pend.has(k) || Date.now() - (justSent.get(k) || 0) < 45e3) continue;
      v[0] ? who.set(k, v[1]) : who.delete(k);
      if (v[0] && !checked.has(k)) { checked.add(k); ch = true } else if (!v[0] && checked.has(k)) { checked.delete(k); ch = true }
    }
    // ชีตคือข้อมูลจริง: ติ๊กที่อยู่ในเครื่องแต่ไม่มีในชีต (เช่น ลบแถวในชีตทิ้ง) ให้เอาออก ยกเว้นที่ยังส่งไม่ถึงชีต
    const pre = latest.day + '|', items = j.items || {};
    for (const k of [...checked]) {
      if (!k.startsWith(pre) || k in items || pend.has(k) || Date.now() - (justSent.get(k) || 0) < 45e3) continue;
      checked.delete(k); who.delete(k); ch = true;
    }
    if (ch) { saveChecked(); if ($('#detail').hidden) render(); else if (detailArt) openDetail(detailArt) }
  } catch (e) {}
}
function askName() {
  if (!SHARE) return;
  const d = $('#nameDlg'); if (d.open) return; $('#nameView').hidden = VIEW(); $('#nameIn').value = staff; d.showModal(); setTimeout(() => $('#nameIn').focus(), 50);
}
$('#nameForm').addEventListener('submit', e => {
  e.preventDefault(); const v = $('#nameIn').value.trim(); if (!v) return;
  staff = v; SS.set('pc-name', v); $('#nameDlg').close(); subLine(); refocus();
});
$('#ttl').addEventListener('click', askName);
$('#nameDlg').addEventListener('cancel', e => { if (!VIEW()) e.preventDefault() }); // โหมดเปลี่ยนป้าย: ปิดหน้าใส่ชื่อไม่ได้จนกว่าจะใส่ชื่อ
$('#nameView').addEventListener('click', () => { $('#nameDlg').close(); role = 'view'; SS.set('pc-role', role); applyRole(); refocus() });
if (SHARE) {
  setInterval(() => { if (!document.hidden) { flush(); pullShared() } }, 20e3);
  window.addEventListener('online', flush);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { hiddenAt = Date.now(); return }
    if (hiddenAt && Date.now() - hiddenAt > NAME_IDLE) { staff = ''; SS.set('pc-name', ''); role = ''; SS.set('pc-role', ''); applyRole(); askRole() }
    hiddenAt = 0; flush(); pullShared();
  });
}

// ---------- UI helpers ----------
let bannerTxt = null;
function banner(text, frac, err) {
  const b = $('#banner'); bannerTxt = text;
  if (!text) { b.hidden = true; renderBannerWarn(); return }
  b.hidden = false; b.className = 'banner' + (err ? ' err' : '');
  b.innerHTML = esc(text) + (frac != null ? `<div class="bar2"><u style="width:${Math.round(frac * 100)}%"></u></div>` : '');
}
function renderBannerWarn() {
  if (bannerTxt || !latest || latest.ok !== false) return;
  const b = $('#banner'); b.hidden = false; b.className = 'banner err';
  b.textContent = `⚠ ไฟล์ ${dayLbl(latest.day)} อ่านแล้วยอดขึ้น/ลงไม่ตรงกับใบปะหน้า — เช็คกับใบ PDF ก่อนใช้`;
}
const toast = t => { const e = $('#toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove('on'), 2000) };
function subLine() {
  if (!latest) { $('#sub').textContent = configured ? 'ยังไม่มีข้อมูล — อัป PDF ลงโฟลเดอร์ pdf ใน GitHub' : 'โหมดทดสอบ'; return }
  const t = LS.get('pc-synced', 0), tt = t ? new Date(t).toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' }) + ' น. · ' : '';
  $('#sub').textContent = `อัปเดต ${tt}ใบวันที่ ${dayLbl(latest.day)} ${latest.day.slice(6)}${SHARE && !VIEW() ? ' · ' + (staff || 'ไม่ระบุชื่อ') : ''}`;
}

// ---------- list mode ----------
const st = { pending: true, abn: false, div: '', q: '', lim: 120 };
let mode = ['scan', 'list'].includes(params.get('mode')) ? params.get('mode') : LS.get('pc-mode', 'list');
function rowsToday() { return latest ? latest.rows.filter(r => r.dir !== 'S') : [] }
function filtered() {
  const q = st.q.trim().toLowerCase();
  // ตอนค้นหา: หาจากทุกรายการของวันนั้น ไม่สนปุ่มกรอง (จะได้ไม่หาไม่เจอเพราะกรองแผนกค้างไว้)
  if (q) return rowsToday().filter(r => String(r.art).includes(q) || r.desc.toLowerCase().includes(q));
  return rowsToday().filter(r => (!st.pending || !checked.has(key(r))) && (!st.abn || abn(r)) && (!st.div || r.div === st.div));
}
function render() {
  subLine(); renderBannerWarn();
  document.body.classList.toggle('scan', mode === 'scan');
  $('#modeBtn').classList.toggle('on', mode === 'scan');
  $('#modeBtn').setAttribute('aria-label', mode === 'scan' ? 'กลับไปโหมดรายการ' : 'เปิดโหมดสแกน');
  $('#listView').hidden = mode === 'scan'; $('#scanView').hidden = mode !== 'scan'; $('#scanHint').hidden = mode !== 'scan';
  $('#q').placeholder = mode === 'scan' ? 'สแกน หรือพิมพ์ ART.NO' : 'สแกน หรือค้นหาสินค้า';
  mode === 'scan' ? renderScan() : renderList();
}
const DIVINFO = {
  'F&V': ['🥬', 'ผักและผลไม้'], FV: ['🥬', 'ผักและผลไม้'], BUT: ['🥩', 'เนื้อสัตว์'], FISH: ['🐟', 'อาหารทะเล'], BK: ['🥐', 'เบเกอรี่'],
  FZ: ['🧊', 'แช่แข็งและนม'], DF1: ['🥫', 'ของแห้ง · เครื่องดื่ม'], DF2: ['🍪', 'ขนม · เครื่องสำอาง'],
  NF1: ['🔌', 'ไฟฟ้า · เครื่องเขียน'], NF2: ['🏠', 'ของใช้ในบ้าน · สิ่งทอ'], DRUG: ['💊', 'ยา']
};
const divCode = d => String(d || '').replace(/^\d+\./, '');
const divInfo = d => DIVINFO[divCode(d).toUpperCase()] || ['📦', ''];
function openDiv(d) { st.div = d; st.lim = 120; if (history.state !== 'div') history.pushState('div', ''); renderList(); scrollTo(0, 0) }
function closeDiv() { st.div = ''; renderList(); scrollTo(0, 0) }
function renderDivs(all, divs) {
  return '<div class="dgrid">' + divs.map(d => {
    const rs = all.filter(r => r.div === d), left = rs.filter(r => !checked.has(key(r))).length, n = rs.length, [ic, th] = divInfo(d);
    const rpl = rs.filter(r => r.rep && !checked.has(key(r))).length;
    const up = rs.filter(r => r.dir === 'U').length, ab = rs.filter(abn).length, pc = n ? Math.round((n - left) / n * 100) : 0;
    return `<button class="dcard${left ? '' : ' fin'}" data-div="${esc(d)}"><span class="ic" aria-hidden="true">${ic}</span>`
      + `<span class="dn2"><b>${esc(divCode(d))}</b><small>${esc(th)}</small></span>`
      + `<span class="cnt">${VIEW() ? `<b>${n.toLocaleString()}</b> <small>รายการที่ปรับ</small>` : left ? `<b>${left.toLocaleString()}</b> <small>เหลือ / ${n.toLocaleString()}</small>` : '<b class="ok">✓ ครบ</b> <small>' + n.toLocaleString() + ' รายการ</small>'}</span>`
      + `<span class="pbar"><u style="width:${pc}%"></u></span>`
      + `<span class="mini"><i class="up">▲${up}</i><i class="dn">▼${n - up}</i>${ab ? `<i class="ab">⚠${ab}</i>` : ''}${rpl ? `<i class="rp">🔁${rpl}</i>` : ''}</span></button>`;
  }).join('') + '</div>';
}
function bulkRep() {
  const rs = rowsToday().filter(r => r.div === st.div && r.rep && !checked.has(key(r))); if (!rs.length) return;
  if (!staff) { askName(); return }
  if (!confirm(`ติ๊ก "เปลี่ยนแล้ว" ${rs.length.toLocaleString()} รายการซ้ำของแผนก ${divCode(st.div)}?\n\nรายการเหล่านี้ราคาใหม่เท่ากับครั้งก่อน ป้ายบนชั้นควรเป็นราคาใหม่อยู่แล้ว\nถ้าเจอป้ายไหนยังเป็นราคาเก่า ให้เปลี่ยนป้ายนั้นด้วย`)) return;
  setCheck.hold = true; try { for (const r of rs) setCheck(key(r), true) } finally { setCheck.hold = false }
  flush(); renderList(); toast(`ติ๊กแล้ว ${rs.length.toLocaleString()} รายการ`);
}
function renderList() {
  const all = rowsToday(), divs = [...new Set(all.map(r => r.div))].sort((a, b) => parseInt(a) - parseInt(b));
  const rs = filtered();
  const grid = !st.div && !st.q.trim() && !st.abn;
  if (latest && grid && VIEW()) {
    // ดูอย่างเดียว: ไม่ต้องมีการ์ดแผนก แค่สแกน/ค้นหา แล้วเห็นราคาและประวัติ
    $('#list').innerHTML = `<div class="welcome vw"><b>🔍 สแกนหรือพิมพ์ ART.NO</b>เพื่อดูราคาใหม่ กราฟ และประวัติการปรับราคา<br><small>ใบวันที่ ${dayLbl(latest.day)} ${latest.day.slice(6)} · ปรับราคา ${all.length.toLocaleString()} รายการ</small></div>`
      + (recent.length ? `<h2 class="dhead0">ดูล่าสุด</h2><div class="recl">` + recent.map(x => {
        const r = (byArt.get(x.art) || []).filter(y => y.dir !== 'S').slice(-1)[0];
        return `<button class="rec" data-a="${x.art}"><i style="background:${!r ? '#8b7a90' : r.dir === 'U' ? 'var(--up)' : 'var(--dn)'}">${!r ? '–' : r.dir === 'U' ? '▲' : '▼'}</i><span>${esc(x.name)}</span><small>${r ? fmt(r.n) : 'ไม่มีการปรับ'}</small></button>`;
      }).join('') + '</div>' : '');
    return;
  }
  if (latest && grid) { $('#list').innerHTML = `<h2 class="dhead0">เลือกแผนก</h2>` + renderDivs(all, divs); return }
  const head = st.div && !st.q.trim() ? (() => { const [ic, th] = divInfo(st.div), n = all.filter(r => r.div === st.div), left = n.filter(r => !checked.has(key(r))).length;
    return `<div class="dhead"><button class="dback" id="dBack" aria-label="กลับไปเลือกแผนก">‹</button><span class="ic" aria-hidden="true">${ic}</span><span class="dn2"><b>${esc(divCode(st.div))}</b><small>${esc(th)}</small></span><span class="cnt">${VIEW() ? `<b>${n.length.toLocaleString()}</b> <small>รายการที่ปรับ</small>` : `<b>${left.toLocaleString()}</b> <small>/ ${n.length.toLocaleString()}</small>`}</span></div>`
      + (() => { const rp = VIEW() ? 0 : n.filter(r => r.rep && !checked.has(key(r))).length; return rp ? `<button class="bulk" id="bulkRep"><span>🔁 ติ๊กรายการซ้ำทั้งหมด <b>${rp.toLocaleString()}</b> รายการ</span><small>ราคาใหม่เท่ากับครั้งก่อน · ป้ายเดิมใช้ได้</small></button>` : '' })() })() : '';
  if (!latest) { $('#list').innerHTML = `<div class="welcome"><b>ยังไม่มีข้อมูล</b>${configured ? 'อัปไฟล์ PDF ลงโฟลเดอร์ pdf ใน repo GitHub แล้วกดปุ่มรีเฟรชมุมขวาบน' : 'เลือกไฟล์ PDF ทดสอบด้านล่าง'}</div>`; return }
  if (!rs.length) { $('#list').innerHTML = head + `<p class="empty">${st.pending && !st.q && !st.div && !st.abn ? 'เปลี่ยนป้ายครบทุกรายการแล้ว' : 'ไม่มีรายการตามตัวกรองนี้'}</p>`; return }
  let h = head, lastD = head ? st.div : '', lastP = '', lastG = '';
  for (const r of rs.slice(0, st.lim)) {
    if (r.div !== lastD) { lastD = r.div; lastP = ''; lastG = ''; h += `<div class="grp div">${divInfo(r.div)[0]} ${esc(r.div)}</div>` }
    if (r.dept && r.dept !== lastP) { lastP = r.dept; lastG = ''; h += `<div class="grp dept">${esc(String(r.dept).replace(/^\d+\s*/, ''))}</div>` }
    if (r.grp !== lastG) { lastG = r.grp; h += `<div class="grp">${esc(r.grp)}</div>` }
    h += itemHtml(r);
  }
  if (rs.length > st.lim) h += `<button class="more" id="more">แสดงเพิ่ม (อีก ${(rs.length - st.lim).toLocaleString()} รายการ)</button>`;
  $('#list').innerHTML = h;
}
function itemHtml(r) {
  const on = checked.has(key(r)), c = r.dir === 'U' ? 'up' : 'dn', a = r.dir === 'U' ? '▲' : '▼';
  return `<div class="item${on ? ' done' : ''}"><input type="checkbox" data-k="${esc(key(r))}" ${on ? 'checked' : ''} aria-label="เปลี่ยนป้ายแล้ว ${r.art}">`
    + `<button class="nm" data-a="${r.art}"><b>${esc(r.desc)}</b><small>${r.rep ? `<span class="tag rp" title="ราคาใหม่เท่ากับใบวันที่ ${r.rep}">🔁 ซ้ำ ${+r.rep.slice(0, 2)}/${+r.rep.slice(3, 5)}</span>` : ''}${abn(r) ? `<span class="tag w">⚠ ${pct(r) > 0 ? '+' : ''}${pct(r).toFixed(0)}%</span>` : ''}${r.art} · ${esc(r.t.slice(0, 5))}</small></button>`
    + `<span class="px"><s>${fmt(r.o)}</s><b class="${c}">${a} ${fmt(r.n)}</b></span></div>`;
}
$('#list').addEventListener('change', e => {
  const c = e.target.closest('input[data-k]'); if (!c) return;
  if (setCheck(c.dataset.k, c.checked) === false) { c.checked = !c.checked; return }
  c.closest('.item').classList.toggle('done', c.checked);
  const hb = $('#list .dhead .cnt b'); if (hb && st.div) hb.textContent = rowsToday().filter(r => r.div === st.div && !checked.has(key(r))).length.toLocaleString();
});
$('#list').addEventListener('click', e => {
  { const rc = e.target.closest('.rec'); if (rc) { openDetail(+rc.dataset.a); return } }
  if (e.target.id === 'more') { st.lim += 120; renderList(); return }
  if (e.target.closest('#bulkRep')) { bulkRep(); return }
  if (e.target.closest('#dBack')) { history.state === 'div' ? history.back() : closeDiv(); return }
  const dc = e.target.closest('.dcard'); if (dc) { openDiv(dc.dataset.div); return }
  const n = e.target.closest('.nm'); if (n) openDetail(+n.dataset.a);
});

// ---------- scan mode ----------
let recent = LS.get('pc-recent', []), current = null; // current = {art, state}
function lookup(code) {
  if (!latest) return null;
  const res = resolveArt(code); if (!res) return null;
  if (!res.art) return { art: null, r: null, code: res.code };
  const r = latest.rows.find(x => x.art === res.art && x.dir !== 'S') || latest.rows.find(x => x.art === res.art);
  return { art: res.art, r, code: res.via };
}
function renderScan() {
  const box = $('#result');
  if (!latest) { box.innerHTML = `<div class="welcome"><b>ยังไม่มีข้อมูล</b>อัปไฟล์ PDF ลงโฟลเดอร์ pdf ใน GitHub ก่อน แล้วค่อยสแกน</div>`; $('#recent').innerHTML = ''; return }
  if (!current) box.innerHTML = `<div class="welcome"><b>พร้อมสแกน</b>ใบวันที่ ${dayLbl(latest.day)} · เหลือ ${rowsToday().filter(r => !checked.has(key(r))).length.toLocaleString()} รายการที่ยังไม่เปลี่ยนป้าย</div>`;
  else {
    const { art, r } = current;
    if (!art) box.innerHTML = `<div class="rcard"><div class="rhead none">ไม่รู้จักบาร์โค้ดนี้</div><div class="rbody"><span class="n">${esc(current.code)}</span><span class="m">${prodInfo.count ? 'ไม่พบในฐานข้อมูลสินค้า ลองพิมพ์ ART.NO แทน' : 'ยังโหลดฐานข้อมูลสินค้าไม่ได้ ลองพิมพ์ ART.NO แทน'}</span></div></div>`;
    else if (!r) { const m = master.get(art); box.innerHTML = `<div class="rcard"><div class="rhead none">ไม่อยู่ในใบปรับราคาวันนี้</div><div class="rbody"><span class="n">${esc(m ? m.d : 'ART.NO ' + art)}</span><span class="m">ART.NO ${art}${current.code ? ' · สแกน ' + esc(current.code) : ''} · ไม่ต้องเปลี่ยนป้าย</span></div></div>` }
    else if (r.dir === 'S') box.innerHTML = `<div class="rcard"><div class="rhead none">ราคาไม่เปลี่ยน</div><div class="rbody"><span class="n">${esc(r.desc)}</span><span class="m">ART.NO ${r.art} · ${esc(r.div)}</span><div class="rprice"><span class="now">${fmt(r.n)}</span></div></div></div>`;
    else {
      const on = checked.has(key(r)), up = r.dir === 'U', c = up ? 'var(--up)' : 'var(--dn)', d = r.n - r.o;
      box.innerHTML = `<div class="rcard"><div class="rhead ${on ? 'done' : 'need'}">${on ? '✓ เปลี่ยนป้ายแล้ว' : `ต้องเปลี่ยนป้าย · ราคา${up ? 'ขึ้น' : 'ลง'}`}${abn(r) ? ' · ⚠' : ''}</div>`
        + `<div class="rbody"><span class="n">${esc(r.desc)}</span><span class="m">ART.NO ${r.art} · ${esc(r.div)} · Stock ${r.st.toLocaleString()}${current.code ? '<br>สแกน ' + esc(current.code) : ''}</span>`
        + `<div class="rprice"><div><span class="m">ราคาใหม่</span><div class="now" style="color:${c}">${fmt(r.n)}</div></div><div class="old"><s>${fmt(r.o)}</s><span style="color:${c}">${up ? '▲ +' : '▼ −'}${fmt(Math.abs(d))}</span></div></div></div></div>`
        + `<div class="acts"><button class="btn pri${on ? ' undo' : ''}" id="doneBtn">${on ? 'ยกเลิกติ๊ก' : '<svg viewBox="0 0 24 24" aria-hidden="true" style="width:26px;height:26px;stroke-width:2.8"><path d="M5 12l5 5L20 7"/></svg>เปลี่ยนแล้ว'}</button><button class="btn" id="skipBtn">${on ? 'ถัดไป' : 'ข้าม'}</button></div>` + tagBtn(r.art, 'sTag');
    }
  }
  $('#recent').innerHTML = recent.length ? recent.map(x => {
    const r = latest.rows.find(y => y.art === x.art && y.dir !== 'S');
    const on = r && checked.has(key(r)), col = !r ? '#8b7a90' : on ? 'var(--ok)' : 'var(--brass)';
    const st = !r ? 'ไม่ต้องเปลี่ยน' : on ? `${fmt(r.o)} → ${fmt(r.n)}` : 'ยังไม่เปลี่ยน';
    return `<button class="rec" data-a="${x.art}"><i style="background:${col}">${!r ? '–' : on ? '✓' : '!'}</i><span>${esc(x.name)}</span><small style="color:${!r ? 'var(--mute)' : on ? 'var(--dn)' : 'var(--warn)'}">${st}</small></button>`;
  }).join('') : '<p class="empty" style="padding:16px">ยังไม่มีการสแกน</p>';
}
// สแกนตัวเดิมซ้ำ (ห่างกันเกิน 1 วินาที กันเครื่องยิงเบิ้ล) = กด "เปลี่ยนป้ายแล้ว"
let lastScan = { art: null, t: 0 };
function isRescan(art) { const ok = art && lastScan.art === art && Date.now() - lastScan.t > 1000; lastScan = { art, t: Date.now() }; return ok }
function doScan(code) {
  const res = lookup(code);
  if (!res) { toast('ไม่พบข้อมูล'); return }
  if (res.art) lastCode = { art: res.art, code: String(code).replace(/\D/g, '') };
  const again = isRescan(res.art);
  if (!VIEW() && again && current && current.r && res.r && current.art === res.art && res.r.dir !== 'S' && !checked.has(key(res.r))) {
    if (setCheck(key(res.r), true) === false) return; if (navigator.vibrate) navigator.vibrate(40);
    toast('✓ เปลี่ยนป้ายแล้ว (สแกนซ้ำ) · สแกนตัวถัดไปได้เลย'); current = null; lastScan.art = null; renderScan(); refocus(); return;
  }
  current = res;
  if (res.art) {
    const m = master.get(res.art), name = res.r ? res.r.desc : m ? m.d : 'ART.NO ' + res.art;
    recent = [{ art: res.art, name }].concat(recent.filter(x => x.art !== res.art)).slice(0, 8); LS.set('pc-recent', recent);
  }
  if (navigator.vibrate) navigator.vibrate(!res.art ? 300 : res.r && res.r.dir !== 'S' && !checked.has(key(res.r)) ? [60, 40, 60] : 40);
  renderScan(); refocus();
  if (res.art && !res.r) maybeNewer(res.art);
}
function refocus() { if (!$('#detail').hidden) return; const q = $('#q'); if (mode === 'scan') q.value = ''; kbOff(q); setTimeout(() => q.focus({ preventScroll: true }), 30) }
$('#scanView').addEventListener('click', e => {
  if (e.target.closest('#doneBtn') && current && current.r) {
    const k = key(current.r); setCheck(k, !checked.has(k));
    if (checked.has(k)) { toast('บันทึกแล้ว · สแกนตัวถัดไปได้เลย'); current = null }
    renderScan(); refocus(); return;
  }
  if (e.target.closest('#skipBtn')) { current = null; renderScan(); refocus(); return }
  const rc = e.target.closest('.rec'); if (rc) openDetail(+rc.dataset.a);
});

// หาไม่เจอ: อาจมีไฟล์ใหม่กว่าที่อยู่ในเครื่อง → เช็คไฟล์ใหม่ให้เลย
function maybeNewer(art) {
  const since = Date.now() - LS.get('pc-synced', 0);
  if (configured && since > 60e3 && !syncing) { toast(`ไม่พบ ${art} ในใบวันที่ ${latest ? dayLbl(latest.day) : '-'} · กำลังเช็คไฟล์ใหม่…`); sync(true) }
}
// ---------- แป้นพิมพ์: ช่องสแกนไม่เปิดแป้นพิมพ์เอง ต้องกดปุ่มแป้นพิมพ์ ----------
const kbBtnOf = q => q.id === 'dq' ? $('#dkbBtn') : $('#kbBtn');
function kbOff(q) { q.setAttribute('inputmode', 'none'); kbBtnOf(q).setAttribute('aria-pressed', 'false') }
function kbToggle(q) {
  if (q.getAttribute('inputmode') !== 'none') { kbOff(q); q.blur(); setTimeout(() => q.focus({ preventScroll: true }), 30); return }
  q.setAttribute('inputmode', q.id === 'q' && mode === 'list' ? 'text' : 'numeric'); kbBtnOf(q).setAttribute('aria-pressed', 'true');
  q.blur(); setTimeout(() => q.focus(), 30);
}
$('#kbBtn').addEventListener('click', () => kbToggle($('#q')));
$('#dkbBtn').addEventListener('click', () => kbToggle($('#dq')));
['#q', '#dq'].forEach(id => $(id).addEventListener('blur', () => setTimeout(() => { if (document.activeElement !== $(id)) kbOff($(id)) }, 50)));
// แตะที่ว่างบนจอ = กลับมาพร้อมสแกน (เหมือนแอปขอป้ายราคา)
document.addEventListener('click', e => { if (!e.target.closest('input,button,a,label,select,textarea,dialog')) { $('#detail').hidden ? refocus() : focusDetail() } });

// ---------- search / scanner input ----------
$('#searchForm').addEventListener('submit', e => {
  e.preventDefault();
  const v = $('#q').value.trim(); if (!v) return;
  if (mode === 'scan') { doScan(v); return }
  const res = /^\d{4,}$/.test(v) ? lookup(v) : null;
  if (res && res.art && !byArt.has(res.art)) { toast(`ART.NO ${res.art} ไม่มีการปรับราคา`); maybeNewer(res.art); return }
  if (res && byArt.has(res.art)) { lastScan = { art: res.art, t: Date.now() }; { const m = master.get(res.art), rr = byArt.get(res.art).slice(-1)[0]; recent = [{ art: res.art, name: rr ? rr.desc : m ? m.d : 'ART.NO ' + res.art }].concat(recent.filter(x => x.art !== res.art)).slice(0, 8); LS.set('pc-recent', recent) } openDetail(res.art); $('#q').value = ''; st.q = ''; renderList(); }
});
let qt; $('#q').addEventListener('input', e => { if (mode === 'scan') return; clearTimeout(qt); qt = setTimeout(() => { st.q = e.target.value; st.lim = 120; renderList() }, 150) });
$('#modeBtn').addEventListener('click', () => { mode = mode === 'scan' ? 'list' : 'scan'; LS.set('pc-mode', mode); current = null; $('#q').value = ''; st.q = ''; render(); refocus() });
$('#syncBtn').addEventListener('click', () => sync(true));


// ---------- ขอป้ายราคา: ส่งเข้าเว็บขอป้าย (price-tag) ชีตเดียวกัน ----------
const TAG_URL = CFG.TAG_SHEET_URL || CFG.PRODUCTS_SHEET_URL || '';
const TAG_BRANCH = CFG.TAG_BRANCH || 'สาขาสุพรรณบุรี';
const TAG_SECTION = { 'F&V': 'FRUIT & VEGETABLES', FV: 'FRUIT & VEGETABLES', BUT: 'BUTCHERY', FISH: 'FISH', BK: 'BAKERY', FZ: 'FROZEN', DF1: 'DRY FOOD 1', DF2: 'DRY FOOD 2', NF1: 'NON FOOD 1', NF2: 'NON FOOD 2' };
const todayKey = () => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}` };
let lastCode = { art: null, code: '' };
let tagOut = LS.get('pc-tag-outbox', []), tagReq = LS.get('pc-tag-req', {}), tagSending = false;
if (tagReq.day !== todayKey()) tagReq = { day: todayKey(), items: {} };
function tagBtn(art, id) {
  if (!TAG_URL) return '';
  const q = tagReq.items[art];
  return `<button class="btn tagbtn${q ? ' sent' : ''}" id="${id}" data-a="${art}">🏷️ ${q ? `ขอป้ายแล้ว ${q.map(x => x[0] + '×' + x[1]).join(', ')} · ขอเพิ่ม` : 'ขอป้ายราคา'}</button>`;
}
let tagArt = null, tagQty = 1, tagSize = LS.get('pc-tag-size', 'A4');
function openTag(art) {
  if (!staff) { askName(); return }
  tagArt = art; tagQty = 1;
  const r = latest && latest.rows.find(x => x.art === art && x.dir !== 'S') || (byArt.get(art) || []).slice(-1)[0], m = master.get(art);
  $('#tagName').textContent = (m && m.d) || (r && r.desc) || 'ART.NO ' + art;
  $('#tagMeta').textContent = `ART.NO ${art}` + (r ? ` · ราคาใหม่ ${fmt(r.n)}` : '');
  tagPaint(); $('#tagDlg').showModal();
}
function tagPaint() {
  $('#tagDlg').querySelectorAll('[data-size]').forEach(b => b.setAttribute('aria-pressed', b.dataset.size === tagSize));
  $('#tagQty').textContent = tagQty;
}
$('#tagDlg').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.size) { tagSize = b.dataset.size; LS.set('pc-tag-size', tagSize) }
  else if (b.id === 'tagMinus') tagQty = Math.max(1, tagQty - 1);
  else if (b.id === 'tagPlus') tagQty = Math.min(99, tagQty + 1);
  else if (b.id === 'tagCancel') { $('#tagDlg').close(); refocusAny(); return }
  else if (b.id === 'tagSend') { sendTag(); return }
  tagPaint();
});
function sendTag() {
  const art = tagArt, m = master.get(art) || {}, r = latest && latest.rows.find(x => x.art === art) || (byArt.get(art) || []).slice(-1)[0];
  const code = lastCode.art === art && lastCode.code.length >= 8 ? lastCode.code : (m.bc || String(art));
  const sec = r ? TAG_SECTION[String(r.div).replace(/^\d+\./, '').toUpperCase()] || '' : '';
  tagOut.push({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 7), barcode: code, artNo: String(art), descr: m.d || (r && r.desc) || '', dept: m.dept || '',
    size: tagSize, qty: tagQty, staff, section: sec, scannedAt: new Date().toISOString() });
  LS.set('pc-tag-outbox', tagOut);
  (tagReq.items[art] = tagReq.items[art] || []).push([tagSize, tagQty]); LS.set('pc-tag-req', tagReq);
  $('#tagDlg').close(); toast(`ส่งขอป้ายแล้ว ${tagSize}×${tagQty}`);
  if (navigator.vibrate) navigator.vibrate(40);
  if (!$('#detail').hidden && detailArt === art) openDetail(art); else if (mode === 'scan') renderScan();
  refocusAny(); flushTag();
}
function refocusAny() { if (!$('#detail').hidden && typeof focusDetail === 'function') focusDetail(); else refocus() }
async function flushTag() {
  if (tagSending || !tagOut.length || !TAG_URL) return;
  tagSending = true; const batch = tagOut.slice(0, 50); let ok = false;
  try {
    const since = new Date(); since.setHours(0, 0, 0, 0);
    const res = await fetch(TAG_URL, { method: 'POST', body: JSON.stringify({ action: 'scan', branch: TAG_BRANCH, since: since.toISOString(), device: 'price-check · ' + navigator.userAgent.slice(0, 80), items: batch }) });
    const j = await res.json(); if (!j.ok) throw new Error(j.error || 'fail');
    const ids = new Set(batch.map(x => x.id)); tagOut = tagOut.filter(x => !ids.has(x.id)); LS.set('pc-tag-outbox', tagOut); ok = true;
  } catch (e) { }
  tagSending = false;
  if (tagOut.length) setTimeout(flushTag, ok ? 300 : 15000);
}
window.addEventListener('online', flushTag); setTimeout(flushTag, 3000);
document.addEventListener('click', e => { const b = e.target.closest('#dTag,#sTag'); if (b) { e.stopPropagation(); openTag(+b.dataset.a) } }, true);

// ---------- detail ----------
let detailArt = null;
function openDetail(art, note) {
  const rs = (byArt.get(art) || []).slice().sort((a, b) => dnum(a.day).localeCompare(dnum(b.day)));
  if (!rs.length) { toast('ไม่พบสินค้า ' + art); return }
  detailArt = art;
  const ch = rs.filter(r => r.dir !== 'S');
  const r = (latest && latest.rows.find(x => x.art === art && x.dir !== 'S')) || ch[ch.length - 1] || rs[rs.length - 1];
  const isToday = latest && r.day === latest.day && r.dir !== 'S', on = checked.has(key(r)), d = r.n - r.o, D = r.dir === 'D';
  $('#dbody').innerHTML = (note ? `<div class="dnote${note.bad ? ' bad' : ''}">${esc(note.text)}</div>` : '') + `<div><h2>${esc(r.desc)}</h2><div class="meta">ART.NO ${r.art} · ${esc(r.div)} · ${esc(r.grp)}</div></div>`
    + `<section class="pcard"><span class="l">ราคาใหม่ · ${dayLbl(r.day)} ${esc(r.t.slice(0, 5))} น.</span><span class="l r">ราคาเดิม</span>`
    + `<span class="now ${r.dir}">${fmt(r.n)}</span><span class="old r">${fmt(r.o)}</span>`
    + `<span class="chg ${r.dir}">${r.dir === 'S' ? 'ราคาไม่เปลี่ยน' : `${D ? '▼ ลด' : '▲ เพิ่ม'} ${fmt(Math.abs(d))} บาท (${pct(r) > 0 ? '+' : '−'}${Math.abs(pct(r)).toFixed(1)}%)`}</span><span class="warn r">${abn(r) ? '⚠ ผิดปกติ' : ''}</span></section>`
    + (isToday && VIEW() ? `<div class="ro">ℹ️ สถานะป้าย: <b>${on ? 'เปลี่ยนแล้ว' + (who.get(key(r)) ? ' โดย ' + esc(who.get(key(r))) : '') : 'ยังไม่เปลี่ยน'}</b></div>` : isToday ? `<button class="btn pri${on ? ' undo' : ''}" id="dDone">${on ? '✓ เปลี่ยนป้ายแล้ว' + (who.get(key(r)) ? ' โดย ' + esc(who.get(key(r))) : '') + ' · กดเพื่อยกเลิก' : '<svg viewBox="0 0 24 24" aria-hidden="true" style="width:24px;height:24px;stroke-width:2.6"><path d="M5 12l5 5L20 7"/></svg>เปลี่ยนป้ายแล้ว'}</button>` : `<p class="note">ไม่อยู่ในใบปรับราคาวันนี้ · ปรับล่าสุด ${dayLbl(r.day)}</p>`)
    + tagBtn(r.art, 'dTag')
    + `<section class="chart"><div class="h"><b>ประวัติราคา</b><span>ปรับ ${ch.length} ครั้งใน ${DAYS.size} วันที่มีไฟล์</span></div><div class="fig" id="fig"><svg id="pc" role="img" aria-label="กราฟประวัติราคา"></svg></div></section>`
    + `<section class="hist">${ch.slice().reverse().map(x => `<div><span>${dayLbl(x.day)} <small>${esc(x.t.slice(0, 5))}</small></span><s>${fmt(x.o)}</s><b class="${x.dir === 'U' ? 'up' : 'dn'}">${x.dir === 'U' ? '▲' : '▼'} ${fmt(x.n)}</b></div>`).join('')}</section>`;
  $('#detail').hidden = false; $('#detail').scrollTop = 0;
  if (history.state !== 'detail') history.pushState('detail', '');
  drawChart(rs); requestAnimationFrame(() => drawChart());
  focusDetail();
}
function focusDetail() { const q = $('#dq'); q.value = ''; kbOff(q); setTimeout(() => { if (!$('#detail').hidden) q.focus({ preventScroll: true }) }, 30) }
function closeDetail() { $('#detail').hidden = true; detailArt = null; render(); refocus() }
$('#backBtn').addEventListener('click', () => history.state === 'detail' ? history.back() : closeDetail());
window.addEventListener('popstate', () => { if (!$('#detail').hidden) closeDetail(); else if (st.div) closeDiv() });
// สแกนต่อในหน้ารายละเอียด: ยิงสินค้าตัวถัดไปได้เลย ไม่ต้องกดกลับ
$('#dScanForm').addEventListener('submit', e => {
  e.preventDefault();
  const v = $('#dq').value.trim(); $('#dq').value = ''; if (!v) return;
  const res = lookup(v);
  if (res && res.art) lastCode = { art: res.art, code: v.replace(/\D/g, '') };
  const plain = (head, title, sub) => { detailArt = null; $('#dbody').innerHTML = `<div class="rcard"><div class="rhead none">${esc(head)}</div><div class="rbody"><span class="n">${esc(title)}</span><span class="m">${esc(sub)}</span></div></div>`; focusDetail() };
  if (!res || !res.art) { if (navigator.vibrate) navigator.vibrate(300); plain('ไม่รู้จักบาร์โค้ดนี้', v.replace(/\D/g, ''), prodInfo.count ? 'ไม่พบในฐานข้อมูลสินค้า ลองพิมพ์ ART.NO แทน' : 'ยังโหลดฐานข้อมูลสินค้าไม่ได้ ลองพิมพ์ ART.NO แทน'); return }
  const m = master.get(res.art), name = res.r ? res.r.desc : m ? m.d : 'ART.NO ' + res.art;
  recent = [{ art: res.art, name }].concat(recent.filter(x => x.art !== res.art)).slice(0, 8); LS.set('pc-recent', recent);
  if (!byArt.has(res.art)) { if (navigator.vibrate) navigator.vibrate(40); plain('ไม่มีการปรับราคา · ไม่ต้องเปลี่ยนป้าย', name, `ART.NO ${res.art}${res.code ? ' · สแกน ' + res.code : ''}`); maybeNewer(res.art); return }
  const need = res.r && res.r.dir !== 'S' && !checked.has(key(res.r));
  if (isRescan(res.art) && need && !VIEW() && detailArt === res.art) {
    if (setCheck(key(res.r), true) === false) return; if (navigator.vibrate) navigator.vibrate(40); lastScan.art = null;
    openDetail(res.art, { text: '✓ เปลี่ยนป้ายแล้ว (สแกนซ้ำ)' }); toast('บันทึกแล้ว · สแกนตัวถัดไปได้เลย'); $('#detail').scrollTop = 0; return;
  }
  if (navigator.vibrate) navigator.vibrate(need ? [60, 40, 60] : 40);
  openDetail(res.art, VIEW() ? null : need ? { text: 'ต้องเปลี่ยนป้าย' + (res.code ? ' · สแกน ' + res.code : '') } : res.r && res.r.dir !== 'S' ? { text: '✓ เปลี่ยนป้ายแล้ว' } : null);
  $('#detail').scrollTop = 0;
});
$('#dbody').addEventListener('click', e => {
  if (!e.target.closest('#dDone')) return;
  const r = latest.rows.find(x => x.art === detailArt && x.dir !== 'S'); if (!r) return;
  const k = key(r); setCheck(k, !checked.has(k));
  openDetail(detailArt); if (checked.has(k)) toast('บันทึกแล้ว');
});

// price chart: step line with rounded corners
function rstep(p, rad) {
  let d = `M${p[0][0].toFixed(1)} ${p[0][1].toFixed(1)}`;
  for (let i = 1; i < p.length; i++) {
    const [x0, y0] = p[i - 1], [x, y] = p[i];
    if (Math.abs(y - y0) < .5) { d += ` L${x.toFixed(1)} ${y.toFixed(1)}`; continue }
    const r = Math.min(rad, Math.abs(y - y0) / 2, (x - x0) / 2 || rad), sy = y > y0 ? 1 : -1;
    d += ` L${(x - r).toFixed(1)} ${y0.toFixed(1)} Q${x.toFixed(1)} ${y0.toFixed(1)} ${x.toFixed(1)} ${(y0 + sy * r).toFixed(1)} L${x.toFixed(1)} ${(y - sy * r).toFixed(1)} Q${x.toFixed(1)} ${y.toFixed(1)} ${(x + r).toFixed(1)} ${y.toFixed(1)}`;
  }
  return d;
}
let chartRows = null;
function drawChart(rs) {
  if (rs) chartRows = rs; rs = chartRows;
  const s = $('#pc'); if (!s || !rs) return;
  const W = s.clientWidth, H = s.clientHeight; if (!W || !H) return;
  const days = [...DAYS.keys()].sort((a, b) => dnum(a).localeCompare(dnum(b))), n = days.length, ix = new Map(days.map((d, i) => [d, i]));
  const ch = rs.filter(r => r.dir !== 'S'), first = ch[0] || rs[0];
  const Lm = 36, R = 16, T = 40, B = 28 + (ch.some(r => r.dir === 'D') ? 30 : 0), DB = 28;
  const vals = rs.flatMap(r => [r.o, r.n]); let lo = Math.min(...vals), hi = Math.max(...vals);
  const pad = Math.max((hi - lo) * .22, hi * .05, 1); lo = Math.max(0, lo - pad); hi += pad;
  const X = i => n < 2 ? (Lm + W - R) / 2 : Lm + (W - Lm - R) * i / (n - 1), Y = v => T + (H - T - B) * (1 - (v - lo) / (hi - lo));
  const nz = v => { const p = 10 ** Math.floor(Math.log10(v)), f = v / p; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * p }, stp = nz((hi - lo) / 3);
  let g = `<defs><linearGradient id="ga" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f2b84b" stop-opacity=".4"/><stop offset="1" stop-color="#f2b84b" stop-opacity="0"/></linearGradient></defs>`;
  for (let v = Math.ceil(lo / stp) * stp; v <= hi + 1e-9; v += stp) { const y = Y(v); g += `<line x1="${Lm}" x2="${W - R}" y1="${y}" y2="${y}" stroke="#ead8b8"/><text x="${Lm - 6}" y="${y + 4}" text-anchor="end" font-size="11" fill="#6e5a73">${(Math.round(v * 100) / 100).toLocaleString()}</text>` }
  const step = Math.max(1, Math.ceil(n / (W < 360 ? 6 : 11)));
  days.forEach((d, i) => {
    const r = ch.find(x => x.day === d);
    if (r) g += `<rect x="${X(i) - 10}" y="${T - 14}" width="20" height="${H - T - DB + 14}" rx="10" fill="${r.dir === 'U' ? '#d7263d' : '#0f8b99'}" fill-opacity=".08"/>`;
    if (r || i % step === 0 || i === n - 1) g += `<text x="${X(i)}" y="${H - 8}" text-anchor="middle" font-size="11" font-weight="${r ? 700 : 400}" fill="${r ? '#21102e' : '#6e5a73'}">${+d.slice(0, 2)}</text>`;
  });
  const p0 = ix.get(first.day), pts = [[p0 > 0 ? X(p0 - 1) : Lm, Y(first.o)]];
  for (const r of ch) pts.push([X(ix.get(r.day)), Y(r.n)]);
  pts.push([W - R, pts[pts.length - 1][1]]);
  const d = rstep(pts, 8);
  g += `<path d="${d} L${W - R} ${H - B} L${pts[0][0]} ${H - B} Z" fill="url(#ga)"/><path d="${d}" fill="none" stroke="#21102e" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>`;
  // ป้ายราคา: ขึ้น = เหนือจุด, ลง = ใต้จุด; วัดความกว้างจริงของตัวหนังสือ แล้วข้ามป้ายที่จะทับกัน
  const mc = drawChart.c || (drawChart.c = document.createElement('canvas').getContext('2d')); mc.font = '700 12px Prompt,sans-serif';
  // วางป้ายราคา: เช็คชนกันทั้งแนวนอนและแนวตั้ง (ป้ายคนละระดับราคาไม่ถือว่าชน), ใบล่าสุดได้ที่ก่อน,
  // ที่ชอบ = ขึ้นอยู่เหนือจุด ลงอยู่ใต้จุด ถ้าชนลองอีกฝั่ง ชนทั้งสองฝั่งค่อยข้าม
  const boxes = [], hit = (a) => boxes.some(b => a.x < b.x + b.w + 3 && b.x < a.x + a.w + 3 && a.y < b.y + b.h + 2 && b.y < a.y + a.h + 2);
  let prev = first.o; const cp = [], labels = [], shown = new Set();
  for (const r of ch) {
    const x = X(ix.get(r.day)), up = r.dir === 'U', c = up ? '#d7263d' : '#0f8b99', y = Y(r.n), yo = Y(r.o), gap = Math.abs(r.o - prev) > 1e-9; prev = r.n;
    if (gap) g += `<line x1="${x}" x2="${x}" y1="${yo}" y2="${y}" stroke="${c}" stroke-width="2" stroke-dasharray="2 4" stroke-linecap="round"/><circle cx="${x}" cy="${yo}" r="3.5" fill="#fffaf0" stroke="${c}" stroke-width="1.5"/>`;
    g += `<circle cx="${x}" cy="${y}" r="6.5" fill="${c}" stroke="#fffaf0" stroke-width="2.5"/>`;
    cp.push({ r, x, y, up }); boxes.push({ x: x - 7, y: y - 7, w: 14, h: 14 });
  }
  for (const { r, x, y, up } of cp.slice().reverse()) {
    const t = `${up ? '▲' : '▼'} ${fmt(r.n)}`, w = Math.ceil(mc.measureText(t).width) + 18;
    const bx = Math.min(Math.max(x - w / 2, 2), W - w - 2);
    const above = { x: bx, y: y - 32, w, h: 20 }, below = { x: bx, y: y + 12, w, h: 20 };
    const ok = q => q.y >= 2 && q.y + q.h <= H - DB + 6 && !hit(q);
    // ราคาเดียวกับป้ายที่แสดงไปแล้ว: ใช้แค่ฝั่งปกติ ไม่ย้ายฝั่ง (กันป้ายซ้ำรก)
    const key2 = r.dir + r.n, q = (shown.has(key2) ? [up ? above : below] : [up ? above : below, up ? below : above]).find(ok); if (!q) continue;
    boxes.push(q); shown.add(key2);
    labels.push(`<rect x="${q.x}" y="${q.y}" width="${w}" height="20" rx="10" fill="${up ? '#b81f35' : '#0b6f7a'}"/><text x="${q.x + w / 2}" y="${q.y + 14}" text-anchor="middle" font-size="12" font-weight="700" fill="#fff" font-family="Prompt,sans-serif">${t}</text>`);
  }
  g += labels.join('');
  s.innerHTML = g;
}
const chartRO = new ResizeObserver(() => drawChart()); chartRO.observe(document.body); chartRO.observe($('#detail'));

// ---------- camera (Android Chrome: BarcodeDetector) ----------
let stream = null, camTimer = null;
if ('BarcodeDetector' in window && navigator.mediaDevices) $('#camBtn').hidden = false;
$('#camBtn').addEventListener('click', async () => {
  try {
    const det = new BarcodeDetector({ formats: ['ean_13', 'ean_8', 'code_128', 'code_39', 'upc_a', 'upc_e', 'itf'] });
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
    const v = $('#camVideo'); v.srcObject = stream; await v.play(); $('#camDlg').showModal();
    camTimer = setInterval(async () => {
      try { const c = await det.detect(v); if (c.length) { closeCam(); const val = c[0].rawValue; $('#q').value = val; mode === 'scan' ? doScan(val) : $('#searchForm').requestSubmit() } } catch (e) {}
    }, 250);
  } catch (e) { toast('เปิดกล้องไม่ได้'); closeCam() }
});
function closeCam() { clearInterval(camTimer); if (stream) stream.getTracks().forEach(t => t.stop()); stream = null; if ($('#camDlg').open) $('#camDlg').close() }
$('#camClose').addEventListener('click', closeCam);

// ---------- start ----------
document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - LS.get('pc-synced', 0) > 2 * 60e3) sync() });
setInterval(() => { if (!document.hidden) sync() }, 10 * 60e3); // เปิดแอปค้างไว้ก็ได้ไฟล์ใหม่
if (params.has('local')) showLocal();
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
loadProducts();
document.addEventListener('visibilitychange', () => { if (!document.hidden) refreshProducts() });
document.body.classList.toggle('view', VIEW()); $('#roleBtn').textContent = VIEW() ? '🔍 ดูอย่างเดียว ⇄' : role ? '🏷️ เปลี่ยนป้าย ⇄' : 'เลือกโหมด';
dbAll().then(all => { for (const o of all) DAYS.set(o.day, o); rebuild(); refocus(); sync().then(() => { pullShared(); flush() }); if (!role) askRole(); else if (SHARE && !staff && !VIEW()) askName() });
})();
