/* หน้าผู้จัดการ — ติดตามความคืบหน้าการเปลี่ยนป้ายราคาแบบสด
   รายการสินค้า: อ่านจาก PDF ในโฟลเดอร์ pdf/ (ใช้ข้อมูลที่แอปพนักงานอ่านไว้ในเครื่องเดียวกันได้ด้วย)
   การติ๊ก: ดึงจาก Google Sheet (CHECK_SHEET_URL) ทุก 20 วินาที */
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
    const need = want.filter((f, i) => { const o = DAYS.get(f.day); return (i === 0 || f.day === day) && !sameFile(o, f) });
    for (const f of need) await readFile(f);
    filesKnown = want; const before = day; fillDays(); if (day !== before) pull();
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
const ui = { div: '', dir: '', st: '0', q: '', lim: 100 };
const SETUP = 'ยังไม่ได้ใส่ CHECK_SHEET_URL ใน config.js — หน้านี้แสดงรายการได้ แต่ยังไม่รู้ว่าพนักงานเปลี่ยนป้ายไปเท่าไร (ดูวิธีตั้งใน README.md)';
function banner(text, err, frac) {
  const b = $('#banner'); if (!text && !CFG.CHECK_SHEET_URL) { text = SETUP; err = true }
  if (!text) { b.hidden = true; return }
  b.hidden = false; b.className = 'banner' + (err ? ' err' : '');
  b.innerHTML = esc(text) + (frac != null ? `<div class="bar"><u style="width:${Math.round(frac * 100)}%"></u></div>` : '');
}
function render() {
  const d = DAYS.get(day);
  $('#main').hidden = !d;
  if (!d) { if (!$('#banner').textContent) banner(day ? 'กำลังเตรียมข้อมูล…' : 'ยังไม่มีไฟล์ PDF ในโฟลเดอร์ pdf'); return }
  $('#store').textContent = `สาขา ${d.store || '–'} · ใบปรับราคาวันที่ ${dayLbl(d.day)}`;
  document.title = `เปลี่ยนป้าย ${dayLbl(d.day)} · สาขา ${d.store || ''}`;
  const rows = d.rows.filter(r => r.dir !== 'S').map(r => { r.day = d.day; return r });
  const isOn = r => { const v = state[key(r)]; return v && v[0] };
  const done = rows.filter(isOn), total = rows.length, p = total ? done.length / total * 100 : 0;
  const ups = rows.filter(r => r.dir === 'U'), dns = rows.filter(r => r.dir === 'D');
  const left = total - done.length;
  const nAdm = done.filter(r => (state[key(r)] || [])[3]).length; // ติ๊กจากหน้าผู้ดูแลระบบ

  // hero
  const upDone = ups.filter(isOn).length, dnDone = dns.filter(isOn).length;
  $('#ringFg').style.strokeDashoffset = 326.7 * (1 - p / 100);
  $('#ringPct').textContent = `${pctS(p)}%`;
  $('#bigCnt').innerHTML = `${nf(done.length)}<small>/ ${nf(total)} ป้าย</small>`;
  const w = x => (total ? x / total * 100 : 0) + '%';
  $('#split').innerHTML = `<i style="width:${w(upDone)};background:#FF8A9B"></i><i style="width:${w(dnDone)};background:#7CC4FF"></i>`;
  $('#legend').innerHTML = `<span><em style="background:#FF8A9B"></em>ราคาขึ้น เปลี่ยนแล้ว ${nf(upDone)}</span><span><em style="background:#7CC4FF"></em>ราคาลง เปลี่ยนแล้ว ${nf(dnDone)}</span><span><em style="background:rgba(255,255,255,.25)"></em>ยังไม่เปลี่ยน ${nf(left)}</span>`;
  const ic = id => `<span><svg class="i"><use href="#i-${id}"/></svg></span>`;
  const fig = (cls, icon, k, v, sub) => `<div class="fig ${cls}"><div class="k">${ic(icon)}${k}</div><div class="v">${v}</div><div class="d">${sub}</div></div>`;
  $('#figs').innerHTML = fig('ok', 'check', 'เปลี่ยนแล้ว', nf(done.length), `${pctS(p)}% ของทั้งหมด` + (nAdm ? ` · สแกน ${nf(done.length - nAdm)} · Admin ${nf(nAdm)}` : ''))
    + fig('n', 'clock', 'ยังไม่เปลี่ยน', nf(left), `จาก ${nf(total)} รายการ`)
    + fig('up', 'up', 'ราคาขึ้น', `${nf(upDone)}<small> / ${nf(ups.length)}</small>`, `เหลือ ${nf(ups.length - upDone)}`)
    + fig('dn', 'down', 'ราคาลง', `${nf(dnDone)}<small> / ${nf(dns.length)}</small>`, `เหลือ ${nf(dns.length - dnDone)}`);

  // divisions
  const divs = [...new Set(rows.map(r => r.div))].sort((a, b) => parseInt(a) - parseInt(b));
  $('#divs').innerHTML = divs.map(v => {
    const rs = rows.filter(r => r.div === v), dn = rs.filter(isOn).length, pp = dn / rs.length * 100;
    const [cls, lab] = dn === rs.length ? ['ok', 'เสร็จแล้ว'] : dn === 0 ? ['lo', 'ยังไม่เริ่ม'] : pp < 70 ? ['mid', 'กำลังทำ'] : ['go', 'ใกล้เสร็จ'];
    return `<button class="dcard ${cls}" data-div="${esc(v)}" aria-pressed="${ui.div === v}"><span class="n">${esc(v)}</span><span class="s ${cls}">${lab}</span><span class="p">${pctS(pp)}%</span><span class="of">${nf(dn)} / ${nf(rs.length)}</span><span class="track"><u style="width:${pp}%"></u></span><span class="r"><span>เหลือ ${nf(rs.length - dn)}</span><span><span class="U">▲${rs.filter(r => r.dir === 'U' && !isOn(r)).length}</span> · <span class="D">▼${rs.filter(r => r.dir === 'D' && !isOn(r)).length}</span></span></span></button>`;
  }).join('');

  // list
  const q = ui.q.trim().toLowerCase();
  const L = rows.filter(r => (!ui.div || r.div === ui.div) && (!ui.dir || r.dir === ui.dir) && (ui.st === '1' ? isOn(r) : !isOn(r)) && (!q || String(r.art).includes(q) || r.desc.toLowerCase().includes(q)));
  $('#pendH').textContent = (ui.st === '1' ? 'รายการที่เปลี่ยนแล้ว' : 'รายการที่ยังไม่เปลี่ยน') + (ui.div ? ' · ' + ui.div : '');
  $('#pendP').textContent = `${nf(L.length)} รายการ` + (ui.div ? ' · แตะการ์ดแผนกอีกครั้งเพื่อดูทุกแผนก' : '');
  $('#byH').textContent = ui.st === '1' ? 'เปลี่ยนโดย' : 'กลุ่มสินค้า';
  $('#pend').innerHTML = L.length ? L.slice(0, ui.lim).map(r => { const v = state[key(r)]; return `<tr><td class="l c-art"><b>${r.art}</b></td><td class="desc">${esc(r.desc)}${abn(r) ? '<span class="tag">⚠ ' + (pct(r) > 0 ? '+' : '') + pct(r).toFixed(0) + '%</span>' : ''}</td><td class="l c-div"><span class="dv">${esc(r.div)}</span></td><td class="c-o">${fmt(r.o)}</td><td class="c-n ${r.dir}"><b>${fmt(r.n)}</b></td><td class="c-d ${r.dir}">${r.dir === 'U' ? '+' : '−'}${fmt(Math.abs(r.n - r.o))}</td><td class="l c-by">${ui.st === '1' && v ? esc(v[1]) + ' · ' + hm(v[2]) : esc(r.grp || '')}</td></tr>` }).join('') : '<tr><td colspan="7" class="empty">ไม่มีรายการ</td></tr>';
  $('#more').hidden = L.length <= ui.lim; $('#more').textContent = `แสดงเพิ่ม (อีก ${nf(L.length - ui.lim)} รายการ)`;
}
$('#divs').addEventListener('click', e => { const b = e.target.closest('.dcard'); if (!b) return; ui.div = ui.div === b.dataset.div ? '' : b.dataset.div; ui.lim = 100; render(); $('#pendH').scrollIntoView({ behavior: 'smooth', block: 'start' }) });
for (const [id, f] of [['#fDir', 'dir'], ['#fSt', 'st']]) $(id).addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; ui[f] = b.dataset.v; $(id).querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); ui.lim = 100; render() });
let qt; $('#q').addEventListener('input', e => { clearTimeout(qt); qt = setTimeout(() => { ui.q = e.target.value; ui.lim = 100; render() }, 150) });
$('#more').addEventListener('click', () => { ui.lim += 200; render() });
$('#refresh').addEventListener('click', async () => { const b = $('#refresh'); b.classList.add('spin'); try { await loadFiles(); await pull() } finally { b.classList.remove('spin') } });

