/**
 * SIGEE · Expediente académico (gradebook de larga data)
 * Lee historial_academico y calcula promedios / estados por periodo.
 */
import { supabase } from './supabase.js';
import { escalaDAAPA, aDos, NOTA_MINIMA_APROBAR } from './calificaciones.js';

/**
 * Historial completo de un estudiante (todos los periodos).
 * @returns {Promise<Array>}
 */
export async function fetchHistorialEstudiante(estudianteId) {
  if (!estudianteId) return [];
  const { data, error } = await supabase
    .from('historial_academico')
    .select(`
      id, periodo_id, grado_nombre, paralelo_nombre, materia_nombre, docente_nombre,
      t1, t2, t3, promedio, supletorio, final, estado, escala, cerrado_en, updated_at,
      periodos ( id, nombre, anio_inicio, anio_fin, activo )
    `)
    .eq('estudiante_id', estudianteId)
    .order('updated_at', { ascending: false });
  if (error) throw error;
  return data || [];
}

/** Agrupa filas de historial por periodo_id */
export function agruparPorPeriodo(filas) {
  const map = new Map();
  for (const f of filas || []) {
    const key = f.periodo_id || 'sin-periodo';
    if (!map.has(key)) {
      map.set(key, {
        periodo_id: f.periodo_id,
        periodo: f.periodos || null,
        grado_nombre: f.grado_nombre,
        paralelo_nombre: f.paralelo_nombre,
        materias: []
      });
    }
    map.get(key).materias.push(f);
  }
  return [...map.values()].sort((a, b) => {
    const ya = a.periodo?.anio_inicio || 0;
    const yb = b.periodo?.anio_inicio || 0;
    return yb - ya;
  });
}

/** Promedio general de un bloque de materias (solo con final numérico) */
export function promedioGeneral(materias) {
  const vals = (materias || []).map(m => m.final).filter(n => n !== null && n !== undefined && !Number.isNaN(Number(n)));
  if (!vals.length) return null;
  return aDos(vals.reduce((a, b) => a + Number(b), 0) / vals.length);
}

export function resumenPeriodo(materias) {
  const total = (materias || []).length;
  const aprobadas = (materias || []).filter(m => m.estado === 'aprobado').length;
  const reprobadas = (materias || []).filter(m => m.estado === 'reprobado').length;
  const supletorio = (materias || []).filter(m => m.estado === 'supletorio').length;
  const pendientes = (materias || []).filter(m => m.estado === 'pendiente').length;
  const prom = promedioGeneral(materias);
  return {
    total,
    aprobadas,
    reprobadas,
    supletorio,
    pendientes,
    promedio: prom,
    escala: prom != null ? escalaDAAPA(prom) : null,
    apruebaPromedio: prom != null && prom >= NOTA_MINIMA_APROBAR
  };
}

/**
 * Lista cierres registrados de una institución.
 */
export async function fetchCierresPeriodo(institucionId) {
  if (!institucionId) return [];
  const { data, error } = await supabase
    .from('cierres_periodo')
    .select('id, periodo_id, tipo, cerrado_en, filas_generadas, notas, periodos(nombre)')
    .eq('institucion_id', institucionId)
    .order('cerrado_en', { ascending: false });
  if (error) throw error;
  return data || [];
}
