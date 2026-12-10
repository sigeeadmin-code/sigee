# Integración neta — preview 2026-12

**Rama:** `integracion/preview-2026-12`  
**Base:** `main` (incluye `ui-oficios/`)

## Qué incluye (conflictos resueltos)

| Módulo | Ruta / SQL | Notas |
|--------|------------|--------|
| CRM Familia B1 | `/crm-familia` · `supabase/sql/2026-12-07_crm_familia.sql` | Cola + timeline; RLS por institución |
| CRM Laboral B2 | `/crm-laboral` · `2026-12-08_crm_laboral_ficha.sql` | Ficha y cargos |
| Finanzas plantel | `/financiero` | Cobro, rubros, transferencias, recordatorios |
| Nómina | `/nomina` · `2026-12-08_nomina_aditiva.sql` | RLS estricta; cierre atómico; CSV banco |
| Expediente | expediente estudiante · historial SQL | Timeline académico |

## Decisiones de merge

1. **Financiero:** gana el módulo completo (`FinanzasPlantel` + tabs). No el stub que leía `rubros_cobro` / `cartera_cobros` inexistentes.
2. **Nav:** ítem WIP «Financiero» → **Finanzas del plantel**.
3. **Nómina SQL:** sin `USING (true)`; acceso por `institucion_id` + rol. No expone cuentas bancarias a cualquier autenticado.
4. **Asiento contable:** anticipos y retención IR corregidos.
5. **Cierre de periodo:** no se bloquea por descuentos (bug de integración corregido).

## Cómo publicar

```bash
git fetch origin
git checkout integracion/preview-2026-12
# revisar en Vercel preview
# luego merge a main
git checkout main && git merge integracion/preview-2026-12
git push origin main
```

Tras push a `main`: **forzar deploy Railway**. Configurar **VAPID** en Railway para push móvil.

## Pendientes

- Cablear avisos push al crear seguimientos/oficios
- PDF transcript del expediente
- Ejecutar SQL en Supabase en orden: historial → crm familia → laboral → nómina

## Patch de respaldo

El archivo `integracion/sigee_integracion_neto.patch` (si está en el repo) aplica limpio sobre `main`:

```bash
git apply integracion/sigee_integracion_neto.patch
```

Verificado: diff neto se aplica y el conjunto de tests de cálculo/cierre/CRM/nav pasa.
