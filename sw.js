/* 素樞 SKELIO 離線快取
   - 頁面、specimens.js：先上網拿最新的，沒網路才用快取
   - 模型（網址帶 ?v= 版本號）：有快取就直接用
   - 圖片、字型、程式庫：先用快取，背景再更新
   改了快取規則或要強制大家重抓時，把 VERSION 加一。 */
const VERSION = 'skelio-collect-v1';
const SHELL = [
  './',
  'index.html',
  'specimens.js',
  'manifest.webmanifest',
  'lib/three/three.min.js',
  'lib/three/GLTFLoader.js',
  'lib/three/DRACOLoader.js',
  'lib/meshopt_decoder.js',
  'lib/fonts/fonts.css',
  'assets/kv/logo.png',
  'assets/kv/icon-192.png'
];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(VERSION).then(cache => cache.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.startsWith('skelio-collect-') && k !== VERSION).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

function networkFirst(request){
  return fetch(request).then(res => {
    if (res.ok){ const copy = res.clone(); caches.open(VERSION).then(c => c.put(request, copy)); }
    return res;
  }).catch(() => caches.match(request, { ignoreSearch: request.mode === 'navigate' })
    .then(hit => hit || (request.mode === 'navigate' ? caches.match('index.html') : undefined))
    .then(hit => hit || Response.error()));
}
function cacheFirst(request){
  return caches.match(request).then(hit => hit || fetch(request).then(res => {
    if (res.ok){ const copy = res.clone(); caches.open(VERSION).then(c => c.put(request, copy)); }
    return res;
  }));
}
function staleWhileRevalidate(request){
  return caches.match(request).then(hit => {
    const fresh = fetch(request).then(res => {
      if (res.ok){ const copy = res.clone(); caches.open(VERSION).then(c => c.put(request, copy)); }
      return res;
    }).catch(() => hit || Response.error());
    return hit || fresh;
  });
}

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET' || req.headers.has('range')) return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  const path = url.pathname;
  if (/\/models\//.test(path)) return event.respondWith(cacheFirst(req));
  if (/\/(lib|assets)\//.test(path)) return event.respondWith(staleWhileRevalidate(req));
  event.respondWith(networkFirst(req));
});
