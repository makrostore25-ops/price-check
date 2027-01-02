/* เมนูด้านซ้ายที่ใช้ร่วมกันของหน้า manager.html และ history.html — พับ/กางได้ และจำค่าไว้ในเครื่อง */
(() => {
const SELF = 'price';   // หน้านี้อยู่ในระบบไหน: price | hht | box
const LS = { get: k => { try { return localStorage.getItem(k) } catch (e) { return null } }, set: (k, v) => { try { localStorage.setItem(k, v) } catch (e) {} } };
const I = {
  bill: 'M4 21v-5M10 21v-8M16 21v-6M21 21V11M4 10l5-5 4 3 7-6M15.5 2H20v4.5',
  gap: 'M4 3v18M20 3v18M4 9h16M4 17h16M7.5 9V5.5h3V9M14 17v-3.5h3V17',
  day: 'M6 3h9l4 4v14H6zM15 3v4h4M9.5 17v-3M12.5 17v-6M15.5 17v-4',
  tag: 'M3 12V4a1 1 0 0 1 1-1h8l9 9-9 9zM7.5 7.5h.01', line: 'M3 3v18h18M7 15l4-5 3 3 5-6',
  hht: 'M8.5 2.5h7A2.5 2.5 0 0 1 18 5v14a2.5 2.5 0 0 1-2.500 2.500h-7A2.500 2.500 0 0 1 6 19V5a2.500 2.500 0 0 1 2.500-2.500zM9 6h6v6H9zM10 16h4',
  cal: 'M4 5h16v15H4zM4 10h16M8 3v4M16 3v4M8 14h8', time: 'M3 6h7M14 6h7M3 12h11M18 12h3M3 18h5M12 18h9',
  add: 'M4 4h16v5H4zM5 9v11h14V9M12 12v5M9.500 14.500h5', doc: 'M6 3h9l4 4v14H6zM9 11h7M9 15h7', ship: 'M2 6h12v10H2zM14 10h4l4 3v3h-8M6 19h.01M18 19h.01',
  find: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM16 16l5 5', dash: 'M4 20V10M10 20V4M16 20v-7M22 20H2',
  chat: 'M4 5h16v11H9l-5 4zM8 9h8M8 12h5', shield: 'M12 3l7 3v5c0 4.500-3 8.200-7 10-4-1.800-7-5.500-7-10V6zM9 12l2 2 4-4',
  board: 'M4 4h7v7H4zM13 4h7v4h-7zM13 11h7v9h-7zM4 14h7v6H4z',
  pin: 'M12 21s-7-6.200-7-11a7 7 0 0 1 14 0c0 4.800-7 11-7 11zM12 7.500a2.500 2.500 0 1 0 0 5 2.500 2.500 0 0 0 0-5z',
  link: 'M10 14a4 4 0 0 0 6 .4l3-3a4 4 0 0 0-5.700-5.700l-1.500 1.500M14 10a4 4 0 0 0-6-.4l-3 3a4 4 0 0 0 5.700 5.700l1.500-1.500'
};
// k = ส่วนที่ต่อท้ายลิงก์ของแต่ละระบบ
const MENU = [
  { app: 'price', h: 'รายงานประจำวัน', c: '#004C97', bg: '#E3EEFA', items: [['report.html', 'board', 'Store Overview'], ['daily.html', 'day', 'Daily Report'], ['sale.html', 'bill', 'Check Sale'], ['gap.html', 'gap', 'Gap Check']] },
  { app: 'price', h: 'สินค้าและป้ายราคา', c: '#004C97', bg: '#E3EEFA', items: [['item.html', 'find', 'Item Lookup'], ['map.html', 'pin', 'Stock Location'], ['manager.html', 'tag', 'ติดตามการเปลี่ยนป้าย'], ['history.html', 'line', 'ประวัติการปรับราคา'], ['admin.html', 'shield', 'ผู้ดูแลระบบ']] },
  { app: 'price', h: 'กะการทำงาน', c: '#004C97', bg: '#E3EEFA', items: [['shift.html#month', 'cal', 'ตารางกะ'], ['shift.html', 'chat', 'สรุปกะรายวัน']] },
  { app: 'hht', fold: 'hht', h: 'เครื่อง HHT', c: '#0B6B5F', bg: '#DDEFEB', items: [['dashboard', 'hht', 'สถานะเครื่อง'], ['history', 'cal', 'ประวัติการใช้งาน'], ['timeline', 'time', 'ไทม์ไลน์']] },
  { app: 'box', fold: 'add', h: 'กล่องเอกสาร', c: '#00549E', bg: '#DCEBFA', items: [['add', 'add', 'ลงทะเบียนกล่อง'], ['reg', 'doc', 'พิมพ์ใบคุม'], ['ship', 'ship', 'จัดส่ง Iron'], ['search', 'find', 'ค้นหาและแก้ไข'], ['dash', 'dash', 'ภาพรวมกล่องเอกสาร']] }
];
// กลุ่มที่มี fold = พับได้ กางให้เองเมื่ออยู่ในหน้าของกลุ่มนั้น
const foldCss = document.createElement('style');
foldCss.textContent = `.sm .sm-g{display:flex;align-items:center;gap:12px;flex:none;width:100%;min-height:46px;margin-top:5px;padding:0 11px;border:0;border-top:1px solid rgba(255,255,255,.2);border-radius:0;background:transparent;color:#fff;font-size:15px;font-weight:400!important;text-align:left;white-space:nowrap;box-sizing:border-box;cursor:pointer}
.sm .sm-g+.sm-w+.sm-g{margin-top:0}.sm .sm-g:hover{background:rgba(255,255,255,.14)}
.sm .sm-g small{margin-left:auto;font-size:13px;opacity:.88}.sm .sm-g svg.v{width:18px;height:18px}.sm .sm-g[aria-expanded=true] svg.v{transform:rotate(180deg)}
.sm .sm-w{display:flex;flex-direction:column;gap:3px;flex:none;padding:0 0 6px 12px}.sm .sm-w[hidden]{display:none}
@media(min-width:761px){html.sm-min .sm .sm-g :is(span,small,.v){display:none}html.sm-min .sm .sm-w{padding-left:0}}
@media(min-width:761px) and (min-height:781px) and (max-height:960px){.sm:has(.sm-w:not([hidden])) .sm-i{min-height:33px!important}.sm:has(.sm-w:not([hidden])) .sm-g{min-height:40px}}@media(min-width:761px) and (max-height:780px){.sm .sm-g{min-height:38px}}`;
document.head.append(foldCss);
const isExec = u => /^https:\/\/script\.google\.com\/.+\/exec$/.test(u);
// ลิงก์ของระบบอื่น — ถ้าลิงก์เปลี่ยน แก้ที่ 2 บรรทัดนี้ที่เดียว ทุกเครื่องเปลี่ยนตาม
const LINK = {
  hht: 'https://script.google.com/macros/s/AKfycbxSKL66cQ17ZRX6esJDUUzndhIlknXgEA-PLDx1tW7mSJwdyYDvLEjvHEERNawRcAo-Qw/exec',
  box: 'https://script.google.com/macros/s/AKfycbyqAtg3DV6g7VPct3nredjLSC3N5HOGxfHwuZ57myFY7xhfU9-RYZDEIJD-ewIK1nl2/exec'
};
const APPS = { hht: { name: 'ระบบเบิก-คืน HHT' }, box: { name: 'ระบบกล่องเอกสาร' } };
const base = app => app === 'price' ? './' : app + '.html';   // หน้า HHT และกล่องเอกสารอยู่ใน GitHub ด้วยกันแล้ว (ลิงก์ด้านบนเก็บไว้ใช้เป็นหน้าสำรอง)
const TARGET = '_self';
const urlOf = (app, k) => { const b = base(app); return !b ? '' : app === 'price' ? b + k : b + (app === 'hht' ? '?view=' : '?tab=') + k };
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

/* ===== หน้าตา 60/30/10 ใช้กับทุกหน้าที่มีเมนูนี้ (งานพิมพ์ไม่เปลี่ยน) ===== */
const page = (location.pathname.split('/').pop() || '').replace('.html', '');
const font = document.createElement('link'); font.rel = 'stylesheet'; font.href = 'https://fonts.googleapis.com/css2?family=Anuphan:wght@400;500;600;700&display=swap'; document.head.append(font);
const LOOK = `#printArea,#report,.lppage,#miniLabel{font-family:'IBM Plex Sans Thai','Noto Sans Thai','Leelawadee UI',Tahoma,sans-serif!important}
:root{--paper:transparent!important;--bg:transparent!important;--surface:rgba(255,255,255,.86)!important;--ink:#13213a!important;--text:#13213a!important;--muted:#516079!important;--faint:#5d6b82!important;--line:#d9e3ef!important;--hover:#eaf1f9!important;--gray-bg:#eaf1f9!important;--cp:#0b4f9e!important;--cpd:#0b4f9e!important;--cpx:#08306b!important;--blue:#0b4f9e!important;--blue-d:#0b4f9e!important;--brand:#ffc02e!important;--mk:#c8102e!important;--warn:#8a5000!important;--warn-bg:#fdf0de!important;--shadow:0 10px 26px -18px rgba(8,48,107,.38)!important;--font:'Anuphan','IBM Plex Sans Thai','Leelawadee UI',Tahoma,sans-serif!important}
html{background:#0c4f9e!important}
body{background:transparent!important;color:#13213a!important;font-family:var(--font)!important}
body::before{content:"";position:fixed;inset:0;z-index:-1;background:linear-gradient(225deg,#2f86dc 0%,#0c4f9e 32%,#08306b 100%)}
button,input,select,textarea{font-family:var(--font)!important}
/* เมนูซ้าย */
.sm{background:transparent!important;border-right:0!important;color:#fff!important;padding:14px 12px!important;scrollbar-width:none}.sm::-webkit-scrollbar{display:none}
.sm-top small{color:rgba(255,255,255,.88)!important;font-size:13.5px!important}
.sm h2{color:rgba(255,255,255,.88)!important;border-top:1px solid rgba(255,255,255,.2)!important;font-size:13.5px!important;font-weight:500!important;margin-top:5px!important}.sm h2.f{border-top:0!important;margin-top:0!important}
.sm .sm-i{color:#fff!important;border-radius:13px!important}.sm .sm-i svg{color:inherit!important}
.sm .sm-i:hover,.sm .sm-tg:hover{background:rgba(255,255,255,.14)!important}
.sm .sm-i[aria-current]{background:#fff!important;color:#0b4f9e!important;font-weight:600!important;box-shadow:0 6px 18px -8px rgba(4,24,56,.6)}
.sm .sm-tag{color:inherit!important;opacity:.88;font-size:13px!important}.sm .badge{background:#ffc02e!important;color:#08306b!important}
.sm :focus-visible,.mast :focus-visible{outline:3px solid #ffc02e!important;outline-offset:2px}
.modal{z-index:60!important}
@media(min-width:761px){html.sm-min .sm h2{font-size:0!important}}
@media(max-width:760px){
  .sm{background:linear-gradient(200deg,#0c4f9e,#08306b)!important}
  .sm-fab{position:sticky!important;left:auto!important;bottom:auto!important;top:10px!important;width:max-content!important;height:44px!important;margin:12px 0 0 14px!important;padding:0 16px!important;border-radius:13px!important;background:#fff!important;color:#0b4f9e!important;box-shadow:0 6px 18px -6px rgba(4,24,56,.55)!important;display:flex!important;align-items:center;gap:8px;font:600 16px var(--font)!important}
  .sm-fab::after{content:"เมนู"}
}
@media(min-width:761px) and (max-height:960px){.sm .sm-i{min-height:38px!important}.sm h2{margin-top:2px!important;padding-top:8px!important;padding-bottom:2px!important}}@media(min-width:761px) and (max-height:780px){.sm{padding-top:6px!important;padding-bottom:6px!important}.sm .sm-i{min-height:32px!important}.sm h2{padding-top:5px!important;padding-bottom:0!important;margin-bottom:0!important}}@media(min-width:761px) and (max-height:700px){.sm .sm-i{min-height:25px!important}.sm h2{padding-top:3px!important}}
/* หัวหน้าเพจ */
.mast{background:none!important;color:#fff!important;border:0!important;box-shadow:none!important;overflow:visible!important;position:relative!important;top:auto!important;margin:0!important}.mast::before,.mast::after{display:none!important}
.mast .in,.mast>.wrap{max-width:none!important;min-height:0!important;margin:0!important;padding:18px 34px 0 24px!important;box-sizing:border-box;display:flex!important;flex-wrap:wrap!important;gap:12px 20px!important;align-items:center!important;justify-content:space-between!important}
.brandrow{gap:14px!important;flex:1 1 300px!important;min-width:0}.brandrow>div:last-child{display:flex!important;flex-direction:column-reverse}
.mast .logo{visibility:visible!important;display:grid;width:48px!important;height:48px!important;border-radius:14px!important;background:#ffc02e!important;color:#08306b!important;box-shadow:none!important}.mast .logo svg{width:27px!important;height:27px!important}
.mast h1{color:#fff!important;font-size:25px!important;font-weight:700!important;line-height:1.3!important;margin:0!important;letter-spacing:0!important;white-space:normal!important}
.mast .msub,.mast .store,.mast #sub,.mast .upd,.mast .tools .hint{color:#fff!important;font-size:14px!important;font-weight:400!important;white-space:normal!important;line-height:1.5!important}
.mast .clock{color:#fff!important;font-size:27px!important}
.mast .tools{flex:none;gap:10px!important}
.mast .tools :is(.hb,.btn,select,input[type=date]){background:rgba(8,48,107,.55)!important;color:#fff!important;border:1px solid rgba(255,255,255,.42)!important;border-radius:12px!important;height:44px!important;min-height:44px!important;padding:0 14px!important;font:600 15px var(--font)!important;color-scheme:dark}
.mast .tools :is(.hb,.btn,select):hover{background:rgba(8,48,107,.85)!important}.mast .tools select option{color:#13213a!important;background:#fff}
.mast .tools :is(#exportPdf,#hs-print,.btn.primary,.hb.prim){background:#ffc02e!important;border-color:#ffc02e!important;color:#08306b!important}.mast .tools :is(#exportPdf,#hs-print,.btn.primary,.hb.prim):hover{background:#ffd05f!important}
.mast .live{background:rgba(8,48,107,.55)!important;border:1px solid rgba(255,255,255,.32)!important;color:#fff!important}
/* แถบข้อสรุป และกล่องเรื่องที่ต้องทำ */
.u-gz{display:flex;flex-direction:column;gap:9px;margin:14px 34px 0 24px;padding:14px 20px;border-radius:18px;background:rgba(8,48,107,.55);border:1px solid rgba(255,255,255,.24);color:#fff;font-family:var(--font)}
.u-gz[hidden],.u-gt[hidden],.u-kp[hidden]{display:none!important}
.u-gz .gr{display:flex;flex-wrap:wrap;align-items:baseline;justify-content:space-between;gap:2px 20px}
.u-gz h2{margin:0;font-size:21px;font-weight:600;line-height:1.45;color:#fff}.u-gz h2 b{color:#ffc02e;font-weight:700}.u-gz p{margin:0;font-size:15px;color:#fff}
.u-gz .bar{height:12px;border-radius:8px;background:rgba(255,255,255,.22);overflow:hidden}.u-gz .bar i{display:block;height:100%;border-radius:8px;background:#ffc02e;transition:width .8s}
.u-gt{background:#ffdf8f;border:1px solid #ffc02e;border-radius:18px;padding:14px 18px 16px;color:#13213a;font-family:var(--font);box-shadow:0 10px 26px -18px rgba(8,48,107,.38)}
.u-gt h2{margin:0 0 10px;font-size:18px;font-weight:600;line-height:1.4;color:#13213a}.u-gt h2 b{background:#08306b;color:#ffc02e;border-radius:9px;padding:1px 9px}
.u-gt .gg{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px}
.u-gt .gi{display:block;width:100%;text-align:left;background:#fff;border:1px solid #fff;border-radius:14px;padding:10px 14px;font:inherit;color:inherit;line-height:1.5;box-sizing:border-box}button.gi{cursor:pointer}button.gi:hover{border-color:#8a5000!important}
.u-gt .gi b{display:block;font-size:15.5px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.u-gt .gi span{display:block;font-size:14px;color:#516079;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.u-gt .gi em{font-style:normal;font-weight:700;color:#8a5000}.u-gt .gi em.r{color:#c8102e}.u-gt .gi em.d{color:#0b62bd}
.u-gt .mo{margin:10px 0 0;font-size:14px}
@media(max-width:1180px){.u-gt .gg{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media(max-width:760px){
  .mast .in,.mast>.wrap{padding:12px 14px 0!important}.mast h1{font-size:22px!important}.brandrow{flex-basis:100%!important}.mast .tools{width:100%;flex-wrap:wrap!important}
  .u-gz{margin:12px 14px 0;padding:12px 16px}.u-gz h2{font-size:19px}.u-gt .gg{grid-template-columns:minmax(0,1fr)}
}
/* ขยับครั้งเดียวตอนเปิดหน้า ไม่เล่นซ้ำตอนรีเฟรชข้อมูล */
@keyframes u-rise{from{opacity:0;transform:translateY(18px)}}@keyframes u-grow{from{transform:scaleX(0)}}
@media(prefers-reduced-motion:no-preference){
  html.u-in :is(.u-gz,.u-gt,.u-kp>*,.stat,.grid>.card,.kpi,.figs>.fig,.dcard,.big,.hs-bar,.gantt,.side,.panel,.a-all,.a-dv){animation:u-rise .5s cubic-bezier(.2,.7,.2,1) backwards}
  html.u-in :is(.u-gt,.grid>.card,.dcard,.a-dv){animation-delay:.12s}
  html.u-in :is(.u-gz .bar i,.card .bar i,.track u,.a-dv i){transform-origin:left;animation:u-grow .8s .2s cubic-bezier(.2,.7,.2,1) backwards}
}
@media(prefers-reduced-motion:reduce){*,*::before,*::after{animation:none!important;transition:none!important}}
`, PRICE = `:root{--up:#c8102e!important;--up-bg:#fdecee!important;--dn:#0b62bd!important;--dn-bg:#e7f0fa!important;--ok:#0b4f9e!important;--ok-bg:#e7f0fa!important}
.nav{position:sticky;top:0;z-index:5;margin:14px 14px 0 4px;border:0!important;border-radius:26px 26px 0 0;background:#f3f7fc!important;-webkit-backdrop-filter:none!important;backdrop-filter:none!important}
.nav .wrap{max-width:none!important;padding:14px 20px 8px!important;gap:8px!important}
.nav a{background:#fff;border:1px solid #d9e3ef;border-radius:12px!important;color:#516079!important;font-size:14.5px!important;padding:8px 14px!important}.nav a:hover{border-color:#0b4f9e;color:#0b4f9e!important}.nav a b{background:#e7f0fa!important;color:#0b4f9e!important;font-size:13px!important}
.nav+.wrap{max-width:none!important;margin:0 14px 0 4px!important;padding:0 20px!important;background:#f3f7fc}.nav+.wrap .banner{margin:4px 0 10px}
.mast+.wrap,.u-gz+.wrap{max-width:none!important;margin:0!important;padding:0 34px 0 24px!important}
main{max-width:none!important;box-sizing:border-box;background:#f3f7fc;margin:14px 14px 14px 4px!important;border-radius:26px}
main.wrap{padding:18px 20px 30px!important}.nav~main.wrap{margin-top:0!important;border-radius:0 0 26px 26px;padding-top:10px!important}
.big{background:rgba(255,255,255,.86)!important;color:#13213a!important;border:1px solid #d9e3ef;border-radius:18px!important;box-shadow:0 10px 26px -18px rgba(8,48,107,.38)!important;padding:18px 22px!important}.big::after{display:none}
.ring .bg{stroke:#dbe6f2!important}.ring .fg{stroke:#0b4f9e!important}.ring .c b{font-size:38px!important}.ring{width:146px!important;height:146px!important}.ring .c small,.bigr .lbl,.bigr .cnt small,.legend{color:#516079!important}.bigr .cnt{font-size:28px!important}.bigr .lbl{font-size:16px!important}
.split{background:#dbe6f2!important}.legend{font-size:14px!important}.legend em{outline:1px solid #b9c9dc}.split i:nth-child(1),.legend span:nth-child(1) em{background:#c8102e!important}.split i:nth-child(2),.legend span:nth-child(2) em{background:#0b62bd!important}
.figs>.fig,.dcard,.a-who,.a-dv,.a-lock,main .card{background:rgba(255,255,255,.86)!important;border:1px solid #d9e3ef;border-radius:18px!important;box-shadow:0 10px 26px -18px rgba(8,48,107,.38)!important}.figs>.fig::before{display:none}
.dcard[aria-pressed=true]{border-color:#0b4f9e!important;box-shadow:0 0 0 1px #0b4f9e!important}
.fig .v,.dcard .p{font-size:28px!important}.fig .k{font-size:14px!important;color:#516079!important}.fig .d,.dcard .r,.dcard .of,.sechead p,.a-note,.a-dv .r{font-size:13.5px!important;color:#516079!important}.dcard .s{font-size:13px!important}
.fig.ok,.fig.ppl{--c:#13213a!important}.fig .k span{background:#e7f0fa!important}.fig.up .k span{color:#c8102e!important}
.dcard.mid,.dcard.ok,.dcard.go{--c:#0b4f9e!important}.dcard .s.ok,.dcard .s.go{background:#e7f0fa!important;color:#0b4f9e!important}.dcard .track{background:#dbe6f2!important}.dcard .track u{background:var(--c)!important}
main .sec{margin-top:26px!important}.sechead .no{background:#ffc02e!important;color:#08306b!important;box-shadow:none!important;width:36px!important;height:36px!important;font-size:17px!important}.sechead h2{font-size:18px!important}
main th{background:#0b4f9e!important;color:#fff!important;font-size:13.5px!important;border-bottom:0!important}main .card.tw{padding:0!important;overflow:clip}
.ctrl .srch,main .seg{border:1px solid #b9c9dc}main .seg button[aria-pressed=true]{background:#0b4f9e!important;color:#fff!important}
main>.u-gt{margin-top:16px}
/* ผู้ดูแลระบบ */
.a-who{margin:0 0 4px!important}.a-all{background:rgba(255,255,255,.86)!important;border:1px solid #d9e3ef!important;border-radius:18px!important;color:#13213a!important;box-shadow:0 10px 26px -18px rgba(8,48,107,.38)!important}.a-all .v{color:#13213a!important}
.a-all .a-btn{background:#0b4f9e!important;border-color:#0b4f9e!important;color:#fff!important}.a-btn{border-radius:12px!important}
@media(max-width:760px){.nav,.nav+.wrap{margin-left:0!important;margin-right:0!important}.nav .wrap,.nav+.wrap{padding-left:14px!important;padding-right:14px!important}.nav{position:static!important}.figs{grid-template-columns:repeat(2,minmax(0,1fr))!important}.mast .tools{gap:8px!important}.mast .tools .live{flex:1 1 90px!important;min-width:0}.mast .tools :is(.btn,.hb){padding:0 11px!important}.mast .tools select{padding:0 8px!important;min-width:0}.mast+.wrap,.u-gz+.wrap{padding:0 14px!important}main{margin:14px 0 0!important;border-radius:26px 26px 0 0}main.wrap{padding:18px 14px 30px!important}.nav~main.wrap{border-radius:0}}
@media(min-width:761px){.mast~main{min-height:calc(100dvh - 120px)}}
`, HIST = `main{padding:18px 20px 26px!important}
.panel{background:#fff!important;border:1px solid #d9e3ef!important;border-radius:18px!important;box-shadow:0 10px 26px -18px rgba(8,48,107,.38)!important}
.u-kp{grid-column:1/-1;display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:12px;font-family:var(--font)}
.u-kp>*{display:block;text-align:left;background:rgba(255,255,255,.86);border:1px solid #d9e3ef;border-radius:18px;box-shadow:0 10px 26px -18px rgba(8,48,107,.38);padding:10px 16px 12px;color:#13213a;font:inherit;line-height:1.35}
.u-kp button{cursor:pointer}.u-kp button:hover{border-color:#0b4f9e}.u-kp button[aria-pressed=true]{border-color:#0b4f9e;box-shadow:inset 0 0 0 1px #0b4f9e,inset 0 -4px 0 #ffc02e}
.u-kp span{display:block;font-size:14px;color:#516079}.u-kp b{display:block;font-size:28px;font-weight:700}.u-kp .u{color:#c8102e}.u-kp .d{color:#0b62bd}.u-kp .w{color:#8a5000}
main>.u-gt{grid-column:1/-1}
.tools2 input,.tools2 select{border-color:#8fa3bb!important;border-radius:12px!important}.tbtn{border-color:#8fa3bb!important;border-radius:12px!important;height:38px!important}
#tb tr.on td:first-child{box-shadow:inset 4px 0 0 #ffc02e!important}
.k{border-radius:14px}.k.big{background:linear-gradient(135deg,#08306b,#0b4f9e)!important;color:#fff!important;border:0!important;padding:10px 14px!important;box-shadow:none!important}.k.big::before{background:#ffc02e!important}.k.big b{color:#ffc02e!important}.k.big span,.k.big small{color:#fff!important}.k b{font-size:24px}
.chart{background:#fff!important}.ht thead tr{background:#0b4f9e!important}.ht{border-color:#d9e3ef!important}
.u-mv{text-align:left;color:#13213a}.u-mv h3{margin:0 0 8px;font-size:18px;font-weight:600}.u-mv h3+p{margin:-6px 0 8px;font-size:14px;color:#516079}
.u-mv button{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:0 12px;align-items:center;width:100%;text-align:left;border:0;border-top:1px solid #e6edf5;background:none;padding:9px 6px;cursor:pointer;font:inherit}.u-mv button:hover{background:#eaf1f9}
.u-mv button b{display:block;font-size:15px;font-weight:600;color:#13213a;margin:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.u-mv button small{font-size:13.5px;color:#516079}.u-mv button em{font-style:normal;font-weight:700;font-size:16px;color:#c8102e}.u-mv button em.d{color:#0b62bd}
#detail .empty:has(+.u-mv){padding:0 0 16px;text-align:left}#detail .empty:has(+.u-mv) b{font-size:18px}
@media(max-width:1180px){.u-kp{grid-template-columns:repeat(3,minmax(0,1fr))}}
@media(max-width:760px){main{padding:18px 14px 28px!important}.u-kp{grid-template-columns:repeat(2,minmax(0,1fr));margin-bottom:14px}.u-kp>:first-child{grid-column:1/-1}main>.u-gt{margin-bottom:14px}}
main>.u-gt{margin-top:0!important}
#pc [fill="#0f8b99"],#pc [fill="#0b6f7a"]{fill:#0b62bd}#pc [stroke="#0f8b99"]{stroke:#0b62bd}#pc [fill="#d7263d"],#pc [fill="#b81f35"]{fill:#c8102e}#pc [stroke="#d7263d"]{stroke:#c8102e}
`, REPORT = `:root{--paper:#f3f7fc!important;--surface:#fff!important;--up:#1f7a43!important;--up-bg:#e5f3ea!important;--down:#c8102e!important;--down-bg:#fdecee!important;--ly:#b9c9dc!important;--dn-bg:#e7f0fa!important}
.mast .logo{display:none!important}.mast .ttl{border:0!important;padding:0 0 0 62px!important;position:relative;flex:1 1 300px;min-width:0}.mast .ttl::before{background-color:#ffc02e!important;margin:0!important;top:0!important;left:0}
.mast .period{color:#fff!important;font-size:14px!important}.mast h1 small{color:#fff!important}
.mast .rpin{color:#fff}.mast .rpin button{min-height:44px}
.nav{margin:14px 14px 0 4px!important;border:0!important;border-radius:26px 26px 0 0;background:#f3f7fc!important;-webkit-backdrop-filter:none!important;backdrop-filter:none!important}.nav .wrap{max-width:none!important;padding:14px 20px 8px!important}
.toc{gap:6px!important}.toc a{background:#fff;border:1px solid #d9e3ef;border-radius:12px!important;color:#516079!important;font-size:14px!important;font-weight:600!important;padding:6px 9px!important;gap:6px!important}.toc a b{background:#e7f0fa!important;color:#0b4f9e!important;font-size:13px!important}.toc a:hover{border-color:#0b4f9e}.toc a.on{background:#0b4f9e!important;border-color:#0b4f9e;color:#fff!important}.toc a.on b{background:#ffc02e!important;color:#08306b!important}
main.wrap{max-width:none!important;margin:0 14px 14px 4px!important;padding:6px 20px 40px!important;background:#f3f7fc;border-radius:0 0 26px 26px;box-sizing:border-box}
.sec{padding-top:18px!important;border-bottom-color:#d9e3ef!important}
.sechead{margin-bottom:18px!important;padding:14px 170px 14px 20px!important;border-radius:18px!important;background:linear-gradient(100deg,#08306b,#0b4f9e)!important;box-shadow:none!important}.secno{width:48px!important;height:48px!important;font-size:27px!important;border-radius:13px!important;background:#ffc02e!important;color:#08306b!important}.sechead h2{font-size:21px!important;letter-spacing:0!important}.sechead p{color:#fff!important}
body:has(.u-gz:not([hidden])) #lede{display:none}
#figs{border:0!important;gap:12px}#figs .fig{background:#fff;border:1px solid #d9e3ef!important;border-radius:18px;padding:12px 14px!important;box-shadow:0 10px 26px -18px rgba(8,48,107,.38)}
.todo:not(:empty){background:#ffdf8f;border:1px solid #ffc02e;border-radius:18px;padding:14px 18px 16px}.todoh{color:#13213a!important}.todog a{border-color:#fff!important;background:#fff!important;border-radius:14px!important}.todog a:hover{border-color:#8a5000!important}
.dcards .dcard,.box,main .tw{border-radius:18px}.dcards .dcard{border-color:#d9e3ef;box-shadow:0 10px 26px -18px rgba(8,48,107,.38)}
.sub{background:#e7f0fa!important;border-left-color:#ffc02e!important;border-radius:12px!important}
#gate{background:linear-gradient(225deg,#2f86dc 0%,#0c4f9e 32%,#08306b 100%)!important}.gbox{border-radius:22px!important;background:#fff!important}.gtop{background:#fff!important;color:#13213a!important;box-shadow:inset 0 5px 0 #ffc02e!important;padding-top:26px!important}.gin input{background:#fff!important}
@media(max-width:760px){.nav{margin:14px 0 0!important}.nav .wrap{padding:12px 14px 8px 118px!important}main.wrap{margin:0!important;padding:6px 14px 40px!important;border-radius:0}.mast .ttl{padding-left:58px!important}}
@media(min-width:761px){.toc{flex-wrap:wrap}}@media(max-width:640px){.sechead{padding-right:92px!important}}
/* ===== ปรับตาม UI/UX Pro Max: อ่านง่าย กดง่าย ลดของซ้ำ ===== */
.nav .wrap{display:flex!important;flex-wrap:wrap!important;gap:8px 14px!important;align-items:center}
.toc{flex:1 1 100%;min-width:0;width:100%;flex-wrap:nowrap!important;gap:5px!important;overflow-x:auto;scrollbar-width:none}.toc::-webkit-scrollbar{display:none}
.toc a{padding:7px 10px!important;min-height:36px;box-sizing:border-box;display:inline-flex!important;align-items:center;flex:none;white-space:nowrap}.toc a b{min-width:0!important;width:auto!important;height:auto!important;padding:0!important;background:none!important;font-size:13.5px!important;margin:0!important}.toc a.on b{background:none!important;color:#ffc02e!important}
.divsw{gap:6px!important}.divsw>span{font-size:14px!important;color:#516079!important}.divsw button{min-height:36px!important;font-size:14px!important;padding:0 14px!important}
/* หัวหมวด */
.sec{padding-top:6px!important;padding-bottom:26px!important;border-bottom:0!important}
.sechead{margin-top:14px!important;margin-bottom:14px!important;padding:12px 18px!important;gap:0 16px!important;align-items:center!important}#s1 .sechead{margin-top:46px!important;padding-right:170px!important}
.sechead h2{display:flex;flex-wrap:wrap;align-items:center;gap:6px 10px;font-size:20px!important}.sechead h2 .rico{margin:0!important}.sechead p:not(.ncl){margin-top:4px!important;font-size:14.5px!important}
.secno{width:42px!important;height:42px!important;font-size:23px!important;border-radius:12px!important}
.ndb{font-size:13px!important;min-height:30px!important;padding:0 11px!important;font-weight:500!important}
.sub{margin:22px 0 10px!important;padding:9px 14px!important;background:#e7f0fa!important}.sub h3{font-size:17px!important;display:inline-flex!important;flex-wrap:wrap;align-items:center;gap:4px 8px}.sub h3 .rico{margin:0!important}.dtag{font-size:13px!important;margin-left:0!important}.sub .note:not(.ncl){font-size:14px!important;line-height:1.6}
/* ข้อสรุปและตัวเลขหลัก */
#lede{font-size:18px!important;line-height:1.6!important;color:#13213a!important;font-weight:600!important;margin:0 0 14px!important;max-width:none!important}
#figs{grid-template-columns:repeat(6,minmax(0,1fr))!important;margin:0 0 16px!important}#figs .fig .k{font-size:14px!important;color:#516079!important}#figs .fig .v{font-size:27px!important;font-weight:700!important;line-height:1.35!important}#figs .fig .d{font-size:13.5px!important;color:#516079!important;display:flex;flex-wrap:wrap;gap:3px 7px;align-items:center}
main .chip{font-size:13px!important}
.todog{display:grid!important;grid-template-columns:repeat(auto-fit,minmax(200px,1fr))!important;gap:12px!important}.todog a{max-width:none!important;width:auto!important;padding:11px 15px!important}.todog a span{font-size:14.5px!important;color:#13213a!important;line-height:1.45!important}.todog a b{font-size:26px!important}.todog a small{font-size:13.5px!important;color:#516079!important}.todoh{font-size:18px!important}
.dcards .dcard :is(.scp,.scly,.scs){font-size:13.5px!important}.dcards .dcard .scn{font-size:17px!important}.dcards .dcard .scv{font-size:25px!important}.dcards .dcard .scg{font-size:14px!important;gap:6px 14px!important}.dcards .dcard .scg small{font-size:13.5px!important}
/* ตาราง: หัวน้ำเงินทึบเหมือนหน้าอื่น ตัวหนังสือใหญ่ขึ้น สีพื้นอ่อนลงให้ตัวเลขเด่น */
main .tw{border-color:#d9e3ef!important;box-shadow:0 10px 26px -18px rgba(8,48,107,.38)}
main .dt{font-size:13.5px!important}main .dt td{padding:8px 7px!important;border-bottom-color:#e6edf5!important;font-variant-numeric:tabular-nums}main .dt th{padding:9px 7px!important;font-size:13px!important}
main .dt :is(th,td):first-child{padding-left:14px!important}main .dt tr:is(.sub1,.subrow) td:first-child{padding-left:30px!important}main .dt tr.sub2 td:first-child{padding-left:46px!important}main .dt :is(th,td):last-child{padding-right:14px!important}
main .dt thead th{background:#0b4f9e!important;color:#fff!important;border-bottom:0!important;font-weight:600!important}main .dt thead th *{color:inherit!important}main .dt thead th.rk{color:#fff!important}
main .dt thead th:is(.stk,.sdh,.nbs,.itc,.t2oo,.sortc,.avgc,.smc){background:#08306b!important;box-shadow:none!important}
main .dt thead th.stkx{background:#08306b!important;color:#ffc02e!important;box-shadow:none!important}main .dt td:is(.stkx,.avgc){box-shadow:none!important;font-size:inherit!important}main .dt td.stkx{background:#e7f0fa!important;color:#08306b!important}main .dt td.avgc{background:transparent!important}main .dt thead th.stk{color:#ffc02e!important}
main .dt td.barc{min-width:90px!important}
main .dt :is(.dim,.rk,small){color:#5d6b82!important}main .dt td :is(small,.tag){font-size:12.5px!important}
main .dt tr.agerow td{background:color-mix(in srgb,var(--ac) 5%,#fff)}main .dt tr.oorow td{background:color-mix(in srgb,#c8102e 7%,#fff)}main .dt tr.p7row td{background:color-mix(in srgb,#ffc02e 16%,#fff)}main .dt :is(tr.agerow,tr.oorow,tr.p7row):hover td{background:#eaf1f9}
main .dt td.stk{background:#eaf1f9!important;color:#08306b;box-shadow:none!important}
main .dt td.itc{background:transparent}main .dt tfoot td,main .dt tr.tot td{background:#ffedbf!important}
main .dt tbody td.desc{min-width:160px;max-width:230px;white-space:normal!important;overflow:visible;line-height:1.4}
/* ตารางสินค้า 13 คอลัมน์ขึ้นไป */
main .tw.u-w .dt{font-size:13px!important}main .tw.u-w .dt td{padding:7px 5px!important}main .tw.u-w .dt th{padding:8px 5px!important;font-size:12.5px!important}
/* ปุ่ม */
main .seg button{min-height:34px!important;font-size:14px!important;padding:0 12px!important}main .seg .rpal{font-size:13px!important}main :is(.jump,.blktog,.btn2,.t2cg button,.chips button,.t2nsel button,.pgb,#riskPgSel){min-height:34px!important;font-size:13.5px!important}main .prbtn{min-height:36px!important;font-size:14px!important;padding:0 14px!important;background:#fff!important;border:1px solid #0b4f9e!important;color:#0b4f9e!important;border-radius:12px!important}main .prbtn:hover{background:#0b4f9e!important;color:#fff!important}
main :is(.fztog,.octog){min-width:26px;min-height:26px}main tr.clk:hover td{background:#eaf1f9!important}
main .sub :is(.seg,.prbtn,.ndb){margin-left:0!important;margin-right:0!important}main .sub{gap:8px!important}main .sub>div:first-child{margin-right:auto}main .sub .seg button{padding:0 9px!important}
@media(min-width:761px) and (max-width:1420px){main .tw.u-w .dt{font-size:12.5px!important}main .tw.u-w .dt td,main .tw.u-w .dt th{padding-left:3px!important;padding-right:3px!important}main .dt{font-size:13px!important}.toc a{padding:7px 8px!important}main .dt td.desc{min-width:130px!important}}
main .dt tr:is(.fzrow,.subrow) td{font-size:13px!important}main .dt td b{font-size:inherit!important}main .dt :is(.agebadge,.t2ag,.ogp){font-size:12.5px!important}main .bb :is(small,em),main .dcards .dcard :is(.scg *,.scm .scp,.scs b){font-size:13px!important}main .t2cs .t2b,main .t2rhd span,main .t2cg .t2cgl,main .t2kp small,main .t2pr small,main .t2pn small,main .t2pc small,main .t2pc .t2pd,main .t2tot small,main .t2cg small{font-size:12.5px!important}main .ndb span{font-size:11px!important}
@media(max-width:1180px){#figs{grid-template-columns:repeat(3,minmax(0,1fr))!important}}
@media(min-width:761px){main .tw.u-over{overflow-x:auto!important}}
@media(max-width:760px){
  .nav .wrap{padding:12px 14px 8px!important;transition:none}.nav.u-stuck .wrap{padding-left:122px!important}.nav.u-stuck .divsw{display:none!important}
  .divsw>span{display:none}
  #s1 .sechead{margin-top:34px!important;padding-right:96px!important}.sechead{margin-top:10px!important;padding:12px 14px!important}.sechead h2{font-size:18px!important}
  #lede{font-size:17px!important}#figs{grid-template-columns:repeat(2,minmax(0,1fr))!important}#figs .fig .v{font-size:24px!important}.todog{grid-template-columns:minmax(0,1fr)!important}
  main :is(.seg button,.jump,.blktog,.btn2,.t2cg button,.chips button,.t2nsel button,.pgb,#riskPgSel,.prbtn){min-height:40px!important}
  main .dt td:first-child.l,main .dt th:first-child.l{position:sticky;left:0;z-index:2}main .dt td:first-child.l{background:#fff;box-shadow:1px 0 0 #d9e3ef}
}
/* เก็บรายละเอียด */
:is(#_,main) .dt thead th,:is(#_,main) .dt thead th *{color:#fff!important}:is(#_,main) .dt thead th{background:#0b4f9e!important;box-shadow:none!important}:is(#_,main) .dt thead th:is(.stkx,.stk,.avgc,.sortc){background:#08306b!important}:is(#_,main) .dt thead th:is(.stkx,.stk){color:#ffc02e!important}:is(#_,main) .dt thead th .adot{color:transparent!important}
main .dt td.avgc{background:#f3f8fd!important}
.sechead p.ncl:not(.nopen),.sub .note.ncl:not(.nopen){display:none!important}.sechead p.nopen{margin:8px 0 2px!important;font-size:14.5px!important;line-height:1.6;color:#fff!important}.sub .note.nopen{margin:8px 0 2px!important;font-size:14px!important;line-height:1.6}
.sechead h2,.sub h3{display:block!important}:is(.sechead h2,.sub h3) .rico{display:inline-flex!important;vertical-align:-6px;margin:0 8px 0 0!important}.sechead h2 .ndb{margin-left:10px!important;vertical-align:2px}.sub h3 .dtag{margin-left:8px!important}.todoh .dtag{margin-left:8px!important}.nav{border-bottom:0!important}
:is(#_,main) .tw.u-w .dt :is(th,td):first-child{padding-left:12px!important}:is(#_,main) .tw.u-w .dt tr:is(.sub1,.subrow) td:first-child{padding-left:28px!important}
:is(#_,main) .tw.u-half .dt{font-size:12.5px!important}:is(#_,main) .tw.u-half .dt :is(th,td){padding-left:4px!important;padding-right:4px!important;font-size:12.5px!important}:is(#_,main) .tw.u-half .dt :is(th,td):first-child{padding-left:10px!important}:is(#_,main) .tw.u-half .dt :is(th,td):last-child{padding-right:10px!important}
@media(min-width:761px){main .dt .jump{min-height:28px!important}}
.sub h3{display:inline-block!important;margin:0 10px 0 0!important;vertical-align:middle}.sub .ndb{vertical-align:middle}:is(.sechead h2,.sub h3) .rico{align-items:center!important;justify-content:center!important}:is(.sechead h2,.sub h3) .rico svg{margin:0!important;position:static!important;display:block}
.nav,.nav .wrap,.nav .divsw{border-bottom:0!important;box-shadow:none!important}
:is(#_,main) .tw#shkDept .dt :is(th,td){padding-left:2px!important;padding-right:4px!important}:is(#_,main) .tw#shkDept .dt :is(th,td):first-child{padding-left:12px!important}
.nav~main.wrap{margin-top:-2px!important;position:relative;z-index:0}
.sechead{padding-right:176px!important}@media(max-width:760px){.sechead{padding-right:96px!important}}
`;
const ui = document.createElement('style'); ui.id = 'ui60';
ui.textContent = '@media screen{' + LOOK + (page === 'report' ? REPORT : PRICE + (page === 'history' ? HIST : '')) + '}';
document.head.append(ui);

const saved = LS.get('sm_min');
root.classList.toggle('sm-min', saved === null ? innerWidth < 1350 : saved === '1');

const nav = document.createElement('nav'); nav.className = 'sm'; nav.setAttribute('aria-label', 'เมนูหลัก');
const extra = { reg: '<span class="badge" id="regBadge"></span>', ship: '<span class="sm-tag">PIN</span><span class="badge" id="shipBadge" style="margin-left:0"></span>' };
nav.innerHTML = `<div class="sm-top"><button class="sm-tg" type="button">${svg('M4 7h16M4 12h16M4 17h16')}</button><div><b>ระบบงานสาขา 025</b><small>สุพรรณบุรี</small></div></div>`
  + MENU.map((g, n) => (g.fold ? `<button class="sm-g" type="button" title="${g.h}" aria-expanded="${g.app === SELF}">${svg(I[g.fold])}<span>${g.h}</span><small>${g.items.length}</small><svg class="v" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></button><div class="sm-w"${g.app === SELF ? '' : ' hidden'}>` : `<h2 class="${n ? '' : 'f'}" style="color:${g.c}">${g.h}</h2>`) + g.items.map(([k, i, t]) => {
    const inner = `${svg(I[i], g.c)}<span>${t}</span>${SELF === 'box' && g.app === 'box' ? extra[k] || '' : k === 'ship' || k === 'admin.html' ? '<span class="sm-tag">PIN</span>' : ''}`;
    if (g.app === SELF && SELF !== 'price') return `<button class="sm-i" type="button" title="${t}" data-go="${k}" style="--sm-on:${g.bg}">${inner}</button>`;
    return `<a class="sm-i" title="${t}" data-app="${g.app}" data-k="${k}" style="--sm-on:${g.bg}" target="${TARGET}" href="${at(urlOf(g.app, k) || '#')}">${inner}</a>`;
  }).join('') + (g.fold ? '</div>' : '')).join('')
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
  const g = e.target.closest('.sm-g'); if (g) { const o = g.getAttribute('aria-expanded') !== 'true'; g.setAttribute('aria-expanded', o); g.nextElementSibling.hidden = !o; if (o) g.nextElementSibling.lastElementChild.scrollIntoView({ block: 'nearest' }); return }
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

/* รันหลังหน้าเดิมโหลดครบ */
document.addEventListener('DOMContentLoaded', () => {
/* หน้าตา 60/30/10: แถบข้อสรุปและกล่อง "ต้องทำ" ด้านบน
   อ่านตัวเลขที่หน้าเดิมคำนวณแล้วมาแสดงเท่านั้น ไม่แก้ข้อมูลและไม่คำนวณสูตรใหม่ */
(() => {
const PAGE = (location.pathname.split('/').pop() || '').replace('.html', '');
const D = document, R = D.documentElement, $ = (s, r) => (r || D).querySelector(s), $$ = (s, r) => [...(r || D).querySelectorAll(s)];
const E = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const tx = (s, r) => { const e = typeof s === 'string' ? $(s, r) : s; return e ? e.textContent.trim() : '' };
const num = s => parseInt(String(s).replace(/[^\d]/g, ''), 10) || 0, nf = n => n.toLocaleString('en-US');
const make = (cls, tag) => { const e = D.createElement(tag || 'section'); e.className = cls; e.hidden = true; return e };
const put = (el, html) => { if (el._h !== html) { el._h = html; el.innerHTML = html } el.hidden = !html };
const sum = (el, h, p, bar) => put(el, h ? `<div class="gr"><h2>${h}</h2>${p ? `<p>${p}</p>` : ''}</div>${bar == null ? '' : `<div class="bar"><i style="width:${bar}%"></i></div>`}` : '');
const todo = (el, t, items, more) => put(el, items.length ? `<h2>${t}</h2><div class="gg">${items.join('')}</div>${more ? `<p class="mo">${more}</p>` : ''}` : '');
const watch = (els, fn) => { let t = 0; const run = () => { t = 0; try { fn() } catch (e) {} }, go = () => { if (!t) t = setTimeout(run, 60) }; const o = new MutationObserver(go); els.filter(Boolean).forEach(e => o.observe(e, { childList: true, characterData: true, subtree: true, attributes: true, attributeFilter: ['class', 'hidden', 'aria-current'] })); go() };
/* ขยับครั้งเดียวตอนข้อมูลมาครั้งแรก */
let seen = false;
function intro(sel) {
  if (seen) return; seen = true;
  if (matchMedia('(prefers-reduced-motion:reduce)').matches) return;
  R.classList.add('u-in'); setTimeout(() => R.classList.remove('u-in'), 1700);
  $$(sel || '').forEach(e => {
    const n = [...e.childNodes].find(c => c.nodeType === 3 && /^\s*[\d,]+\s*$/.test(c.data)); if (!n) return;
    const end = num(n.data), full = n.data, t0 = performance.now(); if (end < 2) return; let last = full;
    const f = t => { if (n.data !== last || !n.isConnected) return; const k = Math.min(1, (t - t0) / 700); last = n.data = k < 1 ? nf(Math.round(end * (1 - Math.pow(1 - k, 3)))) : full; if (k < 1) requestAnimationFrame(f) };
    requestAnimationFrame(f); setTimeout(() => { if (n.data === last) n.data = full }, 1200);
  });
}
const afterMast = () => { const g = make('u-gz'); $('.mast').after(g); return g };

if (PAGE === 'hht') {
  const gm = $('#u-gz-main'), gt = $('#u-gt-main'), gh = $('#u-gz-hist'), gl = $('#u-gz-tl');
  watch([$('#grid')], () => {
    const c = $$('#grid .card').map(e => ({ k: e.className, id: tx('.id', e), big: tx('.big', e), who: tx('.l1', e) })), has = k => c.filter(x => x.k.split(' ').includes(k)), ov = has('over'), fx = has('fix');
    if (!c.length) return;
    sum(gm, ov.length ? `มีเครื่อง<b>ใช้เกิน 10 ชม. ${ov.length} เครื่อง</b> ต้องตามคืน` : 'ไม่มีเครื่องที่ใช้เกิน 10 ชม.', `พร้อมเบิก <b>${has('free').length}</b> จาก ${c.length} เครื่อง`);
    const li = ov.map(x => `<div class="gi"><b>${E(x.id)}</b><span>${E(x.who)}</span><span><em class="r">ตามคืน · ใช้มาแล้ว ${E(x.big)}</em></span></div>`).concat(fx.map(x => `<div class="gi"><b>${E(x.id)}</b><span>ส่งซ่อม</span><span><em>ติดตามงานซ่อม</em></span></div>`));
    todo(gt, 'เรื่องที่ต้องทำ', li.slice(0, 4), li.length > 4 ? `และอีก ${li.length - 4} เครื่อง ดูที่การ์ดด้านล่าง` : ''); intro('.stat b');
  });
  watch([$('#hs-rows'), $('#hs-sum')], () => { const s = tx('#hs-sum'), n = $$('#hs-rows tr.ov').length, any = $$('#hs-rows tr').some(r => r.cells.length > 2); sum(gh, any ? n ? `ช่วงที่เลือก มีการ<b>ใช้เกิน 10 ชม. ${n} ครั้ง</b>` : 'ช่วงที่เลือก ไม่มีการใช้เกิน 10 ชม.' : s ? E(s) : '', any ? E(s) : ''); if (s) intro() });
  watch([$('#tl-rows')], () => { const k = c => $$('#tl-rows .' + c).length, u = k('s-use'), o = k('s-over'), d = k('s-done'); if (!$('#tl-rows .trow')) return; sum(gl, u + o + d ? `เบิกทั้งหมด ${u + o + d} ครั้ง${o ? ` <b>ใช้เกิน 10 ชม. ${o} ครั้ง</b>` : ''}` : 'ไม่มีการเบิกในวันนี้ที่เลือก', u + o + d ? `ไม่รวมที่คืนภายใน 5 นาที` : ''); intro() });
}

if (PAGE === 'box') {
  const g = afterMast();
  watch([$('main'), $('.sm')], () => {
    const t = (D.body.className, $$('section[id^=tab-]').find(s => !s.classList.contains('hide')) || {}).id; if (!t || tx('#loadMsg') || !$('#aDept option')) return put(g, '');
    const n = s => num(tx(s)), b = (x, u) => `<b>${nf(x)} ${u || 'กล่อง'}</b>`;
    if (t === 'tab-add') sum(g, n('#qCount') ? `มีป้ายรอพิมพ์ ${b(n('#qCount'))}` : 'ไม่มีป้ายรอพิมพ์', 'กรอกข้อมูลกล่อง กดบันทึก แล้วพิมพ์ป้ายทีเดียว');
    if (t === 'tab-reg') sum(g, `พร้อมพิมพ์ใบคุม ${b(n('#rCount'))} ยังไม่ได้ยิง HHT ${b(n('#nCount'))}`, 'ต้องยิงจับคู่ Code ก่อนจึงพิมพ์ใบคุมได้');
    if (t === 'tab-ship') { const r = $$('#shBody input[type=checkbox]').length; sum(g, r ? `รอส่ง Iron Mountain ${b(r)}` : 'ไม่มีกล่องรอส่ง', r ? 'ติ๊กกล่องที่ Iron มารับ แล้วกดยืนยันส่งแล้ว' : '') }
    if (t === 'tab-search') { const m = tx('#sCount').match(/[\d,]+/); sum(g, m ? `พบ ${b(num(m[0]))}` : '', 'ค้นด้วยเลขกล่อง สติกเกอร์ Iron หรือชื่อเอกสาร') }
    if (t === 'tab-dash') sum(g, `ถึงกำหนดทำลายแล้ว ${b(n('#kDue'))} รอส่ง Iron ${b(n('#kWait'))}`, 'กดการ์ดเพื่อดูรายการกล่อง');
    intro();
  });
}

if (PAGE === 'manager') watch([$('#main')], () => { if (!$('#main').hidden) intro('.fig .v') });

if (PAGE === 'admin') {
  const g = afterMast();
  watch([$('#panel')], () => { const v = $('#allBox .v'), n = v && num((tx(v).match(/[\d,]+/) || [''])[0]); if ($('#panel').hidden || !v) return put(g, ''); sum(g, n ? `ติ๊กได้ตามที่เลือก <b>${nf(n)} รายการ</b>` : 'ไม่มีรายการที่ต้องติ๊กตามที่เลือก', 'ติ๊กทีละหลายรายการ ยกเลิกได้ภายหลัง'); intro() });
}

if (PAGE === 'history') {
  const line = x => { const L = x.L, p = pct(L); return { a: x.art, n: x.desc, s: `${x.art} · ${divCode(x.div)}`, pr: `${fmt(L.o)} → ${fmt(L.n)}`, p, c: L.dir === 'U' ? 'r' : 'd', t: `${L.dir === 'U' ? '▲' : '▼'} ${Math.abs(p).toFixed(1)}%` } };
  const draw = () => {
    const T = items.filter(x => x.today); if (!T.length) return;
    const by = (a, b) => Math.abs(pct(b.L)) - Math.abs(pct(a.L));
    const em = $('#detail .empty'); if (em && !matchMedia('(max-width:760px)').matches) { let m = $('#detail .u-mv'); if (!m) { m = make('u-mv', 'div'); em.after(m) } put(m, '<h3>สินค้าที่ราคาเปลี่ยนมากสุด</h3>' + T.slice().sort(by).slice(0, 8).map(line).map(x => `<button type="button" data-a="${x.a}"><span><b>${E(x.n)}</b><small>${E(x.s)} · ${x.pr}</small></span><em class="${x.c}">${x.t}</em></button>`).join('')) }
    intro();
  };
  watch([$('#tb'), $('#sub')], () => { draw(); const s = $('.chart .h span'); if (s && s.textContent.includes('จุดเขียว')) s.textContent = 'จุดแดง = ขึ้น · จุดน้ำเงิน = ลง' });
  new MutationObserver(() => { const s = $('.chart .h span'); if (s && s.textContent.includes('จุดเขียว')) s.textContent = 'จุดแดง = ขึ้น · จุดน้ำเงิน = ลง' }).observe($('#detail'), { childList: true });
  const open = e => { const b = e.target.closest('[data-a]'); if (b) show(+b.dataset.a) }; $('#detail').addEventListener('click', e => { if (e.target.closest('.u-mv')) open(e) });
}

if (PAGE === 'report') {
  R.setAttribute('data-theme', 'light'); // หน้าอื่นเป็นพื้นสว่างทั้งหมด
  const nav = $('.nav'), stuck = () => nav.classList.toggle('u-stuck', nav.getBoundingClientRect().top <= 0 && scrollY > 0); addEventListener('scroll', stuck, { passive: true });
  watch([$('main')], () => { if (D.body.classList.contains('gated')) return;
    $$('main .tw').forEach(t => { const q = $('table', t); if (!q || !t.clientWidth) return; const n = Math.max(0, ...[...q.rows].slice(0, 3).map(r => r.cells.length)), w = n >= 13; if (t.classList.contains('u-w') !== w) t.classList.toggle('u-w', w); const f = innerWidth > 760 && t.clientWidth < 700; if (t.classList.contains('u-half') !== f) t.classList.toggle('u-half', f); const o = innerWidth > 760 && q.offsetWidth > t.clientWidth + 1; if (t.classList.contains('u-over') !== o) t.classList.toggle('u-over', o) });
    if (tx('#lede')) intro() });
}
})();
});
