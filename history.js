/* หน้าประวัติการปรับราคา สำหรับจอคอม — ใช้ไฟล์ PDF ชุดเดียวกับแอป (เก็บในเครื่องร่วมกัน) */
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
const isSha = id => /^[0-9a-f]{40}$/.test(String(id || ''));
function sameFile(o, f) {
  if (!o || o.pv !== PV || o.fileId === 'stale') return false;
  if (o.fileId === f.id) return true;
  if (isSha(f.id) && isSha(o.fileId)) return false;                  // GitHub บอกว่าไฟล์ถูกแก้จริง
  if (f.size && o.size) return f.size === o.size;                    // ข้ามทาง: ดูจากขนาดไฟล์
  return !isSha(f.id);                                               // ทางสำรองไม่รู้ขนาด: ใช้ของเดิมไปก่อน
}
try { navigator.storage && navigator.storage.persist && navigator.storage.persist() } catch (e) {} // ขอให้เบราว์เซอร์ไม่ลบข้อมูลเองตอนเครื่องเต็ม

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

// ---------- หน้าประวัติการปรับราคา (จอคอม) ----------
const DAYS = new Map(); let chartRows = null, items = [], sel = null;
// ใครเปลี่ยนป้าย: ดึงจากชีตเช็คป้าย (?action=state) ทีละวัน · key = day|art|t → [เปลี่ยนแล้ว?, ชื่อ, เวลา ms]
const WHO = new Map(), whoDays = new Map(); // day -> เวลาที่ดึงล่าสุด
const kOf = r => r.day + '|' + r.art + '|' + r.t;
const tStr = ms => { const d = new Date(ms); return isNaN(d) ? '' : `${d.getDate()} ${TM[d.getMonth()]} ${d.toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' })} น.` };
function whoOf(r) { const v = WHO.get(kOf(r)); return v && v[0] ? { name: v[1] || 'ไม่ระบุชื่อ', ms: v[2] } : null }
let whoBusy = false;
async function loadWho(force) {
  if (whoBusy || !CFG.CHECK_SHEET_URL) return; whoBusy = true;
  try {
    const days = [...DAYS.keys()].sort((a, b) => dnum(b).localeCompare(dnum(a))), newest = days[0];
    for (const d of days) {
      if (!force && whoDays.has(d) && d !== newest) continue; // วันเก่าดึงครั้งเดียวพอ วันล่าสุดดึงซ้ำ
      try {
        const j = await (await fetch(`${CFG.CHECK_SHEET_URL}?action=state&day=${encodeURIComponent(d)}`, { cache: 'no-store' })).json();
        if (j.ok) { for (const k of [...WHO.keys()]) if (k.startsWith(d + '|')) WHO.delete(k); for (const [k, v] of Object.entries(j.items || {})) WHO.set(k, v); whoDays.set(d, Date.now()) }
      } catch (e) {}
    }
  } finally { whoBusy = false }
  renderList(); if (sel) show(sel, true);
}
const F = { q: '', div: '', dir: '', when: 'today', sort: 'div', lim: 200 };
const divCode = d => String(d || '').replace(/^\d+\./, '');
function rebuild() {
  const days = [...DAYS.keys()].sort((a, b) => dnum(a).localeCompare(dnum(b))), last = days[days.length - 1];
  const by = new Map();
  for (const d of days) for (const r of DAYS.get(d).rows) { r.day = d; (by.get(r.art) || by.set(r.art, []).get(r.art)).push(r) }
  items = [];
  for (const [art, rs] of by) {
    const ch = rs.filter(r => r.dir !== 'S'); if (!ch.length) continue;
    const L = ch[ch.length - 1], f = ch[0];
    items.push({ art, rs, ch, L, desc: L.desc, div: L.div, grp: L.grp, n: ch.length, today: L.day === last, net: L.n - f.o, netp: f.o ? (L.n - f.o) / f.o * 100 : 0, abn: ch.some(abn) });
  }
  const divs = [...new Set(items.map(x => x.div))].sort((a, b) => parseInt(a) - parseInt(b));
  const cur = $('#fDiv').value; $('#fDiv').innerHTML = '<option value="">ทุกแผนก</option>' + divs.map(d => `<option value="${esc(d)}">${esc(d)}</option>`).join(''); $('#fDiv').value = cur;
  const store = days.length ? DAYS.get(last).store : '';
  $('#sub').textContent = days.length ? `สาขา ${store} · ข้อมูลปรับราคาวันที่ ${dayLbl(last)} ${last.slice(6)} · กราฟย้อนหลัง ${days.length} วัน (${dayLbl(days[0])} – ${dayLbl(last)})` : 'ยังไม่มีข้อมูล';
  renderList(); if (sel) show(sel);
}
function filtered() {
  const q = F.q.trim().toLowerCase(), last = [...DAYS.keys()].sort((a, b) => dnum(b).localeCompare(dnum(a)))[0];
  // แสดงเฉพาะสินค้าในใบปรับราคาล่าสุด (กราฟยังดูย้อนหลังได้ครบทุกใบ)
  const base = x => x.L.day === last && (!F.div || x.div === F.div) && (!F.dir || x.L.dir === F.dir) && (F.when !== 'multi' || x.n > 1) && (F.when !== 'abn' || abn(x.L)) && (F.when !== 'rep' || x.n > 1 && Math.abs(x.ch[x.ch.length - 2].n - x.L.n) < 1e-9);
  const hitq = x => !q || String(x.art).includes(q) || x.desc.toLowerCase().includes(q);
  let rs = items.filter(x => base(x) && hitq(x)); F.other = false;
  if (q && !rs.length) { rs = items.filter(hitq); F.other = rs.length > 0 } // ค้นหาแล้วไม่อยู่ในใบล่าสุด → แสดงจากใบก่อนหน้าแทน
  const S = { div: (a, b) => parseInt(a.div) - parseInt(b.div) || String(a.grp).localeCompare(String(b.grp), undefined, { numeric: true }) || a.art - b.art, recent: (a, b) => dnum(b.L.day).localeCompare(dnum(a.L.day)) || b.n - a.n, count: (a, b) => b.n - a.n || dnum(b.L.day).localeCompare(dnum(a.L.day)), pct: (a, b) => Math.abs(pct(b.L)) - Math.abs(pct(a.L)), art: (a, b) => a.art - b.art };
  return rs.sort(S[F.sort]);
}
function renderList() {
  const rs = filtered(); $('#cnt').textContent = F.other ? `ไม่ได้ปรับวันล่าสุด · พบในวันก่อนหน้า ${rs.length.toLocaleString()} รายการ` : `${rs.length.toLocaleString()} รายการที่ปรับราคาวันล่าสุด`;
  $('#tb').innerHTML = rs.slice(0, F.lim).map(x => {
    const L = x.L, p = pct(L);
    return `<tr data-a="${x.art}" class="${sel === x.art ? 'on' : ''}"><td class="m">${x.art}</td><td class="d">${esc(x.desc)}${x.abn ? ' <span class="w" title="มีครั้งที่ปรับเกิน ±' + CFG.ABNORMAL_PCT + '%">⚠</span>' : ''}</td><td class="c-dv"><span class="dv">${esc(divCode(x.div))}</span></td>`
      + `<td class="c c-n">${x.n}</td><td class="r c-day">${dayLbl(L.day)}</td><td class="r c-pr ${L.dir}"><b>${fmt(L.n)}</b></td><td class="r c-pc ${L.dir}">${L.dir === 'U' ? '▲' : '▼'} ${Math.abs(p).toFixed(1)}%</td><td class="wh">${(w => w ? esc(w.name) : x.today ? '<span class="no">ยังไม่เปลี่ยน</span>' : '–')(whoOf(L))}</td></tr>`;
  }).join('') + (rs.length > F.lim ? `<tr><td colspan="8" class="more"><button id="more">แสดงเพิ่ม (${(rs.length - F.lim).toLocaleString()})</button></td></tr>` : '')
    + (!rs.length ? '<tr><td colspan="8" class="none">ไม่พบสินค้าตามเงื่อนไข</td></tr>' : '');
}
const narrow = () => matchMedia('(max-width:760px)').matches;
function closeD() { document.body.classList.remove('showd') }
function show(art, keep) {
  const x = items.find(i => i.art === art); if (!x) return; sel = art;
  document.querySelectorAll('#tb tr.on').forEach(t => t.classList.remove('on')); const tr = document.querySelector(`#tb tr[data-a="${art}"]`); if (tr) tr.classList.add('on');
  const L = x.L, d = L.n - L.o, p = pct(L);
  $('#detail').innerHTML = `<button class="dback" id="dback">‹ กลับไปรายการ</button><div class="dh"><h2>${esc(x.desc)}</h2><div class="meta">ART.NO <b>${x.art}</b> · ${esc(x.div)} · ${esc(x.grp)}</div></div>
<div class="kp"><div class="k big ${L.dir}"><span>ราคาล่าสุด · ${dayLbl(L.day)} ${L.day.slice(6)} ${esc(L.t.slice(0, 5))} น.</span><b>${fmt(L.n)}</b><small>${L.dir === 'U' ? '▲ เพิ่ม' : '▼ ลด'} ${fmt(Math.abs(d))} บาท (${p > 0 ? '+' : '−'}${Math.abs(p).toFixed(1)}%) จาก ${fmt(L.o)}</small></div>
<div class="k"><span>เปลี่ยนป้ายล่าสุด</span>${(w => w ? `<b class="nm">${esc(w.name)}</b><small>${tStr(w.ms)} · ราคาวันที่ ${dayLbl(L.day)}</small>` : `<b class="nm no">${x.today ? 'ยังไม่เปลี่ยน' : 'ไม่มีบันทึก'}</b><small>${x.today ? 'ปรับวันที่ ' + dayLbl(L.day) : 'ปรับวันที่ ' + dayLbl(L.day) + ' · ไม่พบในชีต'}</small>`)(whoOf(L))}</div>
<div class="k"><span>ปรับในช่วงนี้</span><b>${x.n} ครั้ง</b><small>ในช่วง ${DAYS.size} วันที่มีข้อมูล</small></div>
<div class="k"><span>สุทธิทั้งช่วง</span><b class="${x.net >= 0 ? 'U' : 'D'}">${x.net >= 0 ? '+' : '−'}${fmt(Math.abs(x.net))}</b><small>${fmt(x.ch[0].o)} → ${fmt(L.n)} (${x.netp >= 0 ? '+' : '−'}${Math.abs(x.netp).toFixed(1)}%)</small></div></div>
<section class="chart"><div class="h"><b>กราฟการปรับราคา</b><span>จุดแดง = ขึ้น · จุดเขียว = ลง</span></div><div class="fig"><svg id="pc" role="img" aria-label="กราฟประวัติราคา"></svg></div></section>
<table class="ht"><thead><tr><th>วันที่ปรับ</th><th>เวลา</th><th class="r">ราคาเดิม</th><th class="r">ราคาใหม่</th><th class="r">ผลต่าง</th><th class="r">%</th><th>เปลี่ยนป้ายโดย</th></tr></thead><tbody>${x.ch.slice().reverse().map(r => `<tr><td>${dayLbl(r.day)} ${r.day.slice(6)}</td><td>${esc(r.t.slice(0, 5))}</td><td class="r"><s>${fmt(r.o)}</s></td><td class="r ${r.dir}"><b>${fmt(r.n)}</b></td><td class="r ${r.dir}">${r.dir === 'U' ? '+' : '−'}${fmt(Math.abs(r.n - r.o))}</td><td class="r ${r.dir}">${r.dir === 'U' ? '▲' : '▼'} ${Math.abs(pct(r)).toFixed(1)}%${abn(r) ? ' <span class="w" title="ผิดปกติ">⚠</span>' : ''}</td><td>${(w => w ? `<b>${esc(w.name)}</b> <small class="mu">${tStr(w.ms)}</small>` : '<span class="mu">–</span>')(whoOf(r))}</td></tr>`).join('')}</tbody></table>`;
  drawChart(x.rs); requestAnimationFrame(() => drawChart());
  if (location.hash !== '#' + art) history.replaceState(null, '', '#' + art);
  if (!keep) $('#detail').scrollTop = 0;
  if (!keep && narrow() && !document.body.classList.contains('showd')) { document.body.classList.add('showd'); history.pushState('d', '', location.hash) }
}
function csv() {
  const rs = filtered(), q = v => `"${String(v).replace(/"/g, '""')}"`;
  const lines = [['ART.NO', 'สินค้า', 'แผนก', 'จำนวนครั้งที่ปรับ', 'วันที่ปรับล่าสุด', 'ราคาเดิม', 'ราคาใหม่', 'ทิศทาง', '%', 'เปลี่ยนป้ายล่าสุดโดย'].map(q).join(',')]
    .concat(rs.map(x => [x.art, x.desc, x.div, x.n, x.L.day, x.L.o, x.L.n, x.L.dir === 'U' ? 'ขึ้น' : 'ลง', pct(x.L).toFixed(1), (whoOf(x.L) || {}).name || ''].map(q).join(',')));
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['﻿' + lines.join('\n')], { type: 'text/csv' }));
  a.download = `ประวัติปรับราคา_${new Date().toISOString().slice(0, 10)}.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
let syncing = false;
async function sync() {
  if (syncing || !configured) return; syncing = true; $('#refresh').classList.add('spin');
  try {
    const listed = await listFiles(), full = !!listed.full;
    const per = new Map(); for (const f of listed) { const day = nameDay(f.name); if (day) per.set(day, { ...f, day }) }
    const want = [...per.values()].sort((a, b) => dnum(b.day).localeCompare(dnum(a.day))).slice(0, CFG.KEEP_DAYS);
    const todo = want.filter(f => !sameFile(DAYS.get(f.day), f));
    for (let i = 0; i < todo.length; i++) {
      const f = todo[i]; $('#st').textContent = `กำลังอ่าน ${f.name} (${i + 1}/${todo.length})`;
      const res = await fetch(f.url, { cache: 'no-store' }); if (!res.ok) continue;
      const buf = await res.arrayBuffer(), got = buf.byteLength, p = await parsePdf(buf, f.name);
      const o = { day: p.day, store: p.store, summary: p.summary, rows: p.rows, ok: verify(p), fileId: f.size && got !== f.size ? 'stale' : f.id, size: got, name: f.name, pv: PV };
      DAYS.set(o.day, o); dbPut(o); rebuild();
    }
    if (want.length && full) { const keep = new Set(want.map(f => f.day)); for (const d of [...DAYS.keys()]) if (!keep.has(d)) { DAYS.delete(d); dbDel(d) } }
    $('#st').textContent = 'อัปเดต ' + new Date().toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' }) + ' น.'; rebuild(); loadWho();
  } catch (e) { console.error(e); $('#st').textContent = 'ดึงไฟล์ไม่สำเร็จ — กดรีเฟรช' }
  finally { syncing = false; $('#refresh').classList.remove('spin') }
}
// ---------- events ----------
let qt; $('#q').addEventListener('input', e => { clearTimeout(qt); qt = setTimeout(() => { F.q = e.target.value; F.lim = 200; renderList() }, 120) });
$('#q').addEventListener('keydown', e => { if (e.key === 'Enter') { clearTimeout(qt); F.q = e.target.value; renderList(); const r = filtered()[0]; if (r) show(r.art) } });
for (const [id, k] of [['fDiv', 'div'], ['fDir', 'dir'], ['fWhen', 'when'], ['fSort', 'sort']]) $('#' + id).addEventListener('change', e => { F[k] = e.target.value; F.lim = 200; renderList() });
$('#tb').addEventListener('click', e => { if (e.target.id === 'more') { F.lim += 300; renderList(); return } const tr = e.target.closest('tr[data-a]'); if (tr) show(+tr.dataset.a) });
document.addEventListener('keydown', e => {
  if (!['ArrowDown', 'ArrowUp'].includes(e.key) || !sel || e.target.tagName === 'SELECT') return;
  const rs = filtered().slice(0, F.lim), i = rs.findIndex(x => x.art === sel), n = rs[i + (e.key === 'ArrowDown' ? 1 : -1)];
  if (n) { e.preventDefault(); show(n.art); const tr = document.querySelector(`#tb tr[data-a="${n.art}"]`); if (tr) tr.scrollIntoView({ block: 'nearest' }) }
});
$('#detail').addEventListener('click', e => { if (e.target.id === 'dback') history.state === 'd' ? history.back() : closeD() });
window.addEventListener('popstate', closeD);
$('#refresh').addEventListener('click', () => { sync(); loadWho(true) }); $('#csv').addEventListener('click', csv);
new ResizeObserver(() => drawChart()).observe($('#detail'));
dbAll().then(all => { for (const o of all) DAYS.set(o.day, o); const h = +location.hash.slice(1); if (h && !narrow()) sel = h; rebuild(); loadWho(); sync() });
setInterval(() => { if (!document.hidden) loadWho() }, 60e3);
setInterval(() => { if (!document.hidden) sync() }, 10 * 60e3);
