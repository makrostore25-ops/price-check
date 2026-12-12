// ตั้งค่าของแอป — ค่าเริ่มต้นใช้ได้เลย ไม่ต้องแก้ถ้าใช้ตามขั้นตอนใน README.md
window.APP_CONFIG = {
  // โฟลเดอร์ใน repo ที่เก็บไฟล์ PDF ใบปรับราคา
  PDF_FOLDER: 'pdf',

  // branch ของ repo (ปกติคือ main)
  BRANCH: 'main',

  // ชื่อไฟล์มาตรฐาน (ใช้สำรองตอน GitHub ไม่ตอบ) แอปจะลองหา <ชื่อนี้>DD-MM-YYYY.pdf ย้อนหลังทีละวัน
  PDF_PREFIX: 'Pricing_Store025_',

  // ฐานข้อมูลสินค้า (บาร์โค้ด → ART.NO) ใช้ชุดเดียวกับแอปขอป้ายราคา
  // 1) Google Sheet ของแอป price-tag (อัปเดตล่าสุด)  2) สำรอง: products.json ใน repo price-tag
  PRODUCTS_SHEET_URL: 'https://script.google.com/macros/s/AKfycbwx5SoUdGXEgUiC_VrU72k5d4XDt7ARs3YkM5Pgv0o98NXclWPTH_N8EyjB95gHI_xV5A/exec',
  PRODUCTS_JSON_URL: '../price-tag/products.json',

  // ลิงก์ Apps Script ของชีตเก็บการติ๊ก (ดู apps-script/Code.gs) — ว่างไว้ = เก็บแค่ในเครื่อง
  // ใส่แล้ว: ทุกเครื่องเห็นการติ๊กของกัน และหน้าผู้จัดการ (manager.html) แสดงความคืบหน้าสด
  CHECK_SHEET_URL: 'https://script.google.com/macros/s/AKfycbybGlIvVPr8A-8O4eFzBKrFoT2ZrrgpWSNUzh7l5h6YjSAnVFCAzRbmZV_BZHCRLcI/exec',

  // เก็บข้อมูลย้อนหลังกี่ไฟล์ล่าสุด (ใช้กับกราฟประวัติราคา)
  KEEP_DAYS: 14,

  // ราคาเปลี่ยนตั้งแต่กี่ % ถือว่าผิดปกติ (ไฟล์ใหม่มีป้ายในใบอยู่แล้ว ใช้กับไฟล์ที่ไม่มีป้าย)
  ABNORMAL_PCT: 30
};
