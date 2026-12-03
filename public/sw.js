// Service worker van Weekmand: houdt een kopie van de app en de prijsdata bij,
// zodat je je lijst ook zonder internet kunt gebruiken.
//
// Strategie:
// - App-pagina en prijsdata: eerst internet proberen (nieuwste versie), anders de kopie.
// - Bestanden in /assets/ (namen met een hash, veranderen nooit): eerst de kopie.
// - Andere websites (OpenStreetMap): niet aanraken.

const VERSION = 'weekmand-v2'; // ophogen bij grote wijzigingen: oude opslag wordt dan opgeruimd

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(VERSION);
      // De pagina ophalen en de bestanden waar hij naar verwijst meteen bewaren.
      const res = await fetch('./', { cache: 'no-cache' });
      const html = await res.clone().text();
      await cache.put('./', res);
      const assets = [...html.matchAll(/(?:src|href)="(\.\/[^"]+)"/g)].map((m) => m[1]);
      await cache.addAll([...new Set([...assets, './data/meta.json'])]).catch(() => {});
    })(),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys()) if (key !== VERSION) await caches.delete(key);
      await self.clients.claim();
    })(),
  );
});

self.addEventListener('message', (event) => {
  if (event.data === 'skipWaiting') self.skipWaiting();
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;

  if (req.mode === 'navigate') {
    event.respondWith(networkFirst(req, './'));
  } else if (url.pathname.includes('/assets/')) {
    event.respondWith(cacheFirst(req));
  } else {
    event.respondWith(networkFirst(req));
  }
});

async function networkFirst(req, cacheKey = req) {
  const cache = await caches.open(VERSION);
  try {
    const res = await fetch(req);
    if (res.ok) cache.put(cacheKey, res.clone());
    return res;
  } catch {
    const cached = (await cache.match(cacheKey, { ignoreSearch: true })) ?? (await cache.match(req, { ignoreSearch: true }));
    return cached ?? new Response('Offline en nog niet eerder geladen.', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
  }
}

async function cacheFirst(req) {
  const cache = await caches.open(VERSION);
  const cached = await cache.match(req);
  if (cached) return cached;
  const res = await fetch(req);
  if (res.ok) cache.put(req, res.clone());
  return res;
}
