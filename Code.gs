/**
 * เช็คราคา — ที่เก็บการติ๊ก "เปลี่ยนป้ายแล้ว" ของทุกเครื่อง (Google Sheet + Apps Script)
 *
 * ติดตั้ง:
 *  1) สร้าง Google Sheet ใหม่ → ส่วนขยาย → Apps Script → วางโค้ดนี้แทนของเดิม → บันทึก
 *  2) เลือกฟังก์ชัน setup → Run → อนุญาตสิทธิ์
 *  3) Deploy → New deployment → Web app
 *       Execute as: Me   ·   Who has access: Anyone   → Deploy
 *  4) คัดลอก Web app URL (ลงท้าย /exec) ไปใส่ CHECK_SHEET_URL ใน config.js
 *  แก้โค้ดนี้เมื่อไหร่ ต้อง Deploy → Manage deployments → Edit → New version ทุกครั้ง
 *
 *  ตั้ง PIN ผู้ดูแลระบบ (หน้า admin.html):
 *    ⚙️ Project Settings → Script Properties → Add script property
 *    Property = ADMIN_PIN   Value = ตัวเลข 4–8 หลัก → Save   (เปลี่ยน PIN ก็แก้ตรงนี้ ไม่ต้อง Deploy ใหม่)
 */
const SHEET = 'Checks';
const KEEP_DAYS = 30; // ลบแถวของใบปรับราคาที่เก่ากว่านี้อัตโนมัติ ทุกคืนตี 3 (แถวที่เหลือจะเลื่อนขึ้นเอง)
const HEAD = ['เวลาบันทึก', 'วันที่ใบ', 'ART.NO', 'เวลาในใบ', 'สถานะ', 'ชื่อพนักงาน', 'แผนก', 'สินค้า', 'ราคาเดิม', 'ราคาใหม่', 'เครื่อง', 'หมายเหตุ'];
const ADMIN_TTL = 900;     // ผู้ดูแลไม่ได้ใช้งาน 15 นาที ต้องใส่ PIN ใหม่
const PIN_TRIES = 5;      // ใส่ PIN ผิดครบ 5 ครั้ง ล็อก 15 นาที

function setup() {
  const ss = SpreadsheetApp.getActive();
  const sh = ss.getSheetByName(SHEET) || ss.insertSheet(SHEET);
  sh.getRange(1, 1, 1, HEAD.length).setValues([HEAD]).setFontWeight('bold');
  sh.getRange('B:D').setNumberFormat('@'); // วันที่ใบ, ART.NO, เวลาในใบ เก็บเป็นข้อความ ไม่ให้ชีตแปลงเป็นวันที่/เวลา
  sh.setFrozenRows(1);
  ScriptApp.getProjectTriggers().forEach(t => { if (t.getHandlerFunction() === 'cleanup') ScriptApp.deleteTrigger(t) });
  ScriptApp.newTrigger('cleanup').timeBased().everyDays(1).atHour(3).create();
}

function sheet_() { const ss = SpreadsheetApp.getActive(); return ss.getSheetByName(SHEET) || (setup(), ss.getSheetByName(SHEET)) }
// ทำให้วันที่/เวลาเป็นรูปแบบเดียวกับแอปเสมอ (เผื่อชีตแปลงค่าไปแล้ว)
const p2 = x => String(x).padStart(2, '0');
function dayKey_(s) { const m = String(s).trim().match(/^(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{4})$/); return m ? p2(m[1]) + '-' + p2(m[2]) + '-' + m[3] : String(s).trim() }
function timeKey_(s) { const m = String(s).trim().match(/^(\d{1,2}):(\d{2}):(\d{2})/); return m ? p2(m[1]) + ':' + m[2] + ':' + m[3] : String(s).trim() }
function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON) }

// แอปพนักงานส่งการติ๊กมา: {events:[{day, art, t, on, name, dev, div, desc, o, n}]}
function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    const body = JSON.parse(e.postData.contents || '{}');
    if (body.action) return json_(admin_(body, lock));
    const ev = (body.events || []).slice(0, 500);
    if (!ev.length) return json_({ ok: true, n: 0 });
    lock.waitLock(20000);
    const now = new Date();
    const rows = ev.map(x => [now, String(x.day || ''), String(x.art || ''), String(x.t || ''), x.on ? 'เปลี่ยนแล้ว' : 'ยกเลิก',
      String(x.name || '').slice(0, 40), String(x.div || ''), String(x.desc || '').slice(0, 80), Number(x.o) || '', Number(x.n) || '', String(x.dev || '').slice(0, 20), '']);
    const sh = sheet_(), at = sh.getLastRow() + 1;
    sh.getRange(at, 2, rows.length, 3).setNumberFormat('@');
    sh.getRange(at, 1, rows.length, HEAD.length).setValues(rows);
    const days = {}; ev.forEach(x => days[x.day] = 1);
    Object.keys(days).forEach(d => CacheService.getScriptCache().remove('st_' + d));
    return json_({ ok: true, n: rows.length });
  } catch (err) {
    return json_({ ok: false, error: String(err) });
  } finally { try { lock.releaseLock() } catch (e) {} }
}

