const STATIC_CACHE = 'mathhub-static-v3';
const PAGE_CACHE = 'mathhub-pages-v3';
const PRECACHE_URLS = ['/simulators', '/today'];
const IS_LOCAL_DEV =
  self.location.hostname === 'localhost' ||
  self.location.hostname === '127.0.0.1';

self.addEventListener('install', (event) => {
  event.waitUntil(
    (IS_LOCAL_DEV
      ? Promise.resolve()
      : caches.open(PAGE_CACHE).then((cache) =>
          Promise.allSettled(
            PRECACHE_URLS.map((url) =>
              cache.add(new Request(url, { cache: 'reload' }))
            )
          )
        )
    ).finally(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => IS_LOCAL_DEV || (k !== STATIC_CACHE && k !== PAGE_CACHE))
            .map((k) => caches.delete(k))
        )
      )
      .then(() => self.clients.claim())
  );
});

function isStaticAsset(pathname) {
  if (IS_LOCAL_DEV) return false;
  return (
    pathname.startsWith('/_next/static/') ||
    pathname.startsWith('/icons/') ||
    /\.(?:css|js|woff2?|ttf|svg|png|jpg|jpeg|webp|ico)$/i.test(pathname)
  );
}

function offlineFallbackHtml() {
  return new Response(
    `<!doctype html>
<html lang="ru">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>MathHub — Офлайн</title>
  <style>
    body{font-family:system-ui,-apple-system,sans-serif;background:#f8fafc;color:#0f172a;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;padding:24px}
    .card{max-width:420px;background:#fff;border:2px solid #e2e8f0;border-radius:24px;padding:28px;text-align:center;box-shadow:0 8px 30px rgba(15,23,42,.06)}
    h1{font-size:20px;margin:0 0 8px}
    p{font-size:14px;color:#475569;line-height:1.5;margin:0 0 18px}
    a,button{display:inline-block;padding:10px 18px;border-radius:14px;font-weight:700;font-size:13px;text-decoration:none;border:0;cursor:pointer;margin:4px}
    .primary{background:#4f46e5;color:#fff}
    .secondary{background:#f1f5f9;color:#334155}
  </style>
</head>
<body>
  <div class="card">
    <div style="font-size:40px;margin-bottom:8px">📡</div>
    <h1>Нет подключения к интернету</h1>
    <p>Ранее открытые страницы и клиентские тренажёры MathHub работают даже без сети.</p>
    <a class="primary" href="/simulators">🎮 Открыть тренажёры</a>
    <button class="secondary" onclick="location.reload()">↻ Повторить</button>
  </div>
</body>
</html>`,
    {
      status: 200,
      headers: { 'Content-Type': 'text/html; charset=utf-8' },
    }
  );
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Никогда не кешируем API, авторизацию и служебные эндпоинты
  if (
    url.pathname.startsWith('/api/') ||
    url.pathname.startsWith('/auth/') ||
    url.pathname.startsWith('/login')
  ) {
    return;
  }

  // Статика: Cache-First с фоновым наполнением
  if (isStaticAsset(url.pathname)) {
    event.respondWith(
      caches.match(request).then((cached) => {
        if (cached) return cached;
        return fetch(request).then((response) => {
          if (response && response.ok && response.type === 'basic') {
            const copy = response.clone();
            caches.open(STATIC_CACHE).then((c) => c.put(request, copy));
          }
          return response;
        });
      })
    );
    return;
  }

  // Навигация по страницам: Network-First с фолбеком в кеш
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response && response.ok && response.type === 'basic') {
            const copy = response.clone();
            caches.open(PAGE_CACHE).then((c) => c.put(request, copy));
          }
          return response;
        })
        .catch(async () => {
          const cached = await caches.match(request);
          if (cached) return cached;
          const sims = await caches.match('/simulators');
          if (sims) return sims;
          return offlineFallbackHtml();
        })
    );
  }
});