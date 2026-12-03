const CACHE = 'app-wordcard-1796275465';
const ASSETS = ["assets/01a09a90fac34b14899d28b94fa2a894.webp", "assets/1bf87cc4962743698f55868cf34b13b4.webp", "assets/1f682429b6b54c76b9662b1db14bbf54.webp", "assets/3304bbb4521b45d9892b192d4be58ef8.webp", "assets/498a32c98af846cbac1a3eefc4a6fea7.webp", "assets/4d5431685e2b4ad3b250b91b69f5ac2a.webp", "assets/887e3d2ce9954a64afee606b5ec414c8.webp", "assets/a771d5744cef491389463c4e66a0a3d3.webp", "assets/cf4ac2f6be3e4e458295f9aeee3728f9.webp", "assets/e0b46aab02484632b8944f2125760361.webp", "assets/fa1f40640add47539a93cbdd57a7c176.webp", "assets/frame.svg", "assets/handwrite.woff2", "assets/ring.webp", "assets/shutter.webp", "assets/sticker1.webp", "assets/sticker2.webp", "assets/sticker3.webp", "assets/tab-photo.webp", "assets/tab-review.webp", "index.html", "words.js", "icon-180.png", "icon-192.png", "icon-512.png", "icon-maskable-512.png"];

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
