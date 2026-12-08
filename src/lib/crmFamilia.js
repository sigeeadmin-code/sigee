/**
 * SIGEE · CRM Familia (B1)
 * Agrega timeline y cola de pendientes desde datos ya existentes:
 * inasistencias/avisos, justificaciones, oficios emitidos y seguimientos manuales.
 */
import { supabase } from './supabase.js';

const haceDiasIso = (n) => {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

/**
 * Cola de pendientes de contacto familiar (últimos `dias` días).
 * Prioridad: inasistencias sin aviso; luego seguimientos abiertos en crm_seguimientos.
 */
export async function fetchColaPendientesCrm(institucionId, { dias = 15 } = {}) {
  if (!institucionId) return { inasistencias: [], seguimientos: [] };
  const desde = haceDiasIso(dias);

  // Avisos ya registrados (para marcar qué faltas ya se contactaron)
  const { data: avisos } = await supabase
    .from('avisos_inasistencia')
    .select('estudiante_id, fecha')
    .eq('institucion_id', institucionId)
    .gte('fecha', desde);

  const avisadoSet = new Set((avisos || []).map(a => `${a.estudiante_id}|${a.fecha}`));

  // Ausencias recientes
  const { data: regs, error } = await supabase
    .from('asistencia')
    .select(`
      id, fecha, estado, estudiante_id,
      estudiantes ( id, nombres, apellidos, cedula )
    `)
    .eq('institucion_id', institucionId)
    .in('estado', ['ausente', 'atraso'])
    .gte('fecha', desde)
    .order('fecha', { ascending: false })
    .limit(500);

  if (error) {
    // Fallback si asistencia no tiene institucion_id (algunas instalaciones filtran por join)
    console.warn('[crmFamilia] asistencia:', error.message);
  }

  const inasistencias = (regs || []).map(r => {
    const est = r.estudiantes || {};
    const nombre = `${est.apellidos || ''} ${est.nombres || ''}`.trim() || 'Estudiante';
    const key = `${r.estudiante_id}|${r.fecha}`;
    return {
      tipo: 'inasistencia',
      id: r.id,
      estudiante_id: r.estudiante_id,
      nombre,
      cedula: est.cedula || '',
      fecha: r.fecha,
      estado_asist: r.estado,
      avisado: avisadoSet.has(key),
      prioridad: avisadoSet.has(key) ? 'baja' : (r.estado === 'ausente' ? 'alta' : 'media')
    };
  }).filter(x => !x.avisado);

  // Seguimientos manuales abiertos (tabla opcional)
  let seguimientos = [];
  try {
    const { data: seg } = await supabase
      .from('crm_seguimientos')
      .select('id, estudiante_id, titulo, estado, prioridad, vencimiento, created_at, estudiantes(nombres, apellidos)')
      .eq('institucion_id', institucionId)
      .in('estado', ['abierto', 'en_curso'])
      .order('vencimiento', { ascending: true, nullsFirst: false })
      .limit(100);
    seguimientos = (seg || []).map(s => ({
      tipo: 'seguimiento',
      id: s.id,
      estudiante_id: s.estudiante_id,
      nombre: s.estudiantes ? `${s.estudiantes.apellidos || ''} ${s.estudiantes.nombres || ''}`.trim() : 'Estudiante',
      titulo: s.titulo,
      estado: s.estado,
      prioridad: s.prioridad || 'media',
      vencimiento: s.vencimiento,
      created_at: s.created_at
    }));
  } catch {
    /* tabla aún no migrada */
  }

  return { inasistencias, seguimientos, desde };
}

/**
 * Timeline unificado de un estudiante (familia).
 * Fuentes: avisos, justificaciones, oficios_emitidos (si existe), seguimientos CRM.
 */
export async function fetchTimelineEstudiante(estudianteId, { limite = 80 } = {}) {
  if (!estudianteId) return [];
  const eventos = [];

  const { data: avisos } = await supabase
    .from('avisos_inasistencia')
    .select('id, fecha, mensaje, canal, enviado_at, enviado_por')
    .eq('estudiante_id', estudianteId)
    .order('enviado_at', { ascending: false })
    .limit(limite);

  for (const a of avisos || []) {
    eventos.push({
      id: `aviso-${a.id}`,
      fuente: 'aviso',
      fecha: a.enviado_at || a.fecha,
      titulo: `Aviso de inasistencia (${a.canal || 'manual'})`,
      detalle: a.mensaje || `Inasistencia del ${a.fecha}`,
      icono: 'ti-mail',
      tono: 'warn'
    });
  }

  try {
    const { data: just } = await supabase
      .from('justificaciones')
      .select('id, fecha, estado, motivo, created_at')
      .eq('estudiante_id', estudianteId)
      .order('created_at', { ascending: false })
      .limit(limite);
    for (const j of just || []) {
      eventos.push({
        id: `just-${j.id}`,
        fuente: 'justificacion',
        fecha: j.created_at || j.fecha,
        titulo: `Justificación: ${j.estado || 'registrada'}`,
        detalle: j.motivo || `Fecha ${j.fecha}`,
        icono: 'ti-file-check',
        tono: j.estado === 'aprobada' ? 'ok' : 'info'
      });
    }
  } catch { /* esquema distinto */ }

  try {
    const { data: oficios } = await supabase
      .from('oficios_emitidos')
      .select('id, created_at, tipo, asunto, estudiante_id')
      .eq('estudiante_id', estudianteId)
      .order('created_at', { ascending: false })
      .limit(limite);
    for (const o of oficios || []) {
      eventos.push({
        id: `oficio-${o.id}`,
        fuente: 'oficio',
        fecha: o.created_at,
        titulo: o.asunto || `Oficio ${o.tipo || ''}`.trim(),
        detalle: 'Documento emitido al representante / archivo',
        icono: 'ti-file-description',
        tono: 'info'
      });
    }
  } catch { /* tabla puede llamarse distinto */ }

  try {
    const { data: segs } = await supabase
      .from('crm_seguimientos')
      .select('id, titulo, estado, prioridad, notas, created_at, closed_at')
      .eq('estudiante_id', estudianteId)
      .order('created_at', { ascending: false })
      .limit(limite);
    for (const s of segs || []) {
      eventos.push({
        id: `seg-${s.id}`,
        fuente: 'seguimiento',
        fecha: s.created_at,
        titulo: s.titulo || 'Seguimiento',
        detalle: `${s.estado}${s.notas ? ' · ' + s.notas : ''}`,
        icono: 'ti-flag',
        tono: s.estado === 'cerrado' ? 'ok' : 'warn'
      });
    }
  } catch { /* sin tabla */ }

  // Ausencias recientes (contexto)
  try {
    const { data: asis } = await supabase
      .from('asistencia')
      .select('id, fecha, estado')
      .eq('estudiante_id', estudianteId)
      .in('estado', ['ausente', 'atraso'])
      .order('fecha', { ascending: false })
      .limit(40);
    for (const a of asis || []) {
      eventos.push({
        id: `asis-${a.id}`,
        fuente: 'asistencia',
        fecha: a.fecha,
        titulo: a.estado === 'atraso' ? 'Atraso registrado' : 'Falta registrada',
        detalle: `Fecha ${a.fecha}`,
        icono: 'ti-calendar-off',
        tono: 'warn'
      });
    }
  } catch { /* */ }

  eventos.sort((a, b) => String(b.fecha).localeCompare(String(a.fecha)));
  return eventos.slice(0, limite);
}

export async function crearSeguimientoCrm({ institucionId, estudianteId, titulo, notas, prioridad, vencimiento, userId }) {
  const fila = {
    institucion_id: institucionId,
    estudiante_id: estudianteId,
    titulo: (titulo || 'Seguimiento').slice(0, 160),
    notas: notas || null,
    prioridad: prioridad || 'media',
    estado: 'abierto',
    vencimiento: vencimiento || null,
    created_by: userId || null
  };
  const { data, error } = await supabase.from('crm_seguimientos').insert(fila).select('id').single();
  if (error) throw error;
  return data;
}

export async function cerrarSeguimientoCrm(id, { notas } = {}) {
  const patch = {
    estado: 'cerrado',
    closed_at: new Date().toISOString()
  };
  if (notas) patch.notas = notas;
  const { error } = await supabase.from('crm_seguimientos').update(patch).eq('id', id);
  if (error) throw error;
}
