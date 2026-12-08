# Push en tiempo real — estado SIGEE

## Ya está en producción (main)

| Pieza | Estado |
|-------|--------|
| Web Push (VAPID) | Sí |
| Service Worker `public/sw.js` | Sí |
| Panel Activar en Configuración / Mi ficha | Sí |
| Envío al guardar **falta/atraso** | Sí (`notificacionesAsistencia` ← `asistencia` route) |
| In-app + correo (paralelo) | Sí |
| FCM nativo Android/iOS | **No** (tabla lo prevé; sin app nativa) |

Flujo actual (tiempo real):

1. Representante activa push en el navegador.
2. Docente guarda asistencia con **cambio** a ausente/atraso.
3. Servidor envía push **en ese request** (no cola diferida), con tope de tiempo para no frenar el guardado.

## Variables Railway (obligatorias)

```
VAPID_PUBLIC_KEY=
VAPID_PRIVATE_KEY=
VAPID_SUBJECT=mailto:soporte@tu-dominio.edu.ec
```

Generar: `npx web-push generate-vapid-keys`  
SQL: `supabase/sql/2026-12-01_push_subscriptions.sql`  
Redeploy del backend tras poner las variables.

## Extensión de eventos (`server/src/lib/pushEventos.js`)

```js
import { notificarEventoPush, notificarEventoPushARepresentantes } from './pushEventos.js';

// A usuarios concretos (inspector, admin)
await notificarEventoPush({
  tipo: 'crm_seguimiento',
  usuarioIds: [profileId],
  titulo: 'Nuevo seguimiento',
  cuerpo: 'Citación pendiente de respuesta',
  url: '/crm-familia'
});

// A representantes de un estudiante
await notificarEventoPushARepresentantes({
  tipo: 'calificacion_alerta',
  estudianteIds: [estId],
  titulo: 'Alerta de calificación',
  cuerpo: 'Promedio bajo en Matemática',
  url: '/calificaciones'
});
```

Tipos: `faltas_atrasos`, `crm_seguimiento`, `oficio`, `calificacion_alerta`, `comunicado`, `generico`.

## Cablear (Claude)

1. Tras crear seguimiento CRM → `notificarEventoPush` a inspector/admin si aplica.
2. Tras emitir oficio al representante → `notificarEventoPushARepresentantes` tipo `oficio`.
3. Alertas de calificaciones (módulo análisis) → tipo `calificacion_alerta`.
4. Preferencias en `PushNotificaciones.jsx` (claves `crm_seguimiento`, `oficios`, `calificaciones`) cuando el servidor ya envíe esos tipos.
5. No bloquear el request principal: el patrón de asistencia (try/catch + log) es el correcto.

## iOS

Solo con **Añadir a pantalla de inicio** y abrir desde el ícono.

## FCM (futuro)

Misma tabla `push_subscriptions` con `plataforma = fcm`. Requiere app nativa o Capacitor; no sustituye Web Push en el navegador.
