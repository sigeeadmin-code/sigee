# Notificaciones push de SIGEE (Web Push)

Versión revisada. Envío en **tiempo real** al guardar faltas/atrasos.
Ver también `docs/PUSH_TIEMPO_REAL.md` (eventos adicionales).

## Cómo funciona
1. El representante abre **Configuración** (o Mi ficha) → **Activar notificaciones** y acepta el permiso del navegador.
2. El navegador pide la clave pública al servidor (`GET /push/estado`), se suscribe y se registra con `registrar_push_web()`.
3. Cuando un docente guarda asistencia con una falta o atraso **que cambió**, el servidor envía el push a los representantes (mismo request, no batch nocturno).
4. Al cerrar sesión, este dispositivo deja de recibir avisos de esa cuenta.

## Puesta en marcha
1. SQL: `supabase/sql/2026-12-01_push_subscriptions.sql`
2. Claves: `npx web-push generate-vapid-keys`
3. Railway: `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` → redeploy backend
4. Frontend: sin variables VITE_

## Prueba
1. Representante con cuenta vinculada → Activar → Enviar prueba
2. Docente marca AUSENTE/ATRASO y guarda
3. Push + correo + in-app a inspección
4. Re-guardar lo mismo no debe repetir el push

## iPhone / iPad
Instalar en pantalla de inicio y abrir desde el ícono.

## Límites
- Representante sin `profile_id` ni cuenta con su correo: no hay push
- FCM nativo: no implementado
- Eventos CRM/oficios/notas: usar `server/src/lib/pushEventos.js`
