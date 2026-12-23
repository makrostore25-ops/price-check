/* หน้าผู้ดูแลระบบ — ติ๊ก "เปลี่ยนป้ายแล้ว" ทีละมาก ๆ (ทั้งสาขา / รายแผนก) ต้องใส่ PIN
   รายการสินค้า: PDF ในโฟลเดอร์ pdf/ (ส่วนอ่านไฟล์เหมือน manager.js)
   PIN ตรวจที่ Apps Script (ADMIN_PIN ใน Script Properties) — หน้านี้ไม่รู้ PIN */
(() => {
'use strict';
const CFG = Object.assign({ KEEP_DAYS: 14, ABNORMAL_PCT: 30, MANAGER_DAYS: 7 }, window.APP_CONFIG || {});
const $ = s => document.querySelector(s);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = n => n.toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const nf = n => n.toLocaleString('th-TH');
const TM = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
const dayLbl = d => +d.slice(0, 2) + ' ' + TM[+d.slice(3, 5) - 1] + ' ' + d.slice(6);
const dnum = d => d.slice(6) + d.slice(3, 5) + d.slice(0, 2);
const hm = ms => new Date(ms).toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' });
const hms = ms => new Date(ms).toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
const pct = r => r.o ? (r.n - r.o) / r.o * 100 : 0;
const abn = r => r.dir !== 'S' && (!!r.al || Math.abs(pct(r)) >= CFG.ABNORMAL_PCT);
const key = r => r.day + '|' + r.art + '|' + r.t;
const AVC = ['#0068C4', '#1C8A55', '#C27A12', '#7A3FC4', '#D6001C', '#00838F', '#5B6773', '#B0428A'];
const av = n => { n = String(n || '?'); let h = 0; for (const c of n) h = (h * 31 + c.charCodeAt(0)) >>> 0; return `<span class="av" style="background:${AVC[h % AVC.length]}" aria-hidden="true">${esc([...n.trim().replace(/^[เแโใไ]/, '')][0] || '?')}</span>` };
if (window.pdfjsLib) pdfjsLib.GlobalWorkerOptions.workerSrc = 'vendor/pdf.worker.min.js';

// ---------- ข้อมูลรายการ (IndexedDB เดียวกับแอปพนักงาน) ----------
const idb = () => new Promise((ok, no) => {
  try { const q = indexedDB.open('price-check', 1); q.onupgradeneeded = () => q.result.createObjectStore('days', { keyPath: 'day' }); q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error) } catch (e) { no(e) }
});
async function dbAll() { try { const db = await idb(); return await new Promise((ok, no) => { const q = db.transaction('days').objectStore('days').getAll(); q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error) }) } catch (e) { return [] } }
async function dbPut(o) { try { const db = await idb(); db.transaction('days', 'readwrite').objectStore('days').put(o) } catch (e) {} }
const DAYS = new Map(); let day = null; // วันที่เลือกดู
function verify(p) {
  const c = {}; for (const r of p.rows) if (r.dir !== 'S') c[r.div + r.dir] = (c[r.div + r.dir] || 0) + 1;
  const ks = Object.keys(p.summary).filter(x => x !== 'Total'); if (!ks.length) return null;
  return ks.every(x => (c[x + 'U'] || 0) === p.summary[x][0] && (c[x + 'D'] || 0) === p.summary[x][1]);
}
async function parsePdf(buf, onPage) {
  const doc = await pdfjsLib.getDocument({ data: new Uint8Array(buf), disableFontFace: true, isEvalSupported: false }).promise;
  let text = '';
  for (let p = 1; p <= doc.numPages; p++) { text += PCParser.itemsToText((await (await doc.getPage(p)).getTextContent()).items); if (onPage && (p % 4 === 0 || p === doc.numPages)) onPage(p / doc.numPages) }
  doc.destroy(); return PCParser.parseText(text);
}
const nameDay = n => { const m = n.match(/(\d{2})-(\d{2})-(\d{4})/); return m ? m[0] : null };
const gh = (() => { const m = location.hostname.match(/^([^.]+)\.github\.io$/i); if (!m) return null; const seg = location.pathname.split('/').filter(Boolean); return { owner: CFG.GITHUB_OWNER || m[1], repo: CFG.GITHUB_REPO || seg[0] || (m[1] + '.github.io') } })();
const folder = (CFG.PDF_FOLDER || 'pdf').replace(/^\/|\/$/g, '');
const PV = 2;
async function listFiles() {
  if (gh) try {
    const res = await fetch(`https://api.github.com/repos/${gh.owner}/${gh.repo}/contents/${folder}?ref=${encodeURIComponent(CFG.BRANCH || 'main')}`, { cache: 'no-cache' });
    if (res.ok) return (await res.json()).filter(f => f.type === 'file' && /\.pdf$/i.test(f.name)).map(f => ({ name: f.name, id: f.sha, size: f.size, url: folder + '/' + encodeURIComponent(f.name) + '?v=' + f.sha.slice(0, 12) }));
  } catch (e) {}
  const out = [], now = new Date();
  for (let i = 0; i < CFG.MANAGER_DAYS * 2 && out.length < CFG.MANAGER_DAYS; i++) {
    const d = new Date(now); d.setDate(now.getDate() - i);
    const ds = String(d.getDate()).padStart(2, '0') + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + d.getFullYear();
    const name = (CFG.PDF_PREFIX || 'Pricing_Store025_') + ds + '.pdf', url = folder + '/' + encodeURIComponent(name);
    try { const r = await fetch(url, { method: 'HEAD', cache: 'no-cache' }); if (r.ok) { const size = +r.headers.get('content-length') || 0; out.push({ name, size, id: size ? 'len:' + size : (r.headers.get('etag') || name), url: url + (size ? '?v=s' + size : '') }) } } catch (e) {}
  }
  return out;
}
// ไฟล์เดิมหรือไม่: GitHub API ให้ sha, ทางสำรองให้แค่ขนาดไฟล์ — เทียบให้ถูกทั้งสองทาง ไม่ต้องอ่านไฟล์ใหม่ทุกครั้งที่สลับทาง
const isSha = id => /^[0-9a-f]{40}$/.test(String(id || ''));
function sameFile(o, f) {
  if (!o || o.pv !== PV || o.fileId === 'stale') return false;
  if (o.fileId === f.id) return true;
  if (isSha(f.id) && isSha(o.fileId)) return false;                  // GitHub บอกว่าไฟล์ถูกแก้จริง
  if (f.size && o.size) return f.size === o.size;                    // ข้ามทาง: ดูจากขนาดไฟล์
  return !isSha(f.id);                                               // ทางสำรองไม่รู้ขนาด: ใช้ของเดิมไปก่อน
}
let loading = false;
async function loadFiles() {
  if (loading) return; loading = true;
  try {
    const files = (await listFiles()).map(f => ({ ...f, day: nameDay(f.name) })).filter(f => f.day);
    const per = new Map(); for (const f of files) per.set(f.day, f);
    const want = [...per.values()].sort((a, b) => dnum(b.day).localeCompare(dnum(a.day))).slice(0, CFG.MANAGER_DAYS);
    // อ่านเฉพาะใบล่าสุดก่อน (เร็ว) ใบเก่ากว่าค่อยอ่านเมื่อเลือกดู
    // อ่านทุกวันที่ยังไม่มี (ต้องใช้วันก่อน ๆ หา 🔁 ราคาซ้ำ) เริ่มจากใบล่าสุด
    const need = want.filter(f => !sameFile(DAYS.get(f.day), f));
    filesKnown = want;
    for (const f of need) { await readFile(f); repCache.clear(); const before = day; fillDays(); if (day !== before) pull() }
    const before = day; fillDays(); if (day !== before) pull();
  } catch (e) { console.error(e); banner('ดึงไฟล์ PDF ไม่สำเร็จ — ใช้ข้อมูลที่มีในเครื่อง', true) }
  finally { loading = false }
}
// % ที่ไม่ปัดขึ้นเป็น 100 จนกว่าจะครบจริง (631/633 = 99.6% ไม่ใช่ 100%)
const pctS = p => p >= 100 ? '100' : p >= 99 || (p > 0 && p < 10) ? (Math.floor(p * 10) / 10).toFixed(1) : String(Math.floor(p));
let filesKnown = [];
const narrow = () => matchMedia('(max-width:640px)').matches;
async function readFile(f) {
  banner(`กำลังอ่าน ${f.name}`, false, 0);
  const res = await fetch(f.url, { cache: 'no-store' }); if (!res.ok) { banner(`${f.name} ยังเปิดไม่ได้ — รอเว็บอัปเดต 1–2 นาที`, true); return }
  const buf = await res.arrayBuffer(), got = buf.byteLength;
  const p = await parsePdf(buf, x => banner(`กำลังอ่าน ${f.name}`, false, x));
  if (!p.day || !p.rows.length) { banner(`${f.name}: ไม่พบรายการราคา`, true); return }
  const o = { day: p.day, store: p.store, summary: p.summary, rows: p.rows, ok: verify(p), fileId: f.size && got !== f.size ? 'stale' : f.id, size: got, name: f.name, pv: PV };
  DAYS.set(o.day, o); dbPut(o); banner(null);
}
function fillDays() {
  const ds = new Set([...DAYS.keys(), ...filesKnown.map(f => f.day)]);
  const list = [...ds].sort((a, b) => dnum(b).localeCompare(dnum(a))).slice(0, CFG.MANAGER_DAYS);
  // ยึดใบล่าสุด (วันนี้) เสมอ เว้นแต่ผู้จัดการเลือกวันอื่นเอง
  if (!picked || !day || !ds.has(day)) { const nd = list[0] || null; if (nd !== day) { day = nd; state = {}; lastOk = 0 } }
  $('#daySel').innerHTML = list.map(d => `<option value="${esc(d)}"${d === day ? ' selected' : ''}>${esc(dayLbl(d))}</option>`).join('');
  render();
}
let picked = false;
$('#daySel').addEventListener('change', async e => {
  day = e.target.value; picked = day !== ($('#daySel').options[0] || {}).value; state = {}; render();
  if (!DAYS.has(day)) { const f = filesKnown.find(x => x.day === day); if (f) { await readFile(f); render() } }
  pull();
});

