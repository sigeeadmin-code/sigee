/* SIGEE Service Worker · Web Push
 * Versión: 2026-12-01 (revisada)
 * Solo muestra notificaciones push y abre la app al tocarlas. No guarda datos en caché.
 */
self.addEventListener('install', () => { self.skipWaiting(); });
self.addEventListener('activate', (event) => { event.waitUntil(self.clients.claim()); });

// Solo rutas internas del sitio: un push nunca puede abrir otro dominio.
function rutaInterna(url) {
  const u = String(url || '/');
  return /^\/(?!\/)/.test(u) && !/[\r\n\\]/.test(u) ? u : '/';
}

self.addEventListener('push', (event) => {
  let data = { titulo: 'SIGEE', cuerpo: 'Tienes una nueva notificación', url: '/' };
  try {
    if (event.data) data = { ...data, ...event.data.json() };
  } catch {
    try { data.cuerpo = event.data ? event.data.text() : data.cuerpo; } catch { /* sin texto */ }
  }
  const options = {
    body: String(data.cuerpo || data.body || '').slice(0, 300),
    icon: '/icons/icon-192.png',
    badge: '/icons/badge-96.png',
    tag: String(data.tag || 'sigee-notif'),
    renotify: true,   // si cambia el estado de la misma falta (ausente → atraso), vuelve a avisar
    data: { url: rutaInterna(data.url || data.link) }
  };
  event.waitUntil(self.registration.showNotification(String(data.titulo || data.title || 'SIGEE').slice(0, 120), options));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const target = new URL(rutaInterna(event.notification.data && event.notification.data.url), self.location.origin).href;
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((lista) => {
      for (const c of lista) {
        if (c.url.startsWith(self.location.origin) && 'focus' in c) { c.navigate(target); return c.focus(); }
      }
      return self.clients.openWindow ? self.clients.openWindow(target) : undefined;
    })
  );
});
