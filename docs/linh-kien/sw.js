// Lưu app để mở được cả khi mất mạng. Đổi CACHE khi phát hành bản mới.
const CACHE = 'linh-kien-v1.3.1';
const FILES = ['./', 'index.html', 'style.css', 'app.js', 'data.js', 'draw.js', 'sims.js', 'util.js', 'audio.js', 'plc.js', 'plc-editor.js', 'assemble3d.js',
  'lib/three.module.min.js', 'lib/OrbitControls.js', 'manifest.json', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES))); self.skipWaiting(); });
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))));
  self.clients.claim();
});
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  // mạng trước, lỗi thì lấy bản đã lưu
  e.respondWith(fetch(e.request).then((r) => { const cp = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, cp)); return r; }).catch(() => caches.match(e.request)));
});
