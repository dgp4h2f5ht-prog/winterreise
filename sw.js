// Winterreise: Service Worker. Holt die Seite immer frisch, faellt offline auf den letzten Stand zurueck.
const CACHE = 'tuer-v1';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())
));
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(res => {
    if (res.status === 200) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)).catch(() => {}); }
    return res;
  }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
self.addEventListener('push', e => {
  let msg = { title: 'Acht Türchen', body: 'Ein neues Türchen ist offen.', url: './', tag: 'tuer' };
  try { msg = Object.assign(msg, e.data.json()); } catch {}
  e.waitUntil(self.registration.showNotification(msg.title, {
    body: msg.body, tag: msg.tag, renotify: true, icon: 'icon-192.png', badge: 'icon-192.png', data: { url: msg.url }
  }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const target = new URL(e.notification.data?.url || './', self.registration.scope);
  e.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    for (const c of list) {
      if ('focus' in c) { c.postMessage({ oeffne: target.searchParams.get('tag') }); return c.focus(); }
    }
    return clients.openWindow(target.href);
  }));
});
