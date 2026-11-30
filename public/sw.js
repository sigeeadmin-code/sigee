/* SIGEE Service Worker · Web Push
 * Versión: 2026-11-30
 * Maneja notificaciones push del navegador y el clic para abrir la app.
 */

const CACHE_NAME = 'sigee-sw-v1';

self.addEventListener('install', (event) => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

// Recibe el push del servidor
self.addEventListener('push', (event) => {
  let data = { titulo: 'SIGEE', cuerpo: 'Tienes una nueva notificación', url: '/' };
  try {
    if (event.data) {
      const parsed = event.data.json();
      data = { ...data, ...parsed };
    }
  } catch {
    try {
      data.cuerpo = event.data ? event.data.text() : data.cuerpo;
    } catch { /* texto vacío */ }
  }

  const options = {
    body: data.cuerpo || data.body || '',
    icon: data.icon || '/icon-192.png',
    badge: data.badge || '/icon-96.png',
    tag: data.tag || 'sigee-notif',
    renotify: true,
    data: {
      url: data.url || data.link || '/',
      notifId: data.notifId || null
    },
    requireInteraction: data.requireInteraction === true,
    actions: data.actions || []
  };

  event.waitUntil(
    self.registration.showNotification(data.titulo || data.title || 'SIGEE', options)
  );
});

// Al hacer clic en la notificación
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = (event.notification.data && event.notification.data.url) || '/';
  const target = new URL(url, self.location.origin).href;

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if (client.url.startsWith(self.location.origin) && 'focus' in client) {
          client.navigate(target);
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(target);
      }
    })
  );
});