// ---------- Export PDF: รายงาน A4 แนวนอน ----------
const DIVINFO = { 'F&V': ['🥬', 'ผักและผลไม้'], FV: ['🥬', 'ผักและผลไม้'], BUT: ['🥩', 'เนื้อสัตว์'], FISH: ['🐟', 'อาหารทะเล'], BK: ['🥐', 'เบเกอรี่'], FZ: ['🧊', 'แช่แข็งและนม'], DF1: ['🥫', 'ของแห้ง · เครื่องดื่ม'], DF2: ['🍪', 'ขนม · เครื่องสำอาง'], NF1: ['🔌', 'ไฟฟ้า · เครื่องเขียน'], NF2: ['🏠', 'ของใช้ในบ้าน · สิ่งทอ'], DRUG: ['💊', 'ยา'] };
const dc = d => String(d || '').replace(/^\d+\./, '');
const di = d => DIVINFO[dc(d).toUpperCase()] || ['📦', ''];
function buildReport() {
  const d = DAYS.get(day); if (!d) return false;
  const rows = d.rows.filter(r => r.dir !== 'S').map(r => { r.day = d.day; return r });
  const isOn = r => { const v = state[key(r)]; return v && v[0] };
  const total = rows.length, done = rows.filter(isOn), left = rows.filter(r => !isOn(r)), p = total ? done.length / total * 100 : 0;
  const ups = rows.filter(r => r.dir === 'U').length, dns = total - ups, ab = rows.filter(abn).length;
  const bar = x => `<span class="r-bar"><u style="width:${Math.min(100, x).toFixed(1)}%"></u></span>`;
  const now = new Date(), printed = `${now.getDate()} ${TM[now.getMonth()]} ${now.getFullYear()} ${hm(now)} น.`;
  const store = d.store || CFG.STORE || '';
  const divs = [...new Set(rows.map(r => r.div))].sort((a, b) => parseInt(a) - parseInt(b));
  // ผู้เปลี่ยนป้าย
  const sf = new Map();
  for (const r of done) { const n = String(state[key(r)][1] || '–').trim() || '–'; const o = sf.get(n) || { n: 0, d: new Set() }; o.n++; o.d.add(dc(r.div)); sf.set(n, o) }
  let staff = [...sf].sort((a, b) => b[1].n - a[1].n);
  if (staff.length > 12) { const rest = staff.slice(11); staff = staff.slice(0, 11).concat([[`อื่น ๆ (${rest.length} คน)`, { n: rest.reduce((s, x) => s + x[1].n, 0), d: new Set() }]]) }
  // รายการค้าง: แยกหน้าตามแผนก (แผนกละหน้าใหม่) → 2 คอลัมน์ x 22 แถว แบ่งหัวข้อย่อยตามกลุ่มสินค้า
  const PER = 22, divPages = [], grpOf = r => r.grp || '–';
  for (const v of divs) {
    const rs = left.filter(r => r.div === v).sort((a, b) => String(a.grp || '').localeCompare(String(b.grp || ''), undefined, { numeric: true }) || String(a.art).localeCompare(String(b.art), undefined, { numeric: true }));
    if (!rs.length) continue;
    // เรียงเป็นแถว (หัวกลุ่ม + สินค้า) → ตัดหน้าละ 2xPER แถว → แบ่งซ้าย/ขวาให้เท่ากัน
    const ent = []; let last = null;
    for (const r of rs) { if (r.grp !== last) { ent.push({ g: r.grp || '–' }); last = r.grp } ent.push(r) }
    const pages = [];
    for (let i = 0; i < ent.length;) {
      let take = Math.min(2 * PER, ent.length - i);
      if (take < ent.length - i && ent[i + take - 1].g) take--;               // ไม่ให้หัวกลุ่มค้างท้ายหน้า
      const pe = ent.slice(i, i + take); i += take;
      if (pe[0] && !pe[0].g) pe.unshift({ g: grpOf(pe[0]) + ' (ต่อ)' });
      if (pe.length <= 10) { pages.push({ one: true, cols: [pe] }); continue } // รายการน้อย: ตารางเดียวเต็มความกว้าง
      let cut = Math.ceil(pe.length / 2); if (pe[cut - 1].g) cut--;
      const L = pe.slice(0, cut), R = pe.slice(cut);
      if (R[0] && !R[0].g) R.unshift({ g: grpOf(R[0]) + ' (ต่อ)' });
      pages.push({ cols: [L, R] });
    }
    pages.forEach((pc, i) => divPages.push({ v, rs, pc, i, k: pages.length }));
  }
  const npg = 1 + divPages.length;
  const head = (sub, pg) => `<header><div><b>รายงานการเปลี่ยนป้ายราคา</b><small>สาขา ${esc(store)} · ใบปรับราคาวันที่ ${dayLbl(d.day)}</small></div><div class="r-meta">${sub}<small>พิมพ์ ${printed} · หน้า ${pg}/${npg}</small></div></header>`;
  const dtr = divs.map(v => {
    const rs = rows.filter(r => r.div === v), k = rs.filter(isOn).length, pp = k / rs.length * 100, [ic, th] = di(v);
    const [cls, lab] = k === rs.length ? ['ok', 'เสร็จแล้ว'] : k === 0 ? ['lo', 'ยังไม่เริ่ม'] : pp < 70 ? ['mid', 'กำลังทำ'] : ['go', 'ใกล้เสร็จ'];
    return `<tr><td class="r-l">${ic} <b>${esc(dc(v))}</b> <small>${esc(th)}</small></td><td>${nf(rs.length)}</td><td class="r-U">${nf(rs.filter(r => r.dir === 'U').length)}</td><td class="r-D">${nf(rs.filter(r => r.dir === 'D').length)}</td><td><b>${nf(k)}</b></td><td>${nf(rs.length - k)}</td><td class="r-pc"><b>${pctS(pp)}%</b>${bar(pp)}</td><td><span class="r-st r-${cls}">${lab}</span></td></tr>`;
  }).join('') + `<tr class="r-tot"><td class="r-l"><b>รวมทั้งสาขา</b></td><td>${nf(total)}</td><td class="r-U">${nf(ups)}</td><td class="r-D">${nf(dns)}</td><td><b>${nf(done.length)}</b></td><td>${nf(left.length)}</td><td class="r-pc"><b>${pctS(p)}%</b>${bar(p)}</td><td></td></tr>`;
  const str = staff.length ? staff.map(([nm, o]) => `<tr><td class="r-l">${esc(nm)}</td><td class="r-l"><small>${esc([...o.d].join(' / '))}</small></td><td><b>${nf(o.n)}</b></td></tr>`).join('') : '<tr><td colspan="3" class="r-l"><small>ยังไม่มีการเปลี่ยนป้าย</small></td></tr>';
  let h = `<section class="r-rp">${head('สรุปภาพรวม', 1)}
<div class="r-kpis">
<div class="r-k r-big"><span>ความคืบหน้า</span><b>${pctS(p)}%</b>${bar(p)}<small>เปลี่ยนแล้ว ${nf(done.length)} จาก ${nf(total)} รายการ</small></div>
<div class="r-k"><span>เปลี่ยนแล้ว</span><b class="r-ok">${nf(done.length)}</b><small>รายการ</small></div>
<div class="r-k"><span>ยังไม่เปลี่ยน</span><b class="r-wk">${nf(left.length)}</b><small>รายการ</small></div>
<div class="r-k"><span>ราคาขึ้น</span><b class="r-U">▲ ${nf(ups)}</b><small>รายการ</small></div>
<div class="r-k"><span>ราคาลง</span><b class="r-D">▼ ${nf(dns)}</b><small>รายการ</small></div>
<div class="r-k"><span>⚠ ผิดปกติ (±${CFG.ABNORMAL_PCT}%)</span><b class="r-wk">${nf(ab)}</b><small>รายการ</small></div>
</div>
<div class="r-cols"><div><h3>รายแผนก</h3><table class="r-dv"><thead><tr><th class="r-l">แผนก</th><th>ทั้งหมด</th><th>ขึ้น</th><th>ลง</th><th>เปลี่ยนแล้ว</th><th>คงเหลือ</th><th>ความคืบหน้า</th><th>สถานะ</th></tr></thead><tbody>${dtr}</tbody></table></div>
<div><h3>ผู้เปลี่ยนป้าย</h3><table><thead><tr><th class="r-l">ชื่อ</th><th class="r-l">แผนก</th><th>รายการ</th></tr></thead><tbody>${str}</tbody></table>
<div class="r-sign"><div><span></span>Duty Mgr. / ASGM</div><div><span></span>SGM</div></div></div></div>
<footer>หมายเหตุ: ข้อมูลการเปลี่ยนป้ายบันทึกจากแอปเช็คราคา ณ เวลาที่พิมพ์${left.length ? ' · รายการที่ยังไม่เปลี่ยนแสดงในหน้าถัดไป' : ' · เปลี่ยนป้ายครบทุกรายการแล้ว'}</footer></section>`;
  const th = '<colgroup><col style="width:15%"><col><col style="width:13%"><col style="width:13%"><col style="width:12%"><col style="width:5%"></colgroup><thead><tr><th class="r-l">ART.NO</th><th class="r-l">สินค้า</th><th>เดิม</th><th>ใหม่</th><th>ผลต่าง</th><th>✓</th></tr></thead>';
  const th1 = th.replace('<col style="width:15%"><col>', '<col style="width:11%"><col style="width:47%">').replace(/width:13%/g, 'width:11%').replace('width:12%', 'width:11%').replace('width:5%', 'width:4%');
  const trs = c => c.map(r => r.g ? `<tr class="r-dg"><td colspan="6">${esc(r.g)}</td></tr>`
    : `<tr><td class="r-l"><b>${esc(r.art)}</b></td><td class="r-l">${esc(r.desc)}${abn(r) ? ' ⚠' : ''}</td><td>${fmt(r.o)}</td><td class="r-${r.dir}"><b>${fmt(r.n)}</b></td><td class="r-${r.dir}">${r.dir === 'U' ? '+' : '−'}${fmt(Math.abs(r.n - r.o))}</td><td><span class="r-box"></span></td></tr>`).join('');
  divPages.forEach(({ v, rs, pc, i, k }, j) => {
    const [ic, thn] = di(v), all = rows.filter(r => r.div === v), u = rs.filter(r => r.dir === 'U').length, a = rs.filter(abn).length;
    h += `<section class="r-rp">${head(`รายการที่ยังไม่เปลี่ยน · ${esc(dc(v))}`, j + 2)}
<div class="r-band"><span class="r-bic">${ic}</span><div class="r-bn"><b>${esc(v)}</b><small>${esc(thn)}</small></div>
<div class="r-bs"><span>ค้าง <b>${nf(rs.length)}</b> / ${nf(all.length)} รายการ</span><span class="r-U">▲ ${nf(u)}</span><span class="r-D">▼ ${nf(rs.length - u)}</span>${a ? `<span class="r-wk">⚠ ${nf(a)}</span>` : ''}${k > 1 ? `<span class="r-pg">หน้า ${i + 1}/${k} ของแผนก</span>` : ''}</div>
</div>
<div class="r-two${pc.one ? ' r-one' : ''}">${pc.cols.map(c => `<table class="r-pl">${pc.one ? th1 : th}<tbody>${trs(c)}</tbody></table>`).join('')}</div>
${i === k - 1 ? `<div class="r-bsg"><span>ผู้รับผิดชอบแผนก <i></i></span><span>เวลาเสร็จ <i class="r-sh"></i> น.</span><span>ผู้ตรวจสอบ <i></i></span></div>` : ''}</section>`;
  });
  $('#report').innerHTML = h;
  return `รายงานเปลี่ยนป้าย_${store}_${d.day}`;
}
$('#exportPdf').addEventListener('click', async () => {
  const name = buildReport(); if (!name) { alert('ยังไม่มีข้อมูลใบปรับราคา'); return }
  const t = document.title; document.title = name;
  try { await document.fonts.ready } catch (e) {}
  setTimeout(() => { window.print(); setTimeout(() => { document.title = t }, 500) }, 50);
});

// ---------- เริ่ม ----------
banner(null);
liveLine();
dbAll().then(async all => {
  for (const o of all) DAYS.set(o.day, o);
  fillDays(); pull();
  await loadFiles(); pull();
});
setInterval(() => { if (!document.hidden) pull() }, 20e3);
setInterval(() => { if (!document.hidden) loadFiles() }, 10 * 60e3);
setInterval(liveLine, 10e3);
document.addEventListener('visibilitychange', () => { if (!document.hidden) pull() });
})();
