const CACHE_NAME = 'power-plus-static-v9';
const APP_SHELL = [
  './',
  './index.html',
  './styles.css',
  './app.js',
  './supabase-config.js',
  './manifest.webmanifest',
  './pfl-logo-original.png',
  './assets/tournaments/monday-night.png',
  './assets/tournaments/respect-thursday.png',
  './assets/tournaments/thunder-thursday.png',
  './assets/tournaments/saturday-showtime.png',
  './icon-192.png',
  './icon-512.png',
  './apple-touch-icon.png',
  './favicon-32.png',
  './favicon.ico'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(APP_SHELL))
      .then(() => undefined)
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys
          .filter((key) => key.startsWith('power-plus-static-') && key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Never cache local administration pages or their scripts.
  if (/\/(admin\.html|admin\.js|reset-password\.html)$/.test(url.pathname)) return;

  // Network-first for every public same-origin GET resource. This makes
  // updated HTML, CSS, JavaScript, icons and manifest available on next fetch.
  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response && response.ok && response.type === 'basic') {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
        }
        return response;
      })
      .catch(() => caches.match(request).then((cached) => {
        if (cached) return cached;
        if (request.mode === 'navigate') return caches.match('./index.html');
        return Response.error();
      }))
  );
});


// La nueva versión espera a que el usuario pulse ACTUALIZAR APP.
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'POWER_PLUS_SKIP_WAITING') {
    self.skipWaiting();
  }
});
