# Nómina electrónica N1 — SIGEE

**Rama:** `feature/crm-familia-y-laboral-b2`

## Archivos

| Archivo | Rol |
|---------|-----|
| `supabase/sql/2026-12-08_nomina_aditiva.sql` | Tablas aditivas |
| `src/lib/nomina/calcularRol.js` | Motor puro |
| `src/lib/nomina/dataNomina.js` | Supabase + generar roles |
| `src/pages/Nomina.jsx` | UI periodo / novedades / roles / asiento / CSV |
| `tests/calcularRol.test.mjs` | Tests motor |

## UI (hecha)

- Selector de periodo (`YYYY-MM`), apertura automática en `periodos_nomina`
- Métricas: líquido, IESS, roles/pendientes
- Pestaña **Novedades**: editar días, horas, bonos, anticipos, descuentos
- Pestaña **Roles**: ingresos, IESS per/pat, descuentos, líquido, estado
- **Generar / recalcular roles** desde trabajadores B2 + contrato + modelo
- **CSV banco** (excluye sin cuenta)
- **Marcar pagados**
- Pestaña **Asiento**: solo guardar si Debe = Haber

## Cableado pendiente (Claude)

```jsx
// App.jsx
const Nomina = cargar(() => import('./pages/Nomina.jsx'));
const CrmLaboral = cargar(() => import('./pages/CrmLaboral.jsx'));
// ...
<Route path="/nomina" element={<Protegida path="/nomina"><Nomina /></Protegida>} />
<Route path="/crm-laboral" element={<Protegida path="/crm-laboral"><CrmLaboral /></Protegida>} />
```

```js
// nav.js — categoría Finanzas (super_admin, admin_plantel, secretario)
{ to: '/crm-laboral', label: 'Personal / CRM laboral', icon: 'ti ti-id-badge' },
{ to: '/nomina', label: 'Nómina', icon: 'ti ti-report-money' },
```

Roles sugeridos: `super_admin`, `admin_plantel`, `secretario`, `contador_plantel`.

## Despliegue SQL

1. `2026-12-08_crm_laboral_ficha.sql`
2. `2026-12-08_nomina_aditiva.sql`
3. RLS estricta por institución

## Fuera de N1

RDEP, batch IESS, cierre formal de periodo, portal del trabajador.
