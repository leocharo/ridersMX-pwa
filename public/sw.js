/* Service worker de RidersMX (PWA).
 * - Precarga el "shell" (index, manifiesto, iconos) para abrir sin conexión.
 * - Navegación: red primero; sin red, responde con el index cacheado.
 * - Archivos estáticos propios (JS/CSS/fuentes/imágenes): caché primero.
 * - Peticiones a otros dominios (Supabase, Gemini, EmailJS) no se cachean.
 */
const VERSION = 'ridersmx-v11';
const SHELL = [
  '/',
  '/index.html',
  '/manifest.json',
  '/favicon.ico',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/icons/maskable-192.png',
  '/icons/maskable-512.png',
  '/icons/apple-touch-icon.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(VERSION).then((cache) => cache.addAll(SHELL)));
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          const copia = response.clone();
          caches.open(VERSION).then((cache) => cache.put('/index.html', copia));
          return response;
        })
        .catch(() => caches.match('/index.html')),
    );
    return;
  }

  event.respondWith(
    caches.match(request).then(
      (cached) =>
        cached ||
        fetch(request).then((response) => {
          if (response.ok) {
            const copia = response.clone();
            caches.open(VERSION).then((cache) => cache.put(request, copia));
          }
          return response;
        }),
    ),
  );
});

// Al tocar una notificación, enfoca la PWA abierta o la abre.
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
      const abierta = clients.find((c) => 'focus' in c);
      return abierta ? abierta.focus() : self.clients.openWindow('/');
    }),
  );
});
