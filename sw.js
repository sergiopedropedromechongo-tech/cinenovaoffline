/* ───────────────────────────────────────────────────
   Ultra Cine — Service Worker
   Estratégia: Cache First para assets estáticos,
               Network First para filmes.json
─────────────────────────────────────────────────── */
const CACHE_NAME   = 'ultracine-v1';
const CACHE_FIRST  = [
  '/',
  '/index.html',
  '/page.html',
  '/manifest.json',
  '/icon-192.png',
  '/icon-512.png',
];

// ── Install: pré-cacheia assets estáticos ─────────
self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(CACHE_FIRST))
      .then(() => self.skipWaiting())
  );
});

// ── Activate: limpa caches antigos ───────────────
self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys().then(keys =>
      Promise.all(
        keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k))
      )
    ).then(() => self.clients.claim())
  );
});

// ── Fetch ─────────────────────────────────────────
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);

  // filmes.json → Network First (catálogo sempre fresco)
  if (url.pathname.endsWith('filmes.json')) {
    e.respondWith(
      fetch(e.request)
        .then(res => {
          const clone = res.clone();
          caches.open(CACHE_NAME).then(c => c.put(e.request, clone));
          return res;
        })
        .catch(() => caches.match(e.request))
    );
    return;
  }

  // Tudo mais → Cache First
  e.respondWith(
    caches.match(e.request).then(cached => {
      if (cached) return cached;
      return fetch(e.request).then(res => {
        // Só cacheia respostas de mesmo origin e estáticas
        if (res.ok && url.origin === self.location.origin) {
          const clone = res.clone();
          caches.open(CACHE_NAME).then(c => c.put(e.request, clone));
        }
        return res;
      });
    })
  );
});
