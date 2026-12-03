const CACHE = 'app-words-1796275465';
const ASSETS = ["assets/banner.webp", "assets/cat-cheer.webp", "assets/cat-comfort.webp", "assets/cat-happy.webp", "assets/cat-idle.webp", "assets/cat-oops.webp", "assets/chinese.png", "assets/english.png", "assets/lock.svg", "assets/star-off.svg", "assets/star.svg", "assets/timer.png", "assets/title.png", "config.js", "data/en.json", "data/zh.json", "index.html", "icon-180.png", "icon-192.png", "icon-512.png", "icon-maskable-512.png"];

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
