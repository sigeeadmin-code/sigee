# Notificaciones Push unificadas (Web + FCM)

**Rama:** `feature/push-notifications`  
**Fecha:** 30 nov 2026

## Qué incluye

| Archivo | Rol |
|---------|-----|
| `supabase/sql/2026-11-30_push_subscriptions.sql` | Tabla + RLS |
| `public/sw.js` | Service Worker (Web Push) |
| `src/lib/push.js` | Cliente: activar, listar, revocar, preferencias, stub FCM |
| `src/components/PushNotificaciones.jsx` | UI/UX de configuración |

## Despliegue

### 1. SQL en Supabase
Ejecutar en el SQL Editor:
```
supabase/sql/2026-11-30_push_subscriptions.sql
```

### 2. Claves VAPID (Web Push)
Generar un par de claves (una sola vez):
```bash
npx web-push generate-vapid-keys
```
- **Pública** → variable de entorno frontend: `VITE_VAPID_PUBLIC_KEY`
- **Privada** → solo en el servidor (Railway): `VAPID_PRIVATE_KEY`
- `VAPID_SUBJECT` → `mailto:tu@correo.com` (contacto)

### 3. Integrar la UI
En la página de **Configuración** o **Mi Perfil**, importar y montar:
```jsx
import PushNotificaciones from '../components/PushNotificaciones.jsx';
// ...
<PushNotificaciones />
```

### 4. Estilos
Añadir al final de `src/styles.css` (o el CSS global) las clases `.push-*`  
(ver bloque recomendado al final de este documento).

### 5. Envío desde el servidor (siguiente paso)
Crear `server/src/lib/pushEnvio.js` que:
- Lea suscripciones activas del usuario
- Si `plataforma = web` → use `web-push` con VAPID
- Si `plataforma = android|ios` → use Firebase Admin SDK (FCM)
- Se invoque desde el mismo lugar donde se insertan notificaciones importantes

## FCM (app nativa)
Cuando exista la app (Capacitor / React Native / Flutter):
1. Configurar proyecto Firebase y descargar `google-services.json` / `GoogleService-Info.plist`
2. En la app, obtener el token FCM y llamar a `registrarTokenFCM()` de `src/lib/push.js`
3. En el servidor, inicializar Firebase Admin y enviar con el token

No es obligatorio instalar la app: quien solo use el navegador recibe Web Push.

## Preferencias por tipo
Cada suscripción guarda un JSON `preferencias`:
- `clases_sin_registro`
- `faltas_atrasos`
- `comunicados_importantes`
- `oficios_accion`
- `resumen_diario`

El motor de envío debe respetar estas banderas.

## CSS recomendado (UI/UX Pro)

```css
.push-panel { max-width: 640px; }
.push-header { margin-bottom: 16px; }
.push-title { margin: 0 0 4px; font-size: 18px; font-weight: 800; }
.push-sub { margin: 0; font-size: 13px; color: var(--slate); }
.push-card { background: var(--card, #fff); border: 1px solid var(--line, #e2e8f0); border-radius: 12px; padding: 14px 16px; margin-bottom: 18px; }
.push-estado { display: flex; align-items: flex-start; gap: 12px; }
.push-estado-icon { font-size: 22px; margin-top: 2px; }
.push-estado.ok .push-estado-icon { color: var(--green, #059669); }
.push-estado.warn .push-estado-icon { color: var(--amber, #d97706); }
.push-estado strong { display: block; font-size: 14px; }
.push-estado p { margin: 2px 0 0; font-size: 12.5px; color: var(--slate); }
.push-section { margin-bottom: 20px; }
.push-section-title { font-size: 13px; font-weight: 700; margin: 0 0 10px; color: var(--ink); }
.push-devices { list-style: none; padding: 0; margin: 0; border: 1px solid var(--line); border-radius: 10px; overflow: hidden; }
.push-device { display: flex; align-items: center; gap: 10px; padding: 10px 12px; border-bottom: 1px solid var(--line); }
.push-device:last-child { border-bottom: none; }
.push-device-icon { font-size: 20px; color: var(--brand2, #0f766e); }
.push-device-info { flex: 1; min-width: 0; }
.push-device-name { font-size: 13.5px; font-weight: 600; display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
.push-device-meta { font-size: 12px; color: var(--slate); }
.push-badge { font-size: 10px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.03em; padding: 2px 7px; border-radius: 20px; background: var(--brand2L, #ccfbf1); color: var(--brand2, #0f766e); }
.push-badge.app { background: #e0e7ff; color: #4338ca; }
.push-prefs { display: flex; flex-direction: column; gap: 8px; }
.push-pref { display: flex; gap: 10px; align-items: flex-start; padding: 8px 10px; border-radius: 8px; border: 1px solid var(--line); cursor: pointer; }
.push-pref:hover { background: var(--page, #f8fafc); }
.push-pref input { margin-top: 3px; }
.push-pref-label { font-size: 13.5px; font-weight: 600; }
.push-pref-desc { font-size: 12px; color: var(--slate); }
.push-prefs-actions { margin-top: 12px; display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
.push-empty { text-align: center; padding: 20px; color: var(--slate); font-size: 13px; }
.push-empty .ti { font-size: 28px; display: block; margin-bottom: 6px; opacity: 0.5; }
.push-muted { font-size: 12.5px; color: var(--slate); }
.push-toast { display: flex; align-items: center; gap: 8px; padding: 10px 12px; border-radius: 8px; margin-bottom: 12px; font-size: 13px; }
.push-toast.ok { background: #ecfdf5; color: #065f46; }
.push-toast.err, .push-alert.err { background: #fef2f2; color: #991b1b; }
.push-alert { display: flex; gap: 8px; align-items: center; padding: 10px 12px; border-radius: 8px; margin-bottom: 12px; font-size: 13px; }
.push-foot { font-size: 12px; color: var(--slate); margin-top: 8px; }
```
