const CACHE_NAME = 'mathhub-static-v1';
const STATIC_PREFIXES = ['/_next/static/', '/icon-192.png', '/icon-512.png', '/favicon.ico'];

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/')) return;

  // Иммутабельная статика Next.js и иконки — cache-first
  const isStaticAsset = STATIC_PREFIXES.some((prefix) =>
    url.pathname.startsWith(prefix)
  );
  if (isStaticAsset) {
    event.respondWith(
      caches.open(CACHE_NAME).then(async (cache) => {
        const cached = await cache.match(req);
        if (cached) return cached;
        const fresh = await fetch(req);
        if (fresh.ok && fresh.type === 'basic') {
          cache.put(req, fresh.clone());
        }
        return fresh;
      })
    );
    return;
  }

  // Навигационные запросы — network-first с откатом к кэшу при плохом Wi-Fi
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (
            res.ok &&
            res.type === 'basic' &&
            !url.pathname.startsWith('/teacher') &&
            !url.pathname.startsWith('/login')
          ) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
          }
          return res;
        })
        .catch(async () => {
          const cached = await caches.match(req);
          if (cached) return cached;
          return new Response(
            '<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>MathHub — нет сети</title><body style="font-family:system-ui,sans-serif;display:flex;min-height:100vh;align-items:center;justify-content:center;padding:24px;background:#f8fafc;color:#0f172a;text-align:center"><div><div style="font-size:42px">📡</div><h1 style="font-size:20px;margin:12px 0 8px">Нет подключения к интернету</h1><p style="font-size:14px;color:#475569;margin:0 0 16px">Проверь Wi-Fi и нажми «Обновить».</p><button onclick="location.reload()" style="padding:10px 18px;border-radius:12px;border:none;background:#4f46e5;color:#fff;font-weight:700;cursor:pointer">Обновить</button></div></body></html>',
            { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } }
          );
        })
    );
  }
});