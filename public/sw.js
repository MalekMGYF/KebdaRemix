const CACHE_NAME = 'kebda-master-offline-v3';
const CORE_SHELL = [
  './',
  './index.html',
  './manifest.webmanifest',
  './pwa-192x192.png',
  './pwa-512x512.png',
  './pwa-maskable-512x512.png',
  './apple-touch-icon.png',
  './app-icon.png',
  './app-icon.svg',
];

async function matchFromCache(cache, request) {
  return (
    (await cache.match(request, { ignoreVary: true })) ||
    (await cache.match(request.url, { ignoreVary: true })) ||
    (await cache.match(request, { ignoreSearch: true, ignoreVary: true })) ||
    (await cache.match(request.url, { ignoreSearch: true, ignoreVary: true }))
  );
}

async function cacheUrlsSafely(cache, urls) {
  const unique = Array.from(new Set(urls.filter((u) => typeof u === 'string' && u.length > 0)));
  const batchSize = 6;
  for (let i = 0; i < unique.length; i += batchSize) {
    const batch = unique.slice(i, i + batchSize);
    await Promise.allSettled(
      batch.map(async (url) => {
        try {
          const resolvedUrl = new URL(url, self.location.href).href;
          const res = await fetch(resolvedUrl, { cache: 'reload' });
          if (res && res.ok) {
            await cache.put(resolvedUrl, res.clone());
          }
        } catch {
          // Ignore single optional miss during install so core app shell always succeeds
        }
      }),
    );
  }
}

async function precacheFromManifest() {
  const cache = await caches.open(CACHE_NAME);
  let urls = [...CORE_SHELL];
  try {
    const res = await fetch('./offline-precache.json', { cache: 'no-store' });
    if (res && res.ok) {
      const data = await res.json();
      if (Array.isArray(data?.coreUrls) && data.coreUrls.length > 0) {
        urls = [...CORE_SHELL, ...data.coreUrls];
      }
      await cache.put('./offline-precache.json', new Response(JSON.stringify(data), {
        headers: { 'Content-Type': 'application/json' },
      }));
    }
  } catch {
    // Fallback to CORE_SHELL when manifest JSON is unreachable
  }
  await cacheUrlsSafely(cache, urls);
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    precacheFromManifest().then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return;

  const isNavigation = request.mode === 'navigate' || url.pathname.endsWith('.html');

  // Navigation requests: Network-First with full offline index.html fallback (even with ?story=1 or ?autostart=1)
  if (isNavigation) {
    event.respondWith(
      caches.open(CACHE_NAME).then(async (cache) => {
        try {
          const fresh = await fetch(request);
          if (fresh && fresh.ok) {
            cache.put(url.href, fresh.clone()).catch(() => {});
            cache.put(new URL('./index.html', self.location.href).href, fresh.clone()).catch(() => {});
          }
          return fresh;
        } catch {
          return (
            (await matchFromCache(cache, request)) ||
            (await cache.match(new URL('./index.html', self.location.href).href, { ignoreVary: true })) ||
            (await cache.match(new URL('./', self.location.href).href, { ignoreVary: true })) ||
            Response.error()
          );
        }
      }),
    );
    return;
  }

  // Fonts, 3D GLBs, Audio MP3s, Icons, Manifest & Content-Hashed Vite Assets: Cache-First 100% offline
  const isImmutableAsset =
    url.pathname.includes('/assets/') ||
    url.pathname.endsWith('.woff2') ||
    url.pathname.endsWith('.woff') ||
    url.pathname.endsWith('.ttf') ||
    url.pathname.endsWith('.glb') ||
    url.pathname.endsWith('.mp3') ||
    url.pathname.endsWith('.wav') ||
    url.pathname.endsWith('.png') ||
    url.pathname.endsWith('.svg') ||
    url.pathname.endsWith('.ico') ||
    url.pathname.endsWith('.webmanifest');

  if (isImmutableAsset) {
    event.respondWith(
      caches.open(CACHE_NAME).then(async (cache) => {
        const cached = await matchFromCache(cache, request);
        if (cached) return cached;
        try {
          const fresh = await fetch(request);
          if (fresh && fresh.ok) {
            const ct = (fresh.headers.get('content-type') || '').toLowerCase();
            if (!ct.includes('text/html')) {
              cache.put(url.href, fresh.clone()).catch(() => {});
            }
          }
          return fresh;
        } catch {
          return cached || Response.error();
        }
      }),
    );
    return;
  }

  // Non-hashed JS, CSS, JSON & Vite dev deps: Network-First when online, instant Cache fallback offline
  const isCodeOrData =
    url.pathname === '/' ||
    url.pathname.includes('/src/') ||
    url.pathname.includes('/node_modules/') ||
    url.pathname.endsWith('.js') ||
    url.pathname.endsWith('.mjs') ||
    url.pathname.endsWith('.ts') ||
    url.pathname.endsWith('.tsx') ||
    url.pathname.endsWith('.css') ||
    url.pathname.endsWith('.json');

  if (!isCodeOrData) return;

  event.respondWith(
    caches.open(CACHE_NAME).then(async (cache) => {
      try {
        const fresh = await fetch(request);
        if (fresh && fresh.ok) {
          cache.put(url.href, fresh.clone()).catch(() => {});
        }
        return fresh;
      } catch {
        const cached = await matchFromCache(cache, request);
        return cached || Response.error();
      }
    }),
  );
});
