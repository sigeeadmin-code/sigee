# Configurar nómina docente — SIGEE

## Qué es cada pieza

| Pieza | Ruta en la app | Para qué sirve |
|-------|----------------|----------------|
| **CRM laboral** | `/crm-laboral` | Ficha del personal: cédula, cuenta bancaria, cargos, **contrato y sueldo** |
| **Nómina** | `/nomina` | Periodo mensual, novedades, roles de pago, asiento, CSV banco |
| **Docentes** | `/docentes` | Ficha **académica** (materias, horarios). No sustituye el contrato de pago |

Los **pagos a docentes** se gestionan en CRM laboral + Nómina, no en Finanzas del plantel (eso es cobro a familias).

## Pasos en orden

### 1. SQL en Supabase (obligatorio)

En el **SQL Editor** de Supabase, en este orden:

1. `supabase/sql/2026-12-08_crm_laboral_ficha.sql`  
   Tablas: `trabajadores`, `cargos_plantel`, `contratos_laborales`, …  
   RLS por institución (admin_plantel, contador_plantel, secretario).

2. `supabase/sql/2026-12-08_nomina_aditiva.sql`  
   Tablas: `periodos_nomina`, `novedades_nomina`, `roles_pago`, asientos, parámetros IESS, …

Los scripts están en el paquete de integración del repo (`artifacts` / rama de integración). Si aún no están en `main/supabase/sql`, cópialos desde el zip de integración o pídelos al equipo.

### 2. Menú (ya en main)

Con rol **admin_plantel** o **contador_plantel** verás en **Finanzas**:

- Finanzas del plantel  
- **Personal / CRM laboral**  
- **Nómina**

### 3. Cargar personal y contratos

1. Entra a **Personal / CRM laboral**.  
2. Da de alta cada docente/trabajador (datos + cuenta bancaria).  
3. Asigna **cargo** del plantel y **contrato** (sueldo base, modelo de contratación, si aplica IESS).

Sin contrato con sueldo, la nómina no puede calcular roles.

### 4. Operar el mes

1. **Nómina** → elige periodo `YYYY-MM`.  
2. Carga **novedades** (días, horas extra, bonos, anticipos, descuentos).  
3. **Generar / recalcular roles**.  
4. Revisa líquidos e IESS.  
5. **Asiento contable** solo si Debe = Haber.  
6. Descarga **CSV bancario** y **marca pagados**.

El cálculo y el cierre deben ejecutarse en el **servidor** (Railway); la UI no debe calcular sueldos en el navegador.

## Relación con el módulo Docentes

- **Docentes** = quién enseña qué (académico).  
- **CRM laboral** = quién cobra qué (contrato).  
Opcionalmente se puede enlazar `trabajadores.docente_id` → `docentes.id` de la misma institución (el SQL lo permite con guarda).

## Si algo falla

| Síntoma | Causa habitual |
|---------|----------------|
| Error al listar trabajadores | SQL CRM laboral no aplicado o RLS |
| Nómina vacía / no genera roles | Sin contratos activos o sin parámetros del año |
| CSV sin filas | Trabajadores sin cuenta bancaria |
| Build Vercel OK pero pantalla de aviso | SQL pendiente en Supabase |

## Fuera de N1

RDEP, batch IESS, portal del trabajador, cierre formal de ejercicio.
