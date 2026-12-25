/* 口袋音乐播放器 · Service Worker
   - 网络优先：联网时每次都拉最新文件，保证部署更新立刻生效
   - 离线兜底：网络不可用时回退到缓存，本地音乐照常可放
   - 代理接口 /api/ 永远直连网络，不缓存 */
const CACHE = 'mp-template-v1';
const ASSETS = [
  './', './index.html', './app.js', './styles.css', './manifest.json', './manifest.webmanifest', './guide.html', './hls.min.js',
  './icons/icon-192.png', './icons/icon-512.png', './icons/maskable-512.png'
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('mp-v') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  // 代理接口永远走网络，不缓存
  if (url.pathname.startsWith('/api/')) return;
  // 云打卡是独立站点（自带 tc-v* 缓存），主站不接管，避免两套 SW 缓存互相清理
  if (url.pathname.indexOf('/checkin/') === 0) return;
  if (e.request.method !== 'GET') return;
  if (url.origin !== self.location.origin) return; // 跨域资源（如网易云封面）走浏览器默认，不拦截
  e.respondWith(
    fetch(e.request).then((resp) => {
      if (resp && resp.ok && resp.type === 'basic') {
        const copy = resp.clone();
        caches.open(CACHE).then((c) => c.put(e.request, copy));
      }
      return resp;
    }).catch(() => caches.match(e.request))
  );
});
