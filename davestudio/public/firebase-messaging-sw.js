// Service worker de DAVESTUDIO: notificaciones (Firebase Cloud Messaging) y copia sin conexión.
importScripts('/config.js');
importScripts('https://www.gstatic.com/firebasejs/10.12.2/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/10.12.2/firebase-messaging-compat.js');

const CACHE = 'davestudio-v2';
const cfg = self.DS_CONFIG && self.DS_CONFIG.firebase;
if (cfg && cfg.apiKey) {
  firebase.initializeApp(cfg);
  const messaging = firebase.messaging();
  // Mensajes con solo "data": los mostramos nosotros.
  messaging.onBackgroundMessage(p => {
    if (p.notification) return; // los que traen "notification" ya los muestra el navegador
    const d = p.data || {};
    self.registration.showNotification(d.titulo || 'DAVESTUDIO', {
      body: d.texto || '', icon: '/iconos/edificio-192.png', badge: '/iconos/edificio-192.png',
      data: { url: d.url || '/' }
    });
  });
}

self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = (e.notification.data && (e.notification.data.url || (e.notification.data.FCM_MSG && e.notification.data.FCM_MSG.data && e.notification.data.FCM_MSG.data.url))) || '/';
  e.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then(ws => {
    for (const w of ws) if ('focus' in w) { w.navigate(url).catch(() => {}); return w.focus(); }
    return clients.openWindow(url);
  }));
});

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())
));
self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET' || new URL(r.url).origin !== location.origin) return;
  if (new URL(r.url).pathname.startsWith('/__/')) return; // rutas internas de Firebase (login)
  e.respondWith(fetch(r, { cache: 'no-cache' }).then(res => { const c = res.clone(); caches.open(CACHE).then(x => x.put(r, c)); return res; }).catch(() => caches.match(r)));
});
