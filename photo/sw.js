const CACHE = 'app-photo-1796275465';
const ASSETS = ["assets/01.webp", "assets/02.webp", "assets/03.webp", "assets/04.webp", "assets/05.webp", "assets/06.webp", "assets/07.webp", "assets/08.webp", "assets/09.webp", "assets/view1/%E4%B8%80%E5%A4%A7%E4%B8%A4%E5%B0%8F.webp", "assets/view1/%E4%B9%9D%E5%AE%AB%E6%A0%BC.webp", "assets/view1/%E5%85%AD%E5%AE%AB%E6%A0%BC.webp", "assets/view1/%E5%9B%9B%E5%AE%AB%E6%A0%BC.webp", "assets/view1/%E6%8B%8D%E7%AB%8B%E5%BE%97.webp", "assets/view1/%E6%9D%82%E5%BF%97%E6%8B%BC%E7%89%88.webp", "assets/view1/%E6%A3%AE%E6%9E%97%E6%89%8B%E5%B8%90.webp", "assets/view1/%E6%A8%AA%E5%90%91%E9%95%BF%E5%9B%BE.webp", "assets/view1/%E7%95%99%E7%99%BD%E6%97%A5%E8%AE%B0.webp", "assets/view1/%E7%BA%B5%E5%90%91%E9%95%BF%E5%9B%BE.webp", "assets/view1/%E8%83%B6%E7%89%87%E4%B8%89%E8%BF%9E.webp", "config.js", "index.html", "icon-180.png", "icon-192.png", "icon-512.png", "icon-maskable-512.png"];

self.addEventListener('install', e => {
  // 逐个 add：addAll 遇到重复 URL 会抛 InvalidStateError 导致整个 SW 装不上
  e.waitUntil(caches.open(CACHE)
    .then(c => Promise.all(ASSETS.map(u => c.add(u).catch(() => {}))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  // 页面和共用脚本走「先网络、失败再用缓存」：在线时永远拿最新版本，
  // 不会出现改完还看到旧提示/旧样式的缓存事故；离线时自动回落缓存。
  const url = new URL(req.url);
  const fresh = req.mode === 'navigate' || url.pathname.endsWith('/runtime/install.js') || url.pathname.endsWith('/config.js');
  if (fresh) {
    e.respondWith(
      fetch(req).then(res => {
        const copy = res.clone();
        caches.open(CACHE).then(c => c.put(req, copy)).catch(() => {});
        return res;
      }).catch(() => caches.match(req, { ignoreSearch: true }).then(h => h || caches.match('index.html')))
    );
    return;
  }
  e.respondWith(
    // 这里不能 ignoreSearch：带 ?v= 的新版本号必须真的去拿新文件，
    // 否则换版本也照样命中旧缓存（config.js 就是这么被坑过的）。
    caches.match(req).then(hit => hit || fetch(req).then(res => {
      const copy = res.clone();
      caches.open(CACHE).then(c => c.put(req, copy)).catch(() => {});
      return res;
    }).catch(() => caches.match('index.html')))
  );
});