// อ่านสถานะล่าสุดของวัน: ?action=state&day=12-12-2026
// ตอบ {ok, day, items:{"12-12-2026|107213|01:03:43":[on, name, epochMs]}}
function doGet(e) {
  const p = e.parameter || {};
  if (p.action !== 'state' || !p.day) return json_({ ok: true, hello: 'price-check' });
  const cache = CacheService.getScriptCache(), ck = 'st_' + p.day, hit = cache.get(ck);
  if (hit) return ContentService.createTextOutput(hit).setMimeType(ContentService.MimeType.JSON);
  const sh = sheet_(), last = sh.getLastRow(), items = {};
  if (last > 1) {
    const rg = sh.getRange(2, 1, last - 1, 6), v = rg.getValues(), dv = rg.getDisplayValues();
    for (let i = 0; i < v.length; i++) {
      const day = dayKey_(dv[i][1]); if (day !== p.day) continue;
      const k = day + '|' + String(dv[i][2]).trim() + '|' + timeKey_(dv[i][3]);
      const st = String(v[i][4]);
      items[k] = [st.indexOf('เปลี่ยนแล้ว') === 0 ? 1 : 0, String(v[i][5]), new Date(v[i][0]).getTime(), st.indexOf('(Admin)') > 0 ? 1 : 0];
    }
  }
  const out = JSON.stringify({ ok: true, day: p.day, items, at: Date.now() });
  try { if (out.length < 95000) cache.put(ck, out, 10) } catch (err) {}
  return ContentService.createTextOutput(out).setMimeType(ContentService.MimeType.JSON);
}

// ลบแถวที่ "วันที่ใบ" เก่ากว่า KEEP_DAYS วัน (ทำงานเองวันละครั้งหลังรัน setup หรือกด Run ที่ cleanup เองก็ได้)
// ใช้ deleteRows → แถวข้างล่างเลื่อนขึ้นมาแทน ไม่เหลือแถวว่าง
function cleanup() {
  const sh = sheet_(), last = sh.getLastRow(); if (last < 2) return;
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const cut = today.getTime() - KEEP_DAYS * 864e5;
  const v = sh.getRange(2, 1, last - 1, 2).getDisplayValues(), raw = sh.getRange(2, 1, last - 1, 1).getValues();
  const old = v.map((r, i) => {
    const m = dayKey_(r[1]).match(/^(\d{2})-(\d{2})-(\d{4})$/);
    const t = m ? new Date(+m[3], +m[2] - 1, +m[1]).getTime() : new Date(raw[i][0]).getTime();
    return !isNaN(t) && t < cut;
  });
  if (old.every(Boolean)) sh.insertRowsAfter(last, 1); // ชีตไม่ยอมให้ลบทุกแถวใต้หัวตาราง เลยเติมแถวว่างไว้ 1 แถว
  let removed = 0;
  for (let i = old.length - 1; i >= 0;) {           // ลบจากล่างขึ้นบน ทีละช่วงที่ติดกัน
    if (!old[i]) { i--; continue }
    let j = i; while (j > 0 && old[j - 1]) j--;
    sh.deleteRows(j + 2, i - j + 1); removed += i - j + 1; i = j - 1;
  }
  console.log('ลบแล้ว ' + removed + ' แถว');
}