// ---------- การติ๊กจาก Google Sheet ----------
let state = {}, lastOk = 0, pulling = false;
async function pull() {
  if (!CFG.CHECK_SHEET_URL || !day || pulling) return; pulling = true;
  try {
    const res = await fetch(`${CFG.CHECK_SHEET_URL}?action=state&day=${encodeURIComponent(day)}`, { cache: 'no-store' });
    const j = await res.json(); if (!j.ok) throw new Error(j.error || 'error');
    if (j.day === day) { state = j.items || {}; lastOk = Date.now(); render() }
  } catch (e) { console.warn(e) } finally { pulling = false; liveLine() }
}
function liveLine() {
  const on = lastOk && Date.now() - lastOk < 70e3;
  $('#live').classList.toggle('off', !on);
  $('#liveT').textContent = !CFG.CHECK_SHEET_URL ? 'ยังไม่ได้ตั้งค่า Google Sheet' : on ? (narrow() ? `สด ${hms(lastOk)}` : `สด · อัปเดต ${hms(lastOk)}`) : lastOk ? `ขาดการเชื่อมต่อ · ${hm(lastOk)}` : 'กำลังเชื่อมต่อ…';
}

// ---------- แสดงผล ----------
const SETUP = 'ยังไม่ได้ใส่ CHECK_SHEET_URL ใน config.js — หน้านี้แสดงรายการได้ แต่ยังไม่รู้ว่าพนักงานเปลี่ยนป้ายไปเท่าไร (ดูวิธีตั้งใน README.md)';
function banner(text, err, frac) {
  const b = $('#banner'); if (!text && !CFG.CHECK_SHEET_URL) { text = SETUP; err = true }
  if (!text) { b.hidden = true; return }
  b.hidden = false; b.className = 'banner' + (err ? ' err' : '');
  b.innerHTML = esc(text) + (frac != null ? `<div class="bar"><u style="width:${Math.round(frac * 100)}%"></u></div>` : '');
}

