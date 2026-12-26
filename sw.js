// เก็บไฟล์ของแอปไว้ในเครื่อง เพื่อเปิดได้แม้สัญญาณไม่ดี (ข้อมูลราคาเก็บใน IndexedDB แยกต่างหาก)
const CACHE = 'price-check-v25';
const SHELL = ['./', 'index.html', 'styles.css', 'app.js', 'config.js', 'parser.js', 'tone-ctx.js', 'vendor/pdf.min.js', 'vendor/pdf.worker.min.js', 'manifest.webmanifest', 'manager.html', 'manager.js', 'menu.js', 'hht.html', 'box.html', 'icons/icon-192.png', 'icons/icon-512.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())) });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())) });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.includes('/pdf/') || !u.pathname.startsWith(new URL('./', self.registration.scope).pathname)) return; // ไฟล์ PDF และฟอนต์ ไม่ผ่าน cache นี้ (ข้อมูลที่อ่านแล้วอยู่ใน IndexedDB)
  // network first: ได้ไฟล์แอปเวอร์ชันใหม่เมื่อออนไลน์ ใช้ของในเครื่องเมื่อออฟไลน์
  e.respondWith(fetch(e.request).then(r => { const c = r.clone(); caches.open(CACHE).then(x => x.put(e.request, c)); return r }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
