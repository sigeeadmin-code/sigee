# CRM Laboral B2 — Ficha y funciones del trabajador

**Fecha:** 2026-12-08  
**Rama:** `feature/crm-familia-y-laboral-b2`

## Alcance B2
- Catálogo de **cargos/funciones** del plantel
- **Ficha laboral** (enlace opcional a docente/usuario)
- **Asignación** de funciones
- **Contrato base** (sueldo, vigencia) — sin IESS ni décimos

## Archivos
| Archivo | Rol |
|---------|-----|
| `supabase/sql/2026-12-08_crm_laboral_ficha.sql` | Tablas |
| `src/lib/crmLaboral.js` | Cliente CRUD |
| `src/pages/CrmLaboral.jsx` | Listado + ficha (Datos / Funciones / Contrato) |

## Tarea Claude (cablear)

1. Ejecutar SQL en Supabase. Endurecer RLS como CRM familia (`mi_institucion`, `mi_rol`: admin_plantel, secretario, contador_plantel, super_admin).

2. `App.jsx`:
```jsx
const CrmLaboral = cargar(() => import('./pages/CrmLaboral.jsx'));
// ...
<Route path="/crm-laboral" element={<Protegida path="/crm-laboral"><CrmLaboral /></Protegida>} />
```

3. `nav.js` — ítem para admin_plantel, secretario, super_admin (y contador si aplica):
```js
{ to: '/crm-laboral', label: 'Personal / CRM laboral', icon: 'ti ti-id-badge' }
```
Preferible bajo categoría Finanzas o Personas.

4. Probar: crear trabajador → asignar cargo → guardar contrato → listado.

## Fuera de B2
Roles de pago, anticipos, IESS, 13º, 14º → B3–B5.