// ---------- ผู้ดูแลระบบ ----------
const DIVINFO = { 'F&V': ['🥬', 'ผักและผลไม้'], FV: ['🥬', 'ผักและผลไม้'], BUT: ['🥩', 'เนื้อสัตว์'], FISH: ['🐟', 'อาหารทะเล'], BK: ['🥐', 'เบเกอรี่'], FZ: ['🧊', 'แช่แข็งและนม'], DF1: ['🥫', 'ของแห้ง · เครื่องดื่ม'], DF2: ['🍪', 'ขนม · เครื่องสำอาง'], NF1: ['🔌', 'ไฟฟ้า · เครื่องเขียน'], NF2: ['🏠', 'ของใช้ในบ้าน · สิ่งทอ'], DRUG: ['💊', 'ยา'] };
const dc = d => String(d || '').replace(/^\d+\./, '');
const di = d => DIVINFO[dc(d).toUpperCase()] || ['📦', ''];
const KIND = { all: ['ทั้งหมด', 'ทุกรายการที่ยังไม่เปลี่ยน'], rep: ['ราคาซ้ำ', '🔁 ราคาใหม่เท่ากับราคาที่เปลี่ยนครั้งก่อน — ป้ายบนชั้นถูกอยู่แล้ว ไม่ต้องออกป้ายใหม่'], D: ['ราคาลง', '▼ เฉพาะรายการราคาลง'], U: ['ราคาขึ้น', '▲ เฉพาะรายการราคาขึ้น'] };
let kind = 'all';
const SS = { get: k => { try { return JSON.parse(sessionStorage.getItem(k)) } catch (e) { return null } }, set: (k, v) => { try { v == null ? sessionStorage.removeItem(k) : sessionStorage.setItem(k, JSON.stringify(v)) } catch (e) {} } };
const IDLE = 15 * 60e3;
let sess = SS.get('pc-admin'); // {token, name, at}
if (sess && Date.now() - sess.at > IDLE) sess = null;

