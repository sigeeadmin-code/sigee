# Notificaciones push de SIGEE (Web Push)

Versión revisada del 1 dic 2026. Hoy envía **avisos de falta y atraso a los representantes**, un aviso por estudiante y solo a sus
propios representantes. Los demás avisos (clases sin registro, comunicados, oficios, resumen diario) **aún no existen**.
FCM (app nativa) no está implementado: la tabla lo prevé, pero no hay envío ni app.

## Cómo funciona
1. El representante abre **Configuración** (o Mi ficha) → **Activar notificaciones** y acepta el permiso del navegador.
2. El navegador pide la clave pública al servidor (`GET /push/estado`), se suscribe y se registra con `registrar_push_web()`.
   Si ese dispositivo estaba a nombre de otra persona (equipo compartido), pasa a nombre de quien inició sesión.
3. Cuando un docente guarda asistencia con una falta o un atraso **que cambió** respecto al guardado anterior, el servidor
   envía el push a los representantes de ese estudiante (vínculo `representantes.profile_id`; respaldo por correo solo dentro
   del mismo plantel y con rol padre). En colegios de demostración no se envía nada.
4. Al **cerrar sesión**, el navegador deja de recibir avisos de esa cuenta.

## Puesta en marcha
1. **SQL** (una vez): `supabase/sql/2026-12-01_push_subscriptions.sql`. Es idempotente.
2. **Claves VAPID** (una vez): `npx web-push generate-vapid-keys`.
3. **Railway (servicio sigee-backend)**: `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` (solo aquí, nunca en el frontend) y
   `VAPID_SUBJECT` (`mailto:` o `https://`). Después, redeploy (Railway no despliega solo).
4. **Frontend**: no hace falta ninguna variable. La clave pública la entrega el servidor.

## Prueba
1. Entrar como representante **con cuenta vinculada** en un plantel que **no sea de demostración** → Configuración → Activar → **Enviar prueba**.
2. Un docente marca AUSENTE o ATRASO a un hijo de ese representante y guarda.
3. Debe llegar el push (si activó), el correo (si tiene email) y la notificación interna a inspección/administración.
4. Volver a guardar lo mismo **no** debe repetir el push.

## iPhone / iPad
Las notificaciones web solo funcionan con SIGEE instalado en la pantalla de inicio (Compartir → Añadir a pantalla de inicio)
y abierto desde ese ícono. La pantalla de Configuración lo indica.

## Límites conocidos
- Un representante sin cuenta vinculada (`profile_id` vacío y sin cuenta con su correo) no recibe push.
- Si el navegador renueva la suscripción por su cuenta, hay que volver a pulsar «Activar».
- El texto del push incluye el nombre del estudiante (se ve en la pantalla de bloqueo del celular).
