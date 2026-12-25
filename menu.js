/* เมนูด้านซ้ายที่ใช้ร่วมกันของหน้า manager.html และ history.html — พับ/กางได้ และจำค่าไว้ในเครื่อง */
(() => {
const SELF = 'price';   // หน้านี้อยู่ในระบบไหน: price | hht | box
const LS = { get: k => { try { return localStorage.getItem(k) } catch (e) { return null } }, set: (k, v) => { try { localStorage.setItem(k, v) } catch (e) {} } };
const I = {
  tag: 'M3 12V4a1 1 0 0 1 1-1h8l9 9-9 9zM7.5 7.5h.01', line: 'M3 3v18h18M7 15l4-5 3 3 5-6',
  hht: 'M8.5 2.5h7A2.5 2.5 0 0 1 18 5v14a2.5 2.5 0 0 1-2.500 2.500h-7A2.500 2.500 0 0 1 6 19V5a2.500 2.500 0 0 1 2.500-2.500zM9 6h6v6H9zM10 16h4',
  cal: 'M4 5h16v15H4zM4 10h16M8 3v4M16 3v4M8 14h8', time: 'M3 6h7M14 6h7M3 12h11M18 12h3M3 18h5M12 18h9',
  add: 'M4 4h16v5H4zM5 9v11h14V9M12 12v5M9.500 14.500h5', doc: 'M6 3h9l4 4v14H6zM9 11h7M9 15h7', ship: 'M2 6h12v10H2zM14 10h4l4 3v3h-8M6 19h.01M18 19h.01',
  find: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM16 16l5 5', dash: 'M4 20V10M10 20V4M16 20v-7M22 20H2',
  shield: 'M12 3l7 3v5c0 4.500-3 8.200-7 10-4-1.800-7-5.500-7-10V6zM9 12l2 2 4-4',
  board: 'M4 4h7v7H4zM13 4h7v4h-7zM13 11h7v9h-7zM4 14h7v6H4z',
  link: 'M10 14a4 4 0 0 0 6 .4l3-3a4 4 0 0 0-5.700-5.700l-1.500 1.500M14 10a4 4 0 0 0-6-.4l-3 3a4 4 0 0 0 5.700 5.700l1.500-1.500'
};
// k = ส่วนที่ต่อท้ายลิงก์ของแต่ละระบบ
const MENU = [
  { app: 'report', h: 'รายงานสาขา', c: '#004C97', bg: '#E3EEFA', items: [['overview', 'board', 'ภาพรวมสาขา']] },
  { app: 'price', h: 'ป้ายราคา', c: '#B3000C', bg: '#FBE4E6', items: [['manager.html', 'tag', 'ติดตามการเปลี่ยนป้าย'], ['history.html', 'line', 'ประวัติการปรับราคา'], ['admin.html', 'shield', 'ผู้ดูแลระบบ']] },
  { app: 'hht', h: 'เครื่อง HHT', c: '#0B6B5F', bg: '#DDEFEB', items: [['dashboard', 'hht', 'สถานะเครื่อง'], ['history', 'cal', 'ประวัติการใช้งาน'], ['timeline', 'time', 'ไทม์ไลน์']] },
  { app: 'box', h: 'กล่องเอกสาร', c: '#00549E', bg: '#DCEBFA', items: [['add', 'add', 'ลงทะเบียนกล่อง'], ['reg', 'doc', 'พิมพ์ใบคุม'], ['ship', 'ship', 'จัดส่ง Iron'], ['search', 'find', 'ค้นหาและแก้ไข'], ['dash', 'dash', 'ภาพรวมกล่องเอกสาร']] }
];
const isExec = u => /^https:\/\/script\.google\.com\/.+\/exec$/.test(u);
// ลิงก์ของระบบอื่น — ถ้าลิงก์เปลี่ยน แก้ที่ 3 บรรทัดนี้ที่เดียว ทุกเครื่องเปลี่ยนตาม
const LINK = {
  hht: 'https://script.google.com/macros/s/AKfycbxSKL66cQ17ZRX6esJDUUzndhIlknXgEA-PLDx1tW7mSJwdyYDvLEjvHEERNawRcAo-Qw/exec',
  box: 'https://script.google.com/macros/s/AKfycbyqAtg3DV6g7VPct3nredjLSC3N5HOGxfHwuZ57myFY7xhfU9-RYZDEIJD-ewIK1nl2/exec',
  report: 'https://claude.ai/artifact/2nz4WkAgU1NkKvuTshPUw2'  // ภาพรวมสาขา (เปิดแท็บใหม่)
};
const APPS = { hht: { name: 'ระบบเบิก-คืน HHT' }, box: { name: 'ระบบกล่องเอกสาร' } };
const base = app => { if (app === 'price') return './'; if (app === 'report') return LINK.report; const u = LINK[app] || LS.get('sm_url_' + app) || ''; return isExec(u) ? u : '' };
const TARGET = '_self';
const urlOf = (app, k) => { const b = base(app); return !b ? '' : app === 'report' ? b : app === 'price' ? b + k : b + (app === 'hht' ? '?view=' : '?tab=') + k };
const svg = (d, c) => `<svg viewBox="0 0 24 24" aria-hidden="true"${c ? ` style="color:${c}"` : ''}><path d="${d}"/></svg>`;
const at = s => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const root = document.documentElement, phone = matchMedia('(max-width:760px)');
const css = document.createElement('style');
css.textContent = `
.sm,.sm-dlg{font-family:var(--font)}
.sm{position:fixed;left:0;top:0;bottom:0;width:240px;z-index:40;box-sizing:border-box;background:#F6F7F4;border-right:1px solid #D5D9D2;padding:14px 12px;display:flex;flex-direction:column;gap:3px;overflow-y:auto;overflow-x:hidden;color:#15181C}
.sm-top{display:flex;align-items:center;gap:8px;min-height:48px;margin-bottom:8px}
.sm-top>div{line-height:1.3;padding-left:4px;white-space:nowrap}.sm-top b{font-size:17px;display:block}.sm-top small{font-size:13px;color:#5A6069}
.sm button{font-family:inherit;color:inherit;cursor:pointer}
.sm .sm-tg{width:44px;height:44px;padding:0;flex:none;border:0;background:transparent;border-radius:10px;display:grid;place-items:center}
.sm svg,.sm-fab svg{width:22px;height:22px;flex:none;fill:none;stroke:currentColor;stroke-width:1.900;stroke-linecap:round;stroke-linejoin:round}
.sm h2{margin:0;padding:12px 11px 4px;font-size:14px;font-weight:600;border-top:1px solid #D5D9D2;white-space:nowrap}
.sm h2.f{border-top:0;padding-top:0}
.sm .sm-i{height:auto;display:flex;align-items:center;gap:12px;min-height:44px;padding:0 11px;border:0;border-radius:10px;background:transparent;text-align:left;text-decoration:none;color:#15181C;font-size:15px;white-space:nowrap;width:100%;box-sizing:border-box}
.sm .sm-i:hover,.sm .sm-tg:hover{background:#E9ECE6}
.sm .sm-i[aria-current]{font-weight:700;background:var(--sm-on)}
.sm .sm-i>span:nth-of-type(1){overflow:hidden;text-overflow:ellipsis}
.sm .badge:empty,.sm .sm-tag:empty{display:none}.sm-tag{margin-left:auto;font-size:12px;color:#5A6069}.sm .badge{margin-left:auto}
.sm .sm-set{margin-top:auto;color:#4A5059;font-size:14px}
.sm-fab,.sm-bk{display:none}
.sm-dlg{border:0;border-radius:16px;padding:22px;width:min(460px,calc(100vw - 32px));box-sizing:border-box;color:#15181C}
.sm-dlg::backdrop{background:rgba(21,24,28,.45)}
.sm-dlg h3{margin:0 0 4px;font-size:19px}.sm-dlg p{margin:0 0 14px;font-size:14px;line-height:1.6;color:#4A5059}
.sm-dlg label{display:block;font-size:14px;font-weight:600;margin-bottom:12px}
.sm-dlg input{display:block;width:100%;box-sizing:border-box;height:44px;margin-top:5px;border:1px solid #7B8490;border-radius:10px;padding:0 12px;font:inherit;font-weight:400}
.sm-dlg .e{color:#B3000C;font-size:14px;min-height:21px}
.sm-dlg .b{display:flex;justify-content:flex-end;gap:10px;margin-top:6px}
.sm-dlg .b button{min-height:44px;padding:0 18px;border-radius:10px;border:1px solid #C9CFD6;background:#fff;font:inherit;font-weight:600;cursor:pointer}
.sm-dlg .b .p{background:#0068C4;border-color:#0068C4;color:#fff}
@media(min-width:761px){
  body{padding-left:240px}
  html.sm-min body{padding-left:66px}
  html.sm-min .sm{width:66px;padding-left:10px;padding-right:10px}
  html.sm-min .sm-top>div,html.sm-min .sm .sm-i span{display:none}
  html.sm-min .sm h2{font-size:0;padding:8px 0 0;margin-top:5px}html.sm-min .sm h2.f{margin:0;padding:0}
}
@media(max-width:760px){
  .sm{display:none;width:270px}
  html.sm-show .sm{display:flex}
  html.sm-show .sm-bk{display:block;position:fixed;inset:0;z-index:39;border:0;background:rgba(21,24,28,.45)}
  .sm-fab{display:grid;place-items:center;position:fixed;left:14px;bottom:14px;z-index:25;width:50px;height:50px;border-radius:50%;border:0;background:#13253F;color:#fff;box-shadow:0 4px 14px rgba(0,0,0,.3);cursor:pointer}
}
.sm{background:#fff!important;border-right-color:var(--line)!important;color:var(--ink)!important}
.sm h2{color:var(--muted)!important;border-top-color:var(--line)!important;font-size:13px!important}
html.sm-min .sm h2{font-size:0!important}
.sm .sm-i{color:var(--ink)!important;font-weight:400}.sm .sm-i[aria-current]{font-weight:700!important}.sm .sm-i svg{color:var(--cpd,#004C97)!important}
.sm .sm-i:hover,.sm .sm-tg:hover{background:var(--hover)!important}
.sm .sm-i[aria-current]{background:var(--dn-bg)!important;color:var(--cpd,#004C97)!important}
@media print{.sm,.sm-fab,.sm-bk,.sm-dlg{display:none!important}html body{padding-left:0!important}}`;
document.head.append(css);

const saved = LS.get('sm_min');
root.classList.toggle('sm-min', saved === null ? innerWidth < 1350 : saved === '1');

const nav = document.createElement('nav'); nav.className = 'sm'; nav.setAttribute('aria-label', 'เมนูหลัก');
const extra = { reg: '<span class="badge" id="regBadge"></span>', ship: '<span class="sm-tag">PIN</span><span class="badge" id="shipBadge" style="margin-left:0"></span>' };
nav.innerHTML = `<div class="sm-top"><button class="sm-tg" type="button">${svg('M4 7h16M4 12h16M4 17h16')}</button><div><b>ระบบงานสาขา 025</b><small>สุพรรณบุรี</small></div></div>`
  + MENU.map((g, n) => `<h2 class="${n ? '' : 'f'}" style="color:${g.c}">${g.h}</h2>` + g.items.map(([k, i, t]) => {
    const inner = `${svg(I[i], g.c)}<span>${t}</span>${SELF === 'box' && g.app === 'box' ? extra[k] || '' : k === 'ship' || k === 'admin.html' ? '<span class="sm-tag">PIN</span>' : ''}`;
    if (g.app === SELF && SELF !== 'price') return `<button class="sm-i" type="button" title="${t}" data-go="${k}" style="--sm-on:${g.bg}">${inner}</button>`;
    return `<a class="sm-i" title="${t}" data-app="${g.app}" data-k="${k}" style="--sm-on:${g.bg}" target="${g.app === 'report' ? '_blank" rel="noopener' : TARGET}" href="${at(urlOf(g.app, k) || '#')}">${inner}</a>`;
  }).join('')).join('')
  + `<button class="sm-i sm-set" type="button" title="ตั้งค่าลิงก์"${LINK.hht && LINK.box ? ' style="display:none"' : ''}>${svg(I.link)}<span>ตั้งค่าลิงก์</span></button>`;
const fab = document.createElement('button'); fab.className = 'sm-fab'; fab.type = 'button'; fab.setAttribute('aria-label', 'เปิดเมนู'); fab.innerHTML = svg('M4 7h16M4 12h16M4 17h16');
const back = document.createElement('button'); back.className = 'sm-bk'; back.type = 'button'; back.setAttribute('aria-label', 'ปิดเมนู');
document.body.prepend(nav, fab, back);

const mark = k => nav.querySelectorAll('.sm-i').forEach(b => { const on = (b.dataset.go || (b.dataset.app === SELF ? b.dataset.k : '')) === k && !!k; on ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current') });
window.smMark = mark;
const tg = nav.querySelector('.sm-tg');
const label = () => { const t = phone.matches ? 'ปิดเมนู' : root.classList.contains('sm-min') ? 'กางเมนู' : 'พับเมนู'; tg.title = t; tg.setAttribute('aria-label', t); tg.setAttribute('aria-expanded', String(phone.matches || !root.classList.contains('sm-min'))) };
label(); phone.addEventListener('change', label);
tg.addEventListener('click', () => {
  if (phone.matches) { root.classList.remove('sm-show'); fab.focus(); return }
  LS.set('sm_min', root.classList.toggle('sm-min') ? '1' : '0'); label();
  dispatchEvent(new Event('resize')); // ให้กราฟ / ไทม์ไลน์วาดใหม่ตามความกว้างที่เปลี่ยน
});
fab.addEventListener('click', () => { root.classList.add('sm-show'); tg.focus() });
back.addEventListener('click', () => root.classList.remove('sm-show'));
nav.addEventListener('click', e => {
  const b = e.target.closest('.sm-i'); if (!b) return;
  if (b.dataset.go) { root.classList.remove('sm-show'); window.smGo(b.dataset.go); return }
  if (b.dataset.app && !base(b.dataset.app)) { e.preventDefault(); noLink(b.dataset.app, b.dataset.k) }
});
mark(location.pathname.split('/').pop() || '');

const dlg = document.createElement('dialog'); dlg.className = 'sm-dlg';
dlg.innerHTML = `<form method="dialog" novalidate><h3>ตั้งค่าลิงก์</h3><p>วางลิงก์เว็บแอปที่ลงท้ายด้วย /exec ใส่ครั้งเดียว เครื่องนี้จะจำไว้</p>${Object.entries(APPS).map(([k, a]) => `<label>${a.name}<input name="${k}" type="url" autocomplete="off" placeholder="https://script.google.com/macros/s/.../exec"></label>`).join('')}<div class="e" role="alert"></div><div class="b"><button type="button" class="x">ยกเลิก</button><button type="submit" class="p">บันทึก</button></div></form>`;
document.body.append(dlg);
let want = null; // เมนูที่กดก่อนมีลิงก์: บันทึกแล้วไปต่อให้เลย
function noLink(app, k) { want = app ? { app, k } : null; for (const n in APPS) dlg.querySelector(`[name=${n}]`).value = LS.get('sm_url_' + n) || ''; dlg.querySelector('.e').textContent = ''; dlg.showModal(); dlg.querySelector(`[name=${app || 'hht'}]`).focus() }
nav.querySelector('.sm-set').addEventListener('click', () => noLink());
dlg.querySelector('.x').addEventListener('click', () => dlg.close());
dlg.querySelector('form').addEventListener('submit', e => {
  const v = {}; for (const n in APPS) v[n] = dlg.querySelector(`[name=${n}]`).value.trim().split('?')[0];
  const bad = Object.keys(v).find(n => v[n] && !isExec(v[n]));
  if (bad || (want && !v[want.app])) { e.preventDefault(); dlg.querySelector('.e').textContent = `ลิงก์ของ${APPS[bad || want.app].name} ต้องขึ้นต้นด้วย https://script.google.com และลงท้ายด้วย /exec`; return }
  for (const n in v) LS.set('sm_url_' + n, v[n]);
  nav.querySelectorAll('a.sm-i').forEach(a => { a.href = urlOf(a.dataset.app, a.dataset.k) || '#' });
  if (want) location.href = urlOf(want.app, want.k);
});
})();
