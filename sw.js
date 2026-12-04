// ============================================================
// TADASHI LifeOS — High-Performance Service Worker
// Network-first for HTML, Cache-first for versioned assets
// ============================================================

const BUILD_ID = '__BUILD_ID__';
const CACHE_NAME = `tadashi-shell-${BUILD_ID}-v5.24`;

const PRECACHE_ASSETS = [
  './',
  './index.html',
  './css/tailwind.css',
  './js/data.js',
  './js/db.js',
  './js/utils.js',
  './js/assistant/local-command-engine.js',
  './js/lib/ai.js',
  './js/lib/voice.js',
  './js/domain-pages.js',
  './js/assistant/reactor-ui.js',
  './js/assistant/ai-router.js',
  './js/assistant/scheduler.js',
  './js/assistant/sync-engine.js',
  './js/assistant/memory.js',
  './js/assistant/skill-runtime.js',
  './js/assistant/tool-registry.js',
  './js/assistant/connectors.js',
  './js/assistant/pc-vault.js',
  './js/assistant/update-engine.js',
  './manifest.json',
  './assets/icon-192.png',
  './assets/icon-512.png',
  './favicon.svg',
  './favicon.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(PRECACHE_ASSETS).catch((err) => {
        console.warn('TADASHI SW: precache warning', err);
      });
    })
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))
      );
    })
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);

  // Pass-through for AI / gateway / backend / local Ollama & Whisper endpoints
  if (
    url.pathname.startsWith('/api/') ||
    url.pathname.includes('/v1/') ||
    url.pathname.includes('/sync/') ||
    url.pathname.includes('/auth/') ||
    url.pathname === '/health' ||
    url.hostname.includes('googleapis.com') ||
    url.port === '11434' ||
    url.port === '11435'
  ) {
    return;
  }

  // Only handle same-origin assets & app shell offline
  if (url.origin !== self.location.origin) {
    return;
  }

  // Navigation and HTML documents: honor live patches, else network-first with offline cache fallback
  if (event.request.mode === 'navigate' || url.pathname.endsWith('.html') || url.pathname === '/') {
    event.respondWith(
      caches.match(event.request, { ignoreSearch: true }).then((cached) => {
        if (cached && cached.headers.get('X-Tadashi-Live-Patch')) {
          return cached;
        }
        return fetch(event.request)
          .then((response) => {
            if (response && response.status === 200) {
              const clone = response.clone();
              caches.open(CACHE_NAME).then((cache) => cache.put(url.pathname === '/' ? './index.html' : url.pathname, clone));
            }
            return response;
          })
          .catch(() => {
            return cached || caches.match('./index.html', { ignoreSearch: true });
          });
      })
    );
    return;
  }

  // Static assets: honor Update Center live patches first, else network-first with offline cache fallback
  event.respondWith(
    caches.match(event.request, { ignoreSearch: true }).then((cachedResponse) => {
      if (cachedResponse && cachedResponse.headers.get('X-Tadashi-Live-Patch')) {
        return cachedResponse;
      }

      return fetch(event.request).then((response) => {
        if (response && response.status === 200 && response.type === 'basic') {
          const clone = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(url.pathname, clone));
        }
        return response;
      }).catch(() => cachedResponse);
    })
  );
});

self.addEventListener('message', (event) => {
  if (!event.data) return;
  if (event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

// Push notification event listener
self.addEventListener('push', (event) => {
  let data = { title: 'TADASHI Notification', body: 'New LifeOS update.' };
  try {
    data = event.data ? event.data.json() : data;
  } catch (e) { }

  event.waitUntil(
    self.registration.showNotification(data.title, {
      body: data.body,
      icon: 'assets/icon-192.png',
      badge: 'assets/icon-192.png'
    })
  );
});
