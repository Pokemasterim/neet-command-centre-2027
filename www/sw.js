/* NEET Command Centre 2027 — Free Service Worker (Notifications, Web Push, Deep-Links & PWA Shell) */
const SW_CACHE = 'neet-cmd-shell-v210-b2';
const SHELL_ASSETS = ['./index.html', './manifest.json', './icon-192.png', './icon-512.png', './apple-touch-icon.png'];

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(SW_CACHE).then((cache) => cache.addAll(SHELL_ASSETS).catch(() => {})).catch(() => {})
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== SW_CACHE).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;
  const isNav = event.request.mode === 'navigate' || url.pathname.endsWith('/') || url.pathname.endsWith('.html');
  const netPromise = isNav
    ? fetch(event.request.url, { cache: 'no-cache', redirect: 'follow' })
    : fetch(event.request);
  event.respondWith(
    netPromise.then((res) => {
      if (res && res.ok && isNav) {
        const copy = res.clone();
        caches.open(SW_CACHE).then((c) => c.put('./index.html', copy).catch(() => {})).catch(() => {});
      }
      return res;
    }).catch(() => {
      if (isNav) return caches.match('./index.html').then((r) => r || Response.error());
      return caches.match(event.request, { ignoreSearch: true }).then((r) => r || Response.error());
    })
  );
});

self.addEventListener('push', (event) => {
  let payload = { title: 'NEET Command Centre 2027', body: 'Time to check your NEET study mission.', targetPage: 'study' };
  try {
    if (event.data) payload = Object.assign(payload, event.data.json());
  } catch (e) {
    if (event.data) payload.body = event.data.text();
  }
  event.waitUntil(
    self.registration.showNotification(payload.title || 'NEET Command Centre 2027', {
      body: payload.body || '',
      icon: './icon-192.png',
      badge: './icon-192.png',
      data: { targetPage: payload.targetPage || 'study' },
      renotify: true,
      tag: payload.tag || ('ncc-push-' + Date.now())
    })
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetPage = (event.notification && event.notification.data && event.notification.data.targetPage) || '';
  const targetUrl = targetPage ? `./index.html#${targetPage}` : './index.html';
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if ('focus' in client) {
          if (targetPage) {
            try { client.postMessage({ type: 'NCC_DEEP_LINK', targetPage }); } catch (e) {}
          }
          return client.focus();
        }
      }
      if (self.clients.openWindow) return self.clients.openWindow(targetUrl);
    })
  );
});
