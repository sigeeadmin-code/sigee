# Pasarela de pagos — SIGEE (plantel)

## Objetivo

Que las familias paguen **pensiones y rubros con tarjeta** y que el cobro quede registrado en la **cartera del plantel** (mismo flujo contable que un cobro en ventanilla).

## Proveedor N1: PayPhone (Ecuador)

| Motivo | Detalle |
|--------|---------|
| Activación | Rápida (Business + app WEB) |
| Uso escolar | Link / redirección; sin datáfono |
| Comisión referencial | ~5% + IVA (confirma en PayPhone) |

PlaceToPay y Kushki quedan como extensiones (`proveedor` en config); el código del servidor hoy implementa **PayPhone**.

## Piezas en el repo

| Archivo | Rol |
|---------|-----|
| `supabase/sql/2026-12-14_pasarela_pagos.sql` | Tablas `financiero_pasarela_config` e `financiero_intentos_pago` + RLS |
| `server/src/lib/pasarelaPayPhone.js` | Prepare + Confirm API |
| `server/src/routes/pasarela.js` | `/pasarela/config`, `/iniciar`, `/confirmar`, `/webhook/payphone` |
| `src/components/finanzas/PasarelaConfig.jsx` | UI en Finanzas → Configuración |

## Flujo

1. Admin configura Store ID + Token y activa la pasarela.
2. Usuario en **Cobrar** elige estudiante/cuotas → **Pagar en línea**.
3. Backend crea `financiero_intentos_pago` y llama a PayPhone Prepare → URL de pago.
4. El pagador completa en PayPhone y regresa al `response_url`.
5. Front o webhook llama **Confirmar** → si aprobado, `financiero_cobrar_estudiante` con método `tarjeta`.

## Despliegue

1. Ejecutar el SQL en Supabase.
2. Push a `main` (ya incluye rutas) → **redeploy manual de Railway**.
3. En el front: Finanzas → Configuración → bloque Pasarela.
4. Probar en modo **Pruebas** con tarjetas de prueba de PayPhone.

## Seguridad

- Token y secretos solo en servidor / tabla con RLS de admin.
- El front no recibe el token completo tras guardar.
- Webhook `/pasarela/webhook/payphone` re-confirma con la API antes de registrar el cobro.

## Pendiente

- PlaceToPay / Kushki adapters.
- Pantalla «Mis pagos» del representante con el mismo botón.
- Reintentos y conciliación de intentos huérfanos.
