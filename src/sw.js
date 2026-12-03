/* 捏橘子 PWA — offline first for the single-file game. */
const CACHE = 'niejuzi-pwa-v1.4.1-1';
const SCOPE = new URL('./', self.registration.scope).href;
const INDEX = new URL('./index.html', SCOPE).href;
const CORE = [
  SCOPE,
  INDEX,
  new URL('./manifest.webmanifest', SCOPE).href,
  new URL('./assets/icons/icon-192.png', SCOPE).href,
  new URL('./assets/icons/icon-512.png', SCOPE).href,
  new URL('./assets/icons/apple-touch-icon.png', SCOPE).href
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => cache.addAll(CORE))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((key) => key.startsWith('niejuzi-pwa-') && key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response && response.ok) {
            const copy = response.clone();
            caches.open(CACHE).then((cache) => cache.put(INDEX, copy));
          }
          return response;
        })
        .catch(() => caches.match(INDEX).then((cached) => cached || caches.match(SCOPE)))
    );
    return;
  }

  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) return cached;
      return fetch(request).then((response) => {
        if (response && response.ok) {
          const copy = response.clone();
          caches.open(CACHE).then((cache) => cache.put(request, copy));
        }
        return response;
      });
    })
  );
});
