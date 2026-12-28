/* Database Orbit Support Desk — Service Worker (Web Push + Mobile PWA) */
const STATIC_CACHE = 'orbit-support-pwa-v1';
const STATIC_ASSETS = [
  '/admin-support-manifest.webmanifest',
  '/pwa/icon-192.png',
  '/pwa/icon-512.png',
  '/pwa/badge-72.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(STATIC_CACHE)
      .then((cache) => cache.addAll(STATIC_ASSETS))
      .catch(() => {})
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith('orbit-support-pwa-') && key !== STATIC_CACHE)
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

// Network-first fetch handler (never caches authenticated API calls; caches static PWA icons/manifest for reliability)
self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/pwa/') || url.pathname === '/admin-support-manifest.webmanifest') {
    event.respondWith(
      caches.match(req).then((cached) => cached || fetch(req).then((res) => {
        if (res && res.ok) {
          const clone = res.clone();
          caches.open(STATIC_CACHE).then((c) => c.put(req, clone)).catch(() => {});
        }
        return res;
      })),
    );
  }
});

// Receive real Web Push notifications (works even when the phone screen is locked or app is closed)
self.addEventListener('push', (event) => {
  let payload = {
    title: 'Orbit Support Desk',
    body: 'New customer support message received.',
    url: '/admin/support',
    tag: 'orbit-support',
    unreadCount: undefined,
  };

  if (event.data) {
    try {
      const parsed = event.data.json();
      payload = { ...payload, ...parsed };
    } catch {
      const text = event.data.text();
      if (text) payload.body = text;
    }
  }

  const options = {
    body: payload.body,
    icon: '/pwa/icon-192.png',
    badge: '/pwa/badge-72.png',
    tag: payload.tag || 'orbit-support',
    renotify: true,
    requireInteraction: false,
    vibrate: [180, 90, 180],
    timestamp: payload.timestamp || Date.now(),
    data: {
      url: payload.url || '/admin/support',
      type: payload.type || 'admin.support',
    },
  };

  const work = async () => {
    await self.registration.showNotification(payload.title || 'Orbit Support Desk', options);

    // Update home-screen icon badge on supported Android/iOS/Desktop devices
    if (typeof self.navigator !== 'undefined' && typeof self.navigator.setAppBadge === 'function') {
      if (typeof payload.unreadCount === 'number' && payload.unreadCount > 0) {
        await self.navigator.setAppBadge(payload.unreadCount).catch(() => {});
      }
    }

    // Also notify any open Support Desk tab/PWA to immediately refresh its live inbox
    const clientList = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const client of clientList) {
      client.postMessage({
        type: 'ORBIT_PUSH_RECEIVED',
        payload,
      });
    }
  };

  event.waitUntil(work());
});

// Tapping the phone notification opens or focuses the Support Desk PWA straight on that ticket/chat
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetPath = (event.notification.data && event.notification.data.url) || '/admin/support';
  const targetUrl = new URL(targetPath, self.location.origin).href;

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async (clientList) => {
      for (const client of clientList) {
        try {
          const clientUrl = new URL(client.url);
          if (clientUrl.origin === self.location.origin && clientUrl.pathname.startsWith('/admin/support')) {
            await client.focus();
            client.postMessage({ type: 'ORBIT_OPEN_URL', url: targetPath });
            return;
          }
        } catch {
          // Ignore malformed URLs
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
    }),
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'CLEAR_BADGE') {
    if (typeof self.navigator !== 'undefined' && typeof self.navigator.clearAppBadge === 'function') {
      self.navigator.clearAppBadge().catch(() => {});
    }
  }
});
