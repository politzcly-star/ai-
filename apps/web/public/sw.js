// PWA Service Worker for Taolong
const CACHE_NAME = 'taolong-v4';
const CACHE_PREFIX = 'taolong-';
const OFFLINE_URL = '/offline.html';

// Resources to cache immediately on install
const PRECACHE_RESOURCES = [
  '/',
  '/offline.html',
  '/manifest.json',
  '/icon-192.svg',
  '/icon-512.svg',
  '/apple-touch-icon.png',
  '/maskable-icon.svg',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(PRECACHE_RESOURCES);
    }).then(() => {
      return self.skipWaiting();
    })
  );
});

// Activate event - clean up only prior application caches. Other service
// workers (including notifications) may own caches in this origin.
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames
          .filter((name) => name.startsWith(CACHE_PREFIX) && name !== CACHE_NAME)
          .map((name) => caches.delete(name))
      );
    }).then(() => {
      return self.clients.claim();
    })
  );
});

function cacheSuccessfulResponse(request, response) {
  if (response.ok) {
    const responseForCache = response.clone();
    // A cache write is an offline optimization, not part of serving a fresh
    // response. A quota/storage failure must not turn into a stale fallback.
    caches.open(CACHE_NAME)
      .then((cache) => cache.put(request, responseForCache))
      .catch(() => { /* cache failures are non-fatal */ });
  }
  return response;
}

function networkFirst(request, fallback) {
  return fetch(request)
    .then((response) => cacheSuccessfulResponse(request, response))
    .catch(() => {
      return caches.open(CACHE_NAME).then((cache) => cache.match(request)).then((cached) => {
        return cached || fallback();
      });
    });
}

function isStaticAsset(url) {
  return url.pathname.startsWith('/_next/') ||
    /\.(?:js|css|png|jpg|jpeg|gif|svg|ico|woff2?|ttf|eot|webp)$/.test(url.pathname);
}

// Fetch event - always prefer the current network response for app pages and
// bundles. Cached application resources are offline fallbacks only.
self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // Skip non-GET requests
  if (request.method !== 'GET') {
    return;
  }

  // Only own same-origin requests. Do not cache authenticated API responses.
  if (url.origin !== self.location.origin || url.pathname.startsWith('/api/')) {
    return;
  }

  if (request.mode === 'navigate') {
    event.respondWith(networkFirst(request, () => {
      return caches.open(CACHE_NAME).then((cache) => cache.match(OFFLINE_URL));
    }));
    return;
  }

  if (isStaticAsset(url)) {
    event.respondWith(networkFirst(request, () => Promise.reject(new Error('Network error'))));
  }
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

function pushPayload(event) {
  if (!event.data) return {};
  try {
    const payload = event.data.json();
    return payload && typeof payload === 'object' ? payload : {};
  } catch {
    return {};
  }
}

function notificationTargetUrl(data) {
  const requestedUrl = data && typeof data.url === 'string' ? data.url : '/';
  try {
    const targetUrl = new URL(requestedUrl, self.location.origin);
    return targetUrl.origin === self.location.origin ? targetUrl.href : self.location.origin;
  } catch {
    return self.location.origin;
  }
}

// Handle push notifications from the same root-scope worker as the PWA.
self.addEventListener('push', (event) => {
  const payload = pushPayload(event);
  const data = payload.data && typeof payload.data === 'object' ? payload.data : {};
  const title = typeof payload.title === 'string' && payload.title ? payload.title : '\u6dd8\u9f99';
  const body = typeof payload.body === 'string' && payload.body ? payload.body : 'New notification';

  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      icon: '/icon-192.svg',
      badge: '/icon-192.svg',
      data,
    })
  );
});

// Open or focus only a same-origin destination from notification data.
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = notificationTargetUrl(event.notification.data);
  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        try {
          if (new URL(client.url).origin === self.location.origin) {
            if ('navigate' in client) {
              return client.navigate(targetUrl).catch(() => client.focus());
            }
            return client.focus();
          }
        } catch {
          // Ignore malformed client URLs and open a safe same-origin window.
        }
      }
      if (clients.openWindow) return clients.openWindow(targetUrl);
      return undefined;
    })
  );
});
