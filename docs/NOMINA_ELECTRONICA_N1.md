# Nómina electrónica N1 — migración aditiva SIGEE

**Rama:** `feature/crm-familia-y-laboral-b2`  
**SQL:** `supabase/sql/2026-12-08_nomina_aditiva.sql`  
**Motor:** `src/lib/nomina/calcularRol.js`

## Qué se tomó de Gemini

| Idea Gemini | En SIGEE |
|-------------|----------|
| `parametros_anuales` (SBU, % IESS) | Igual, semilla 2026 editable |
| `modelos_contratacion` FIJO / HORA_CATEDRA / HONORARIOS | Igual |
| Fórmulas base por modelo | Motor `calcularRol` (sin `eval` libre) |
| Novedades del periodo (días, horas, bonos, anticipos, IR) | `novedades_nomina` |
| `roles_pago` liquidado | `roles_pago` con `trabajador_id` |
| Asiento Debe/Haber y exigir cuadrado | `construirAsientoContable` |
| Archivo bancario excluyendo sin cuenta | `filasArchivoBancario` |
| `round2` en montos | Sí |

## Qué se dejó fuera (a propósito)

| Gemini | Por qué no |
|--------|------------|
| `CREATE TABLE docentes` nueva | SIGEE **ya tiene** `docentes`; sería destructivo |
| Next.js `app/nomina`, Server Actions, `@/` | Stack real: Vite + Express |
| SSR Supabase service role en page | Cliente + API server propios |
| Nómina solo atada a `docente_id` | Usa **`trabajadores`** (B2); docente es opcional vía FK |
| Envío automático a portales IESS/SRI | Fase posterior; solo cálculo + export |
| Contabilidad formal / plan de cuentas completo | Asiento **interno** de apoyo |
| UI completa TableroNomina Next | UI en paso siguiente (`/nomina`) |
| RDEP XML / batch IESS listos | N5/N6 cuando el formato oficial se valide con contador |

## Dependencia

Requiere tablas B2: `trabajadores`, `contratos_laborales` (`2026-12-08_crm_laboral_ficha.sql`).

## Despliegue

1. Ejecutar en Supabase **primero** B2 ficha laboral (si aún no).  
2. Ejecutar `2026-12-08_nomina_aditiva.sql`.  
3. Endurecer RLS (`mi_institucion` / roles contador-admin).  
4. Cablear ruta `/nomina` + menú (Claude).  
5. Probar motor con tests unitarios del `calcularRol`.

## Tarea Claude

- Aplicar SQL en producción.  
- RLS estricta.  
- Página `/nomina`: abrir periodo, cargar novedades, generar roles, marcar pagado, descargar CSV banco, mostrar asiento solo si `cuadrado`.  
- No implementar declaración IESS/SRI aún.
