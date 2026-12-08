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

## Qué debe completar Claude

1. **SQL** en Supabase: ejecutar `2026-12-07_crm_familia.sql`. Ajustar RLS a `profiles` + `institucion_id` como en el resto del proyecto.

2. **Rutas** en `App.jsx`:
```jsx
const CrmFamilia = cargar(() => import('./pages/CrmFamilia.jsx'));
// ...
<Route path="/crm-familia" element={<Protegida path="/crm-familia"><CrmFamilia /></Protegida>} />
```

3. **Menú** en `nav.js` (inspector, admin_plantel, secretario, super_admin), categoría Convivencia o Académico:
```js
{ to: '/crm-familia', label: 'CRM Familia', icon: 'ti ti-address-book' }
```

4. **Adaptar nombres de tablas** si en producción difieren:
   - `justificaciones` / columnas
   - `oficios_emitidos` vs otra tabla de oficios
   - `asistencia.institucion_id` (si no existe, filtrar por join grados/paralelos)

5. **Probar**
   - Marcar falta sin aviso → aparece en cola CRM
   - Abrir timeline → se ven falta + aviso si se registró desde Inasistencias
   - Crear seguimiento → aparece en cola; cerrar → sale

## Fuera de B1
- CRM laboral / nómina (B2+)
- WhatsApp API automatizado
- Plantillas masivas de campaña

## Relación con otros módulos
| Módulo | Relación |
|--------|----------|
| Inasistencias | Acción de avisar / oficio |
| Justificaciones | Eventos en timeline |
| Oficios | Eventos en timeline |
| Expediente | Atajo desde timeline |
| Push / correo | Canales al resolver pendiente |