async function api(body) {
  if (!CFG.CHECK_SHEET_URL) throw new Error('ยังไม่ได้ใส่ CHECK_SHEET_URL ใน config.js');
  const res = await fetch(CFG.CHECK_SHEET_URL, { method: 'POST', body: JSON.stringify(body) });
  const j = await res.json();
  if (j.auth) { logout('หมดเวลา กรุณาใส่ PIN ใหม่'); throw new Error(j.error) }
  if (!j.ok) throw new Error(j.error || 'ไม่สำเร็จ');
  if (sess) { sess.at = Date.now(); SS.set('pc-admin', sess) }
  return j;
}
const authed = () => !!sess && Date.now() - sess.at < IDLE;
function showLock(msg) {
  $('#lock').hidden = false; $('#panel').hidden = true;
  $('#lockErr').textContent = msg || '';
  $('#aName').value = $('#aName').value || (localStorage.getItem('pc-admin-name') || '');
  setTimeout(() => ($('#aName').value ? $('#aPin') : $('#aName')).focus(), 50);
}
function logout(msg) { sess = null; SS.set('pc-admin', null); $('#aPin').value = ''; showLock(msg) }
$('#logout').addEventListener('click', () => logout());
$('#lock').addEventListener('submit', async e => {
  e.preventDefault();
  const name = $('#aName').value.trim(), pin = $('#aPin').value.trim();
  if (!name) { $('#lockErr').textContent = 'กรุณาใส่ชื่อ'; $('#aName').focus(); return }
  if (!pin) { $('#lockErr').textContent = 'กรุณาใส่ PIN'; $('#aPin').focus(); return }
  const b = $('#lockGo'); b.disabled = true; b.textContent = 'กำลังตรวจ…'; $('#lockErr').textContent = '';
  try {
    const j = await api({ action: 'login', name, pin });
    sess = { token: j.token, name: j.name, at: Date.now() }; SS.set('pc-admin', sess);
    try { localStorage.setItem('pc-admin-name', name) } catch (e) {}
    $('#aPin').value = ''; openPanel();
  } catch (err) { $('#lockErr').textContent = err.message === 'Failed to fetch' ? 'เชื่อมต่อไม่ได้ ลองใหม่อีกครั้ง' : err.message; $('#aPin').select() }
  finally { b.disabled = false; b.textContent = 'เข้าสู่ระบบ' }
});
function openPanel() { $('#lock').hidden = true; $('#panel').hidden = false; $('#whoN').textContent = sess.name; histDay = null; render() }
// ไม่ได้ใช้งานนานเกิน 15 นาที → ล็อกหน้า
setInterval(() => { if (sess && !authed()) logout('ไม่ได้ใช้งานเกิน 15 นาที กรุณาใส่ PIN ใหม่') }, 30e3);

