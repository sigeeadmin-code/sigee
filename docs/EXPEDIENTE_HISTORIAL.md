# Expediente académico / Gradebook de larga data

**Rama:** `feature/expediente-historial`  
**Fecha:** 2026-12-03

## Objetivo
Conservar notas finales por estudiante × materia × periodo lectivo y mostrarlas en un **Expediente** multi-año (estilo transcript), sin depender de que las cargas o casilleros sigan activos.

## Archivos en esta rama
| Archivo | Rol |
|---------|-----|
| `supabase/sql/2026-12-03_historial_academico.sql` | Tablas `historial_academico` + `cierres_periodo` + RLS |
| `src/lib/expediente.js` | Fetch, agrupar por periodo, resumen |
| `src/pages/ExpedienteEstudiante.jsx` | UI del expediente |

## Qué debe completar Claude (backend + cableado)

### 1) SQL
Ejecutar en Supabase:
```
supabase/sql/2026-12-03_historial_academico.sql
```
Ajustar políticas RLS si los nombres de roles en `perfiles.rol` difieren.

### 2) Servicio de cierre de periodo (server)
Crear `server/src/lib/cerrarPeriodo.js` que:
1. Lea notas vivas del periodo (misma fuente que `Calificaciones` / aportes + `calcTrimestre` + `calcAnual`).
2. Por cada estudiante × materia del plantel genere/actualice fila en `historial_academico` (upsert por periodo_id + estudiante_id + materia_nombre).
3. Inserte fila en `cierres_periodo` (tipo: trimestre_t1|t2|t3|anual).
4. Solo roles admin_plantel / secretario / super_admin.

Endpoint sugerido:
`POST /api/academico/cerrar-periodo` body: `{ institucionId, periodoId, tipo }`

### 3) Ruta frontend
En `App.jsx`:
```jsx
const ExpedienteEstudiante = cargar(() => import('./pages/ExpedienteEstudiante.jsx'));
// ...
<Route path="/expediente" element={<Protegida path="/expediente"><ExpedienteEstudiante /></Protegida>} />
<Route path="/expediente/:estudianteId" element={<Protegida path="/expediente"><ExpedienteEstudiante /></Protegida>} />
```
Pasar `estudianteId` desde params o desde Estudiantes (botón "Expediente").

En `nav.js` añadir ítem bajo Académico para admin/secretario/inspector (y acceso embebido desde ficha del estudiante). Familia: solo sus hijos.

### 4) Botón en Estudiantes
En el modal/perfil de estudiante: enlace **Ver expediente** → `/expediente/:id`.

### 5) PDF transcript (fase 2)
Reutilizar patrón de `boletaHTML.js` para acta multi-materia de un periodo o consolidado.

## Prueba
1. Tener notas en al menos un trimestre.
2. Ejecutar cierre (cuando exista el endpoint).
3. Abrir Expediente del estudiante → debe listar materias con T1–T3, final y estado.
4. Cerrar otro periodo → el expediente muestra varios años.

## Relación con Calificaciones
- **Calificaciones** = registro vivo del periodo activo.
- **historial_academico** = foto al cerrar (no se edita desde el cuadro salvo recálculo controlado).
