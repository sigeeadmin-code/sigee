# CRM Laboral B2 — Ficha y funciones del trabajador

**Fecha:** 2026-12-08

## Alcance B2 (esta fase)
- Catálogo de **cargos/funciones** del plantel
- **Ficha laboral** del trabajador (enlace opcional a docente y usuario)
- **Asignación** de una o más funciones
- **Contrato base** (sueldo base, vigencia) — sin calcular aún IESS ni décimos

## Fuera de B2
- Roles de pago mensuales, anticipos, IESS, 13º, 14º (B3–B5)
- Declaraciones al IESS/SRI

## SQL
`supabase/sql/2026-12-08_crm_laboral_ficha.sql`

## Tablas
| Tabla | Uso |
|-------|-----|
| cargos_plantel | Catálogo de funciones |
| trabajadores | Persona laboral del plantel |
| trabajador_cargos | N:M funciones |
| contratos_laborales | Condiciones económicas base |

## UI sugerida (siguiente)
- Página `/personal` o `/crm-laboral`: listado + ficha
- Pestañas: Datos · Funciones · Contrato · (luego) Pagos
- Roles: admin_plantel, contador, secretario (consulta)

## Relación con docentes
Si ya existe fila en `docentes`, `trabajadores.docente_id` enlaza para no duplicar cédula/nombre.