// 🔁 ราคาซ้ำ: ราคาใหม่เท่ากับราคาใหม่ของ "ครั้งก่อนที่เปลี่ยน" (วันก่อนหน้าที่สินค้านี้อยู่ในใบ)
const repCache = new Map();
let histDay = null;
function repSet(d) {
  if (repCache.has(d.day)) return repCache.get(d.day);
  const older = [...DAYS.values()].filter(x => dnum(x.day) < dnum(d.day)).sort((a, b) => dnum(b.day).localeCompare(dnum(a.day)));
  const prev = new Map();
  for (const o of older) for (const r of o.rows) if (r.dir !== 'S' && !prev.has(r.art)) prev.set(r.art, r);
  const s = new Set(); for (const r of d.rows) { const p = prev.get(r.art); if (r.dir !== 'S' && p && Math.abs(p.n - r.n) < .005) s.add(r.art) }
  repCache.set(d.day, s); return s;
}
const isOn = r => { const v = state[key(r)]; return v && v[0] };
let cur = []; // รายการที่ตรงเงื่อนไขและยังไม่เปลี่ยน
function pick() {
  const d = DAYS.get(day); if (!d) return [];
  const rep = kind === 'rep' ? repSet(d) : null;
  return d.rows.filter(r => r.dir !== 'S').map(r => { r.day = d.day; return r })
    .filter(r => !isOn(r) && (kind === 'all' || (rep ? rep.has(r.art) : r.dir === kind)));
}
function render() {
  const d = DAYS.get(day);
  if (d) { $('#store').textContent = `สาขา ${d.store || '–'} · ใบปรับราคาวันที่ ${dayLbl(d.day)}`; document.title = `ผู้ดูแลระบบ · ${dayLbl(d.day)}` }
  else if (!$('#banner').textContent) banner(day ? 'กำลังเตรียมข้อมูล…' : 'ยังไม่มีไฟล์ PDF ในโฟลเดอร์ pdf');
  if ($('#panel').hidden) return;
  if (day && day !== histDay) { histDay = day; loadHist() } // วันเปลี่ยน / เพิ่งรู้วัน → โหลดประวัติของวันนั้น
  $('#kindNote').textContent = KIND[kind][1] + (kind === 'rep' && filesKnown.some(f => !DAYS.has(f.day)) ? ' · กำลังอ่านใบวันก่อน ๆ ตัวเลขอาจเพิ่มขึ้น' : '');
  if (!d) { $('#allBox').innerHTML = ''; $('#aDivs').innerHTML = ''; return }
  cur = pick();
  const all = d.rows.filter(r => r.dir !== 'S'), left = all.filter(r => !isOn(r)).length;
  const u = cur.filter(r => r.dir === 'U').length;
  const syncing = !lastOk;
  $('#allBox').innerHTML = `<div><div class="t">ทั้งสาขา · ${esc(KIND[kind][0])}</div><div class="v">${nf(cur.length)}<small> รายการ</small></div><div class="r">▲ ${nf(u)} · ▼ ${nf(cur.length - u)} · ยังไม่เปลี่ยนทั้งหมด ${nf(left)} / ${nf(all.length)}</div></div><span class="sp"></span><button class="a-btn" type="button" data-div="*"${cur.length && !syncing ? '' : ' disabled'}>ติ๊กทั้งสาขา (${nf(cur.length)})</button>`;
  const divs = [...new Set(all.map(r => r.div))].sort((a, b) => parseInt(a) - parseInt(b));
  $('#aDivs').innerHTML = divs.map(v => {
    const rs = cur.filter(r => r.div === v), tl = all.filter(r => r.div === v && !isOn(r)).length, uu = rs.filter(r => r.dir === 'U').length, [ic, th] = di(v);
    return `<div class="a-dv${rs.length ? '' : ' z'}"><div class="h"><span class="e">${ic}</span>${esc(v)}<small>${esc(th)}</small></div><div class="n">${nf(rs.length)}<small> / เหลือ ${nf(tl)}</small></div><div class="r"><span class="U">▲${nf(uu)}</span> · <span class="D">▼${nf(rs.length - uu)}</span></div><button class="a-btn p" type="button" data-div="${esc(v)}"${rs.length && !syncing ? '' : ' disabled'}>ติ๊กแผนกนี้ (${nf(rs.length)})</button></div>`;
  }).join('');
}
$('#fKind').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; kind = b.dataset.v; $('#fKind').querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); render() });

