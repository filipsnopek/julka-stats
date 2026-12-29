/* Service worker: only speeds up the icons (ms/*).
 * Icons are served instantly from a local cache and refreshed in the background
 * (stale-while-revalidate), so a changed icon shows up on the next visit.
 * Everything else (index.html, app.js, API) goes straight to the network, untouched.
 * To remove it later: ship a sw.js that calls self.registration.unregister(). */
const CACHE = 'icons-v1';

self.addEventListener('install', () => self.skipWaiting());

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== CACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const u = new URL(req.url);
  if (u.origin !== self.location.origin || !/\/ms\/[^/]+\.(webp|png)$/.test(u.pathname)) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const hit = await cache.match(req);
    const fresh = fetch(req).then(r => { if (r.ok) void cache.put(req, r.clone()); return r; }).catch(() => hit);
    if (hit) { e.waitUntil(fresh.catch(() => undefined)); return hit; }
    return fresh;
  })());
});
