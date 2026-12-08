# Financiero plantel (Lumen) + push oficios/CRM

## Por qué veías «en construcción»

En `App.jsx`, `FinancieroRuta` solo mostraba `Financiero.jsx` al **super_admin**.
Ese módulo es el **cobro de licencias SIGEE a los colegios**, no las pensiones del plantel.

El admin de **Colegio Lumen** (demo) es `admin_plantel` → caía en `Placeholder`.

## Cambio

| Rol | Ruta `/financiero` |
|-----|-------------------|
| super_admin | Financiero plataforma (licencias) |
| admin_plantel, contador_plantel, secretario | **FinancieroPlantel** (pensiones/rubros del colegio) |

Archivo: `src/pages/FinancieroPlantel.jsx`

Si aún no existen `rubros_cobro` / `cartera_cobros`, la pantalla se habilita igual y explica que falta la migración de datos.

## Push oficios + CRM

- `server/src/lib/pushEventos.js`
- `POST /push/evento` (servidor): personal autorizado notifica a representantes de un estudiante

Tras emitir oficio o crear seguimiento CRM, el cliente (o el servidor de correos) debe llamar:

```http
POST /push/evento
{ "tipo": "oficio", "estudianteIds": ["..."], "titulo": "...", "cuerpo": "...", "url": "/" }
```

Tipos: `oficio`, `crm_seguimiento`, `calificacion_alerta`, `comunicado`, `generico`.

## Cableado Claude

1. App.jsx: usar `FinancieroPlantel` en `FinancieroRuta` para no-super_admin.
2. nav.js: quitar `wip: true` del ítem Financiero en admin_plantel.
3. Montar `POST /push/evento` en `server/src/routes/push.js`.
4. Tras `registrarOficiosEmitidos` / correo de oficio → `notificarEventoPushARepresentantes`.
5. Tras crear `crm_seguimientos` → mismo helper tipo `crm_seguimiento`.