// ---------- ยืนยัน ----------
let job = null;
$('#panel').addEventListener('click', e => {
  const b = e.target.closest('button[data-div]'); if (!b || b.disabled) return;
  if (!authed()) { logout('หมดเวลา กรุณาใส่ PIN ใหม่'); return }
  const v = b.dataset.div, items = v === '*' ? cur.slice() : cur.filter(r => r.div === v); if (!items.length) return;
  job = { items, scope: (v === '*' ? 'ทั้งสาขา' : v) + ' / ' + KIND[kind][0], day };
  const u = items.filter(r => r.dir === 'U').length;
  $('#csum').innerHTML = `<span>ใบวันที่</span><b>${esc(dayLbl(day))}</b><span>ขอบเขต</span><b>${esc(v === '*' ? 'ทั้งสาขา' : v + ' ' + di(v)[1])}</b><span>เงื่อนไข</span><b>${esc(KIND[kind][0])}</b><span>จำนวน</span><b class="a-big">${nf(items.length)} รายการ</b><span></span><span>▲ ${nf(u)} · ▼ ${nf(items.length - u)}</span>`;
  $('#cWhy').value = kind === 'rep' ? 'ราคาซ้ำกับครั้งก่อน ป้ายเดิมถูกอยู่แล้ว' : ''; $('#cOther').value = ''; $('#cOtherL').hidden = true;
  $('#cType').value = ''; $('#cErr').textContent = '';
  $('#cTypeL').textContent = `พิมพ์ ${items.length} เพื่อยืนยัน`;
  $('#cGo').textContent = `ยืนยันติ๊ก ${nf(items.length)} รายการ`;
  check(); $('#cdlg').showModal(); ($('#cWhy').value ? $('#cType') : $('#cWhy')).focus();
});
const why = () => $('#cWhy').value === 'o' ? $('#cOther').value.trim() : $('#cWhy').value;
function check() { $('#cGo').disabled = !(job && why() && $('#cType').value.replace(/\D/g, '') === String(job.items.length)) }
$('#cWhy').addEventListener('change', () => { $('#cOtherL').hidden = $('#cWhy').value !== 'o'; if ($('#cWhy').value === 'o') $('#cOther').focus(); check() });
$('#cOther').addEventListener('input', check); $('#cType').addEventListener('input', check);
$('#cGo').addEventListener('click', async () => {
  const b = $('#cGo'); if (b.disabled || !job) return;
  b.disabled = true; b.textContent = 'กำลังบันทึก…'; $('#cErr').textContent = '';
  try {
    const j = await api({ action: 'bulk', token: sess.token, day: job.day, reason: why(), scope: job.scope,
      items: job.items.map(r => ({ art: r.art, t: r.t, div: r.div, desc: r.desc, o: r.o, n: r.n })) });
    for (const r of job.items) state[key(r)] = [1, sess.name + ' (Admin)', Date.now(), 1]; // แสดงทันที ไม่ต้องรอดึงใหม่
    $('#cdlg').close(); render(); toast(`ติ๊กแล้ว ${nf(j.n)} รายการ · ${job.scope}`, { day: job.day, batch: j.batch });
    loadHist(); setTimeout(pull, 1500);
  } catch (err) { $('#cErr').textContent = err.message === 'Failed to fetch' ? 'เชื่อมต่อไม่ได้ ลองใหม่อีกครั้ง' : err.message; check(); b.textContent = `ยืนยันติ๊ก ${nf(job.items.length)} รายการ` }
});

