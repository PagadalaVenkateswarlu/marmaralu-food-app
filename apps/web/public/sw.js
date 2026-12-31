/* global self,caches,URL,fetch */
const CACHE_NAME = 'marmaralu-public-v1';
const PUBLIC_SHELL = ['/offline', '/manifest.webmanifest', '/icons/icon-192.svg', '/icons/icon-512.svg'];
const PRIVATE_PREFIXES = [
  '/auth',
  '/account',
  '/orders',
  '/owner',
  '/staff',
  '/connect',
  '/onboarding',
  '/settings',
  '/api',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(PUBLIC_SHELL)),
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))),
    ),
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (PRIVATE_PREFIXES.some((prefix) => url.pathname === prefix || url.pathname.startsWith(`${prefix}/`))) {
    return;
  }

  if (url.pathname.startsWith('/_next/static/') || url.pathname.startsWith('/icons/')) {
    event.respondWith(
      caches.match(request).then((cached) =>
        cached || fetch(request).then((response) => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return response;
        }),
      ),
    );
    return;
  }

  if (request.mode === 'navigate') {
    if (url.pathname !== '/' && url.pathname !== '/products' && !url.pathname.startsWith('/products/')) {
      return;
    }
    event.respondWith(
      fetch(request).then((response) => response).catch(() =>
        caches.match('/offline'),
      ),
    );
  }
});
