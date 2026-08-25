const CACHE_NAME = 'swiftcore-v1';
const OFFLINE_URL = '/offline';

const PRECACHE_ASSETS = [
  '/',
  '/offline',
  '/manifest.json',
  '/icons/icon-192.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE_ASSETS))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const { request } = event;

  // Chat data must always be fresh — never intercept API calls or the
  // WebSocket connection. Only the static app shell gets cached.
  if (request.url.includes('/api/') || request.url.includes('/socket.io/')) {
    return;
  }

  // Page navigations: try the network first (so logged-in users always
  // see current data), fall back to the offline page only if the
  // network is genuinely unreachable.
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).catch(() => caches.match(OFFLINE_URL))
    );
    return;
  }

  // Static assets (JS/CSS/images): cache-first for speed, falling back
  // to the network for anything not yet cached.
  event.respondWith(
    caches.match(request).then((cached) => cached || fetch(request))
  );
});
