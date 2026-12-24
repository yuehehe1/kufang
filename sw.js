/* 食堂物资管家 · 离线缓存 Service Worker (v6.0)
 * 策略：Cache-First（本地缓存优先秒开）+ 后台静默拉新（Stale-While-Revalidate）
 * 效果：库房无信号、飞行模式、或 GitHub Pages 抽风时 0 延迟秒开绝不白屏；
 * 有网时后台静默更新缓存，并在新版激活后自动热更新。
 */
const CACHE_NAME = 'canteen-butler-v6.0';
const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.json'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(CORE_ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  const isNav = req.mode === 'navigate' || url.pathname.endsWith('/') || url.pathname.endsWith('/index.html');

  event.respondWith(
    caches.match(req).then(cached => {
      const fetchPromise = fetch(req, { cache: 'no-cache' }).then(res => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then(c => {
            c.put(req, copy.clone());
            if (isNav) {
              c.put('./index.html', copy.clone());
              c.put('./', copy);
            }
          });
        }
        return res;
      }).catch(() => null);

      if (cached) {
        event.waitUntil(fetchPromise);
        return cached;
      }

      return fetchPromise.then(res => {
        if (res) return res;
        if (isNav) {
          return caches.match('./index.html').then(r => r || caches.match('./'));
        }
        return new Response('Offline', { status: 503, statusText: 'Offline' });
      });
    })
  );
});
