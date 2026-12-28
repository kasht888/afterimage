// Afterimage Service Worker — full offline shell + network-first live freshness
const CACHE_NAME = 'afterimage-shell-v11';
const SHELL_ASSETS = [
  '/',
  '/manifest.webmanifest',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/live-overrides.css',
  '/social-cosmos.css',
  '/mobile-overrides.css',
  '/bot-avatar.js',
  '/holo-share.js',
  '/cosmos-constellation.js',
  '/live-extras.js',
  '/social-cosmos.js',
  '/trails-redesign.js',
  '/mobile-ux.js',
];

const isCacheablePath = (pathname) => (
  pathname === '/' ||
  pathname === '/index.html' ||
  pathname === '/manifest.webmanifest' ||
  pathname.startsWith('/assets/') ||
  pathname.startsWith('/icons/') ||
  pathname.startsWith('/scenes/') ||
  /^\/(live-overrides|mobile-overrides|social-cosmos)\.css$/i.test(pathname) ||
  /^\/(bot-avatar|holo-share|cosmos-constellation|live-extras|social-cosmos|trails-redesign|mobile-ux)\.js$/i.test(pathname)
);

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => Promise.all(SHELL_ASSETS.map((u) => cache.add(u).catch(() => {}))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/admin')) return;

  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response && response.ok && (request.mode === 'navigate' || isCacheablePath(url.pathname))) {
          const clone = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, clone)).catch(() => {});
        }
        return response;
      })
      .catch(async () => {
        const cached = (await caches.match(request)) || (await caches.match(request, { ignoreSearch: true }));
        if (cached) return cached;
        if (request.mode === 'navigate') {
          const fallback = await caches.match('/');
          if (fallback) return fallback;
        }
        return new Response('Offline — reconnect to sync with Afterimage.', {
          status: 503,
          headers: { 'Content-Type': 'text/plain; charset=utf-8' },
        });
      })
  );
});
