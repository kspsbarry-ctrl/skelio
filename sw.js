// 素樞 SKELIO 離線快取：看過的模型、圖片、字型、3D 程式存在手機裡，下次打開直接讀，不用重新下載。
// 網頁本身（index.html、game.js、game.css、specimens.js）每次都先上網拿最新的，沒網路才用存著的，所以改版會馬上生效。
// 模型網址都帶 ?v=版本號，換了版本號就會抓新的；圖片、圖示、lib/ 的程式先給存著的、同時在背景更新。
// 高細節的 .br / .gz 檔很大，不存。要整批清掉舊存檔，把下面的 CACHE 換一個名字（例如 skelio-v2）。
const CACHE = 'skelio-v3';   // v2：木片材質、three.js 改放自己網站

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.startsWith('skelio-') && k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

const PAGE = /\/(index\.html)?$|\/specimens\.js$|\/sw\.js$|\/game(\.min)?\.(js|css)$/;
const ASSET = /\.(glb|png|jpe?g|webp|svg|woff2?|wasm|js)(\?|$)/i;
const CDN = /^https:\/\/(cdnjs\.cloudflare\.com|cdn\.jsdelivr\.net|www\.gstatic\.com|fonts\.gstatic\.com|fonts\.googleapis\.com)\//;

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || req.headers.has('range')) return;
  const url = new URL(req.url);
  const same = url.origin === self.location.origin;
  if (!same && !CDN.test(req.url)) return;
  if (/\.glb\.(br|gz)(\?|$)/i.test(url.pathname + url.search)) return;   // 高細節模型：太大，不存

  if (same && (req.mode === 'navigate' || PAGE.test(url.pathname))){
    e.respondWith(networkFirst(req));
  } else if (!same || /\.glb(\?|$)/i.test(url.pathname + url.search)){
    e.respondWith(cacheFirst(req));             // 模型（有版本號）和 CDN（網址本身就有版本）：存了就不再問
  } else if (ASSET.test(url.pathname + url.search)){
    e.respondWith(staleWhileRevalidate(req));   // 圖片、圖示等沒有版本號的：先給存著的，同時在背景抓新的，下次打開就換上
  }
});

// 存得起來的回應：同網域的正常回應，或有開放跨網域的 CDN 回應（看不到內容的 opaque 回應不存，免得佔空間）
const storable = res => res && res.ok && (res.type === 'basic' || res.type === 'cors');

function networkFirst(req){
  return fetch(req).then(res => {
    if (storable(res)){ const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
    return res;
  }).catch(() => caches.match(req, { ignoreSearch:req.mode === 'navigate' }).then(r => r || Response.error()));
}

function cacheFirst(req){
  return caches.match(req).then(hit => hit || fetch(req).then(res => {
    if (storable(res)){ const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
    return res;
  }));
}

function staleWhileRevalidate(req){
  return caches.open(CACHE).then(c => c.match(req).then(hit => {
    const net = fetch(req).then(res => { if (storable(res)) c.put(req, res.clone()); return res; });
    if (hit){ net.catch(() => {}); return hit; }
    return net;
  }));
}