// ---------- ยกเลิก ----------
let tt, lastJob = null;
function toast(text, j) { lastJob = j; $('#toastT').textContent = text; $('#toast').hidden = false; clearTimeout(tt); tt = setTimeout(() => { $('#toast').hidden = true }, 15000) }
$('#toastUndo').addEventListener('click', () => { $('#toast').hidden = true; if (lastJob) undo(lastJob.day, lastJob.batch) });
async function undo(d, batch) {
  if (!authed()) { logout('หมดเวลา กรุณาใส่ PIN ใหม่'); return }
  try {
    const j = await api({ action: 'undo', token: sess.token, day: d, batch });
    toast(`ยกเลิกแล้ว ${nf(j.n)} รายการ` + (j.kept ? ` · คงไว้ ${nf(j.kept)} รายการที่พนักงานสแกนทับแล้ว` : ''), null);
    $('#toastUndo').hidden = true; setTimeout(() => { $('#toastUndo').hidden = false }, 15000);
    state = {}; await pull(); loadHist();
  } catch (err) { alert('ยกเลิกไม่สำเร็จ: ' + err.message) }
}
async function loadHist() {
  if (!authed() || !day) return;
  try {
    const j = await api({ action: 'batches', token: sess.token, day });
    $('#hist').innerHTML = j.batches.length ? j.batches.map(x => `<tr><td class="l n">${hm(x.at)}</td><td class="l">${esc(x.name)}</td><td class="l">${esc(x.reason)}</td><td class="l">${esc(x.scope)}</td><td class="n">${nf(x.n)}</td><td class="n">${x.live ? `<button class="a-btn" type="button" data-undo="${esc(x.batch)}">ยกเลิก</button>` : `<span class="gone">${x.undone ? 'ยกเลิกแล้ว' : 'สแกนทับแล้ว'}</span>`}</td></tr>`).join('') : '<tr><td colspan="6" class="empty">วันนี้ยังไม่มีการติ๊กโดยผู้ดูแล</td></tr>';
  } catch (e) { console.warn(e) }
}
$('#hist').addEventListener('click', e => { const b = e.target.closest('[data-undo]'); if (b && confirm('ยกเลิกการติ๊กชุดนี้?')) undo(day, b.dataset.undo) });
$('#refresh').addEventListener('click', async () => { const b = $('#refresh'); b.classList.add('spin'); try { await loadFiles(); await pull(); loadHist() } finally { b.classList.remove('spin') } });
$('#daySel').addEventListener('change', () => { lastOk = 0; render() }); // รอดึงสถานะของวันใหม่ก่อนจึงกดติ๊กได้

// ---------- เริ่ม ----------
banner(null);
liveLine();
if (authed()) openPanel(); else showLock();
dbAll().then(async all => {
  for (const o of all) DAYS.set(o.day, o);
  fillDays(); pull();
  await loadFiles(); pull();
});
setInterval(() => { if (!document.hidden) pull() }, 20e3);
setInterval(liveLine, 10e3);
document.addEventListener('visibilitychange', () => { if (!document.hidden) pull() });
})();