// ---------- ผู้ดูแลระบบ: ติ๊กทีละมาก ๆ / ยกเลิก (ต้องใส่ PIN) ----------
// login {name,pin} → {token} · bulk {token,day,reason,scope,items:[{art,t,div,desc,o,n}]} → {batch,n}
// batches {token,day} → รายการที่เคยติ๊ก · undo {token,day,batch} → ยกเลิกเฉพาะรายการที่ยังไม่มีใครสแกนทับ
function admin_(b, lock) {
  const cache = CacheService.getScriptCache();
  if (b.action === 'login') {
    const fails = +(cache.get('pin_fail') || 0);
    if (fails >= PIN_TRIES) return { ok: false, error: 'ใส่ PIN ผิดเกิน ' + PIN_TRIES + ' ครั้ง ล็อกไว้ 15 นาที' };
    const pin = PropertiesService.getScriptProperties().getProperty('ADMIN_PIN');
    if (!pin) return { ok: false, error: 'ยังไม่ได้ตั้ง ADMIN_PIN ใน Script Properties' };
    const name = String(b.name || '').trim().slice(0, 30);
    if (!name) return { ok: false, error: 'กรุณาใส่ชื่อ' };
    if (String(b.pin || '') !== String(pin)) {
      cache.put('pin_fail', String(fails + 1), 900);
      return { ok: false, error: 'PIN ไม่ถูกต้อง (เหลืออีก ' + Math.max(0, PIN_TRIES - fails - 1) + ' ครั้ง)' };
    }
    cache.remove('pin_fail');
    const token = Utilities.getUuid();
    cache.put('adm_' + token, name, ADMIN_TTL);
    return { ok: true, token, name, ttl: ADMIN_TTL };
  }
  const name = b.token && cache.get('adm_' + b.token);
  if (!name) return { ok: false, auth: true, error: 'หมดเวลา กรุณาใส่ PIN ใหม่' };
  cache.put('adm_' + b.token, name, ADMIN_TTL); // ต่อเวลาทุกครั้งที่ใช้งาน
  const day = dayKey_(b.day || '');
  if (b.action === 'bulk') {
    const it = (b.items || []).slice(0, 8000), reason = String(b.reason || '').trim().slice(0, 80);
    if (!it.length) return { ok: true, n: 0 };
    if (!reason) return { ok: false, error: 'กรุณาใส่เหตุผล' };
    const batch = Utilities.formatDate(new Date(), 'Asia/Bangkok', 'HHmmss') + '-' + Math.random().toString(36).slice(2, 6);
    const now = new Date(), note = 'ADMIN ' + batch + ' · ' + String(b.scope || '').slice(0, 30) + ' · ' + reason;
    const rows = it.map(x => [now, day, String(x.art || ''), String(x.t || ''), 'เปลี่ยนแล้ว (Admin)', name + ' (Admin)',
      String(x.div || ''), String(x.desc || '').slice(0, 80), Number(x.o) || '', Number(x.n) || '', 'ADMIN', note]);
    lock.waitLock(30000);
    append_(rows); cache.remove('st_' + day);
    return { ok: true, batch, n: rows.length };
  }
  if (b.action === 'batches' || b.action === 'undo') {
    const sh = sheet_(), last = sh.getLastRow(); if (last < 2) return { ok: true, batches: [] };
    const dv = sh.getRange(2, 1, last - 1, HEAD.length).getDisplayValues(), raw = sh.getRange(2, 1, last - 1, 1).getValues();
    const latest = {}, list = {}, order = [];
    dv.forEach((r, i) => {
      if (dayKey_(r[1]) !== day) return;
      const k = String(r[2]).trim() + '|' + timeKey_(r[3]), m = String(r[11] || '').match(/^ADMIN (\S+) · ([^·]*) · (.*)$/);
      latest[k] = { i, batch: m && String(r[4]).indexOf('เปลี่ยนแล้ว') === 0 ? m[1] : null };
      if (m && String(r[4]).indexOf('เปลี่ยนแล้ว') === 0) {
        if (!list[m[1]]) { list[m[1]] = { batch: m[1], at: new Date(raw[i][0]).getTime(), name: String(r[5]).replace(/ \(Admin\)$/, ''), scope: m[2].trim(), reason: m[3], n: 0, live: 0 }; order.push(m[1]) }
        list[m[1]].n++;
      }
      const u = String(r[11] || '').match(/^UNDO (\S+)/); if (u && list[u[1]]) list[u[1]].undone = true;
    });
    Object.keys(latest).forEach(k => { const x = latest[k]; if (x.batch && list[x.batch]) list[x.batch].live++ });
    if (b.action === 'batches') return { ok: true, batches: order.map(id => list[id]).reverse() };
    const id = String(b.batch || ''); if (!list[id]) return { ok: false, error: 'ไม่พบรายการนี้' };
    const now = new Date(), rows = [];
    Object.keys(latest).forEach(k => {
      const x = latest[k]; if (x.batch !== id) return; const r = dv[x.i];
      rows.push([now, day, r[2], r[3], 'ยกเลิก (Admin)', name + ' (Admin)', r[6], r[7], r[8], r[9], 'ADMIN', 'UNDO ' + id]);
    });
    if (rows.length) { lock.waitLock(30000); append_(rows); cache.remove('st_' + day) }
    return { ok: true, n: rows.length, kept: list[id].n - rows.length };
  }
  return { ok: false, error: 'unknown action' };
}
function append_(rows) {
  const sh = sheet_(), at = sh.getLastRow() + 1;
  if (sh.getLastColumn() < HEAD.length) sh.getRange(1, 1, 1, HEAD.length).setValues([HEAD]).setFontWeight('bold');
  sh.getRange(at, 2, rows.length, 3).setNumberFormat('@');
  sh.getRange(at, 1, rows.length, HEAD.length).setValues(rows);
}
