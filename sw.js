// SANRIOFORCE Offline Service Worker (iPad PWA Airplane-Mode Ready!)
const CACHE_NAME = 'sanrioforce-offline-v11';

const PRECACHE_URLS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icons/icon-180.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './assets/atlases/heroes.png',
  './assets/atlases/portraits.png',
  './assets/atlases/boss_portraits.png',
  './assets/atlases/tiles.png',
  './assets/atlases/entities.png',
  './assets/atlases/enemies_anim.png',
  './assets/atlases/grandpa_boss.png',
  './assets/atlases/bosses_128.png',
  './assets/atlases/pickups.png',
  './assets/atlases/projectiles.png',
  './assets/atlases/weapon_icons_16.png',
  './assets/atlases/vfx.png',
  './assets/keyart/title_bg.png',
  './assets/keyart/worldmap_bg.png',
  './assets/keyart/world1_bg.png',
  './assets/keyart/world2_bg.png',
  './assets/keyart/world3_bg.png',
  './assets/keyart/cavern_bg.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then(async (cache) => {
        await cache.addAll(PRECACHE_URLS);
        // Automatically precache hashed Vite JS/CSS bundles referenced by index.html so Airplane Mode works on visit #1!
        try {
          const htmlRes = await cache.match('./index.html');
          if (htmlRes) {
            const html = await htmlRes.text();
            const bundleUrls = [...html.matchAll(/(?:src|href)=["'](\.\/assets\/[^"']+)["']/g)].map((m) => m[1]);
            if (bundleUrls.length > 0) {
              await cache.addAll(bundleUrls);
            }
          }
        } catch {
          // Ignore during Vite dev server where /src/main.ts is served
        }
      })
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Never intercept Vite dev HMR / live module URLs
  if (
    url.pathname.includes('/@vite') ||
    url.pathname.includes('/@fs') ||
    url.pathname.includes('/src/') ||
    url.pathname.includes('node_modules')
  ) {
    return;
  }

  // Navigation requests: network-first with HTTP revalidation (`cache: 'no-cache'`) so GitHub Pages updates immediately!
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req, { cache: 'no-cache' })
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((c) => c.put(req, copy));
          return res;
        })
        .catch(() => caches.match(req).then((hit) => hit || caches.match('./index.html') || caches.match('./')))
    );
    return;
  }

  // Static JS/CSS/PNG assets: cache-first, populate cache on first fetch so Airplane Mode always works!
  event.respondWith(
    caches.match(req).then((cached) => {
      if (cached) return cached;
      return fetch(req).then((res) => {
        if (res && res.status === 200 && res.type === 'basic') {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((c) => c.put(req, copy));
        }
        return res;
      });
    })
  );
});
