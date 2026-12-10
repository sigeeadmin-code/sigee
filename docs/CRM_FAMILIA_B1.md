# CRM Familia B1 — Timeline + cola de pendientes

**Rama:** `feature/crm-familia`  
**Fecha:** 2026-12-07

## Qué es
Panel único para inspector / secretaría / admin:
- **Cola de pendientes:** inasistencias sin aviso + seguimientos abiertos
- **Timeline por estudiante:** avisos, justificaciones, oficios, faltas, seguimientos CRM

No reemplaza Inasistencias ni Oficios: **orquesta** lo ya construido.

## Archivos
| Archivo | Rol |
|---------|-----|
| `supabase/sql/2026-12-07_crm_familia.sql` | Tabla `crm_seguimientos` |
| `src/lib/crmFamilia.js` | Cola + timeline + CRUD seguimiento |
| `src/pages/CrmFamilia.jsx` | UI |

## Estado de implementación

| Pieza | Estado |
|-------|--------|
| SQL | Aplicado / listo en rama (RLS corregida) |
| Ruta `/crm-familia` | En integración |
| Menú CRM Familia | inspector, admin_plantel, secretario, super_admin |

### Correcciones de seguridad
- RLS: no `using (true)`; solo roles de la institución del estudiante.
- Guardián (trigger): fija autor, estado inicial, valida institución.
- Cola vía `crm_cola_inasistencias()` (asistencia por estudiante/día).
- Oficios: `oficios_inasistencia` + `oficios_documentos` vía RPC con permiso CRM.
