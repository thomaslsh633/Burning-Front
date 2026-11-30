// Service worker (D3-5, PWA): the game plays offline. Network first, so a new version shows as soon as it is online;
// every same-origin file fetched is kept, and used when the network is not there.
const CACHE = 'burning-front';

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== self.location.origin) return;
  e.respondWith(fetch(e.request).then(res => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
    return res;
  }).catch(() => caches.match(e.request, { ignoreSearch: url.pathname.endsWith('.html') }).then(r => r ?? Response.error())));
});
