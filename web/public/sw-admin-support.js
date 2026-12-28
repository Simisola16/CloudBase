/* Orbit — Service Worker (Web Push + Mobile PWA) */
const STATIC_CACHE = 'orbit-support-pwa-v3';
const STATIC_ASSETS = [
  '/admin-support-manifest.webmanifest',
  '/pwa/icon-192.png',
  '/pwa/icon-512.png',
  '/pwa/badge-72.png',
];

const OFFLINE_HTML = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover" />
  <meta name="theme-color" content="#08111F" />
  <title>Orbit — Offline</title>
  <style>
    body{margin:0;min-height:100dvh;display:flex;align-items:center;justify-content:center;background:#08111F;color:#fff;font-family:system-ui,-apple-system,sans-serif;padding:24px;text-align:center}
    .card{max-width:340px;background:#0F1E36;border:1px solid #24344B;border-radius:16px;padding:28px 22px}
    h1{margin:0 0 8px;font-size:18px}
    p{margin:0 0 18px;font-size:13px;color:#A8B3C5;line-height:1.5}
    button{background:#3978F6;color:#fff;border:0;border-radius:10px;padding:10px 18px;font-weight:600;font-size:13px;cursor:pointer}
  </style>
</head>
<body>
  <div class="card">
    <h1>Orbit is Offline</h1>
    <p>Reconnect to the internet to load live client chats and support tickets.</p>
    <button onclick="location.reload()">Try Again</button>
  </div>
</body>
</html>`;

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

// Network-first navigation handler for /admin/* (satisfies Chrome PWA installability) + static icon caching
self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  if (req.mode === 'navigate' && url.pathname.startsWith('/admin')) {
    event.respondWith(
      fetch(req).catch(
        () =>
          new Response(OFFLINE_HTML, {
            status: 503,
            headers: { 'Content-Type': 'text/html; charset=utf-8' },
          }),
      ),
    );
    return;
  }

  if (url.pathname.startsWith('/pwa/') || url.pathname === '/admin-support-manifest.webmanifest') {
    event.respondWith(
      caches.match(req).then(
        (cached) =>
          cached ||
          fetch(req).then((res) => {
            if (res && res.ok) {
              const clone = res.clone();
              caches
                .open(STATIC_CACHE)
                .then((c) => c.put(req, clone))
                .catch(() => {});
            }
            return res;
          }),
      ),
    );
  }
});

// Receive real Web Push notifications (works even when the phone screen is locked or app is closed)
self.addEventListener('push', (event) => {
  let payload = {
    title: 'Orbit',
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
    await self.registration.showNotification(payload.title || 'Orbit', options);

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
