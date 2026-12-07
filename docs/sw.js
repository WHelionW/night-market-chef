/* 台式熱炒王 service worker：靜態素材 cache-first；HTML/JS/CSS 網路優先。
 * 改 VER 讓新版本上線後舊快取被清掉。Capacitor 原生 App 不會註冊本檔。 */
const VER = 'nmchef-v6-0-11';
const SHELL = [
  './', './index.html', './css/style.css',
  './js/data.js', './js/meta.js', './js/audio.js', './js/monetization.js',
  './icon.png', './assets/logo.webp?v=611', './assets/chef.webp', './assets/btn_open.webp?v=611',
  './assets/bg_street.webp', './assets/fonts/nmbrush.woff?v=611', './assets/ui_paper.webp', './assets/coin.webp',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VER).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()).catch(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith('nmchef-') && k !== VER).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.indexOf('/beta/') !== -1) return;   // 試玩版（/beta/）完全不經過正式版的快取
  const isAsset = /\.(webp|png|jpe?g|gif|woff2?|ogg|mp3|wav)$/i.test(url.pathname) || url.pathname.indexOf('/assets/') !== -1;
  if (isAsset) {
    e.respondWith(caches.open(VER).then(async (c) => {
      const hit = await c.match(req);
      if (hit) return hit;
      const res = await fetch(req);
      if (res && res.ok) c.put(req, res.clone());
      return res;
    }));
    return;
  }
  e.respondWith(fetch(req).then((res) => {
    if (res && res.ok) caches.open(VER).then((c) => c.put(req, res.clone()));
    return res;
  }).catch(() => caches.match(req).then((hit) => hit || caches.match('./index.html'))));
});
