import { Router } from 'express';
import { requireAuth } from '../lib/auth.js';
import { evaluarDiaInstitucion } from '../lib/calendario.js';
import { supabase } from '../lib/supabase.js';
import { notificarFaltasYAtrasos } from '../lib/notificacionesAsistencia.js';

export const asistenciaRouter = Router();

const ESTADOS_VALIDOS = ['presente', 'ausente', 'atraso', 'justificado'];

// Este backend usa la service_role key (se salta el RLS de la base por
// completo), así que el filtro por institución que normalmente hace el RLS
// hay que aplicarlo a mano acá — nunca confiar en que el cliente no manda
// un docente_materia_id de otra institución.
async function cargaDeMiInstitucion(docenteMateriaId) {
  const { data, error } = await supabase
    .from('docente_materia')
    .select('id, docente_id, docentes!inner(profile_id), paralelo:paralelos!inner(grado:grados!inner(institucion_id))')
    .eq('id', docenteMateriaId).single();
  if (error || !data) return null;
  return { docenteProfileId: data.docentes.profile_id, institucionId: data.paralelo.grado.institucion_id };
}

// POST /asistencia
// body: { docente_materia_id, fecha, paralelo_id, registros: [{estudiante_id, estado, observacion}] }
// El backend vuelve a evaluar el calendario académico — nunca confía en que
// el frontend ya lo validó. Si el día no es lectivo, rechaza todo el lote.
// Guarda TODO el curso en una sola escritura (upsert por lote), en vez de
// una petición por alumno.
// Tras guardar, si hay faltas (ausente) o atrasos, envía correo automático
// al representante (Resend) y reporta el resultado en la respuesta.
asistenciaRouter.post('/', requireAuth, async (req, res) => {
  const { docente_materia_id, fecha, paralelo_id, registros } = req.body || {};
  if (!docente_materia_id || !fecha || !Array.isArray(registros) || registros.length === 0) {
    return res.status(400).json({ error: 'Faltan docente_materia_id, fecha o registros.' });
  }
  for (const r of registros) {
    if (!ESTADOS_VALIDOS.includes(r.estado)) {
      return res.status(400).json({ error: `Estado inválido '${r.estado}'. Debe ser uno de: ${ESTADOS_VALIDOS.join(', ')}` });
    }
  }

  const carga = await cargaDeMiInstitucion(docente_materia_id);
  if (!carga) return res.status(404).json({ error: 'Carga docente no encontrada.' });
  if (req.profile.rol !== 'super_admin' && carga.institucionId !== req.profile.institucion_id) {
    return res.status(403).json({ error: 'Esa carga académica no pertenece a tu institución.' });
  }
  // Si es docente, además confirma que esa carga es suya (no la de otro colega).
  if (req.profile.rol === 'docente' && carga.docenteProfileId !== req.profile.id) {
    return res.status(403).json({ error: 'Esa carga académica no te pertenece.' });
  }

  try {
    const gate = await evaluarDiaInstitucion(req.profile.institucion_id, fecha, paralelo_id || null);
    if (!gate.ok) return res.status(422).json({ error: 'Día no lectivo: ' + gate.msg });
  } catch (err) {
    return res.status(500).json({ error: 'No se pudo validar el calendario: ' + err.message });
  }

  const filas = registros.map(r => ({
    docente_materia_id, fecha, estudiante_id: r.estudiante_id, estado: r.estado,
    observacion: r.observacion || null, registrado_por: req.profile.id
  }));

  // Estados anteriores de esta clase y fecha: sirven para no repetir el push cuando se vuelve a guardar lo mismo.
  const { data: previos } = await supabase
    .from('asistencia').select('estudiante_id, estado')
    .eq('docente_materia_id', docente_materia_id).eq('fecha', fecha).in('estudiante_id', filas.map(f => f.estudiante_id));
  const estadosPrevios = Object.fromEntries((previos || []).map(p => [p.estudiante_id, p.estado]));

  const { data, error } = await supabase
    .from('asistencia')
    .upsert(filas, { onConflict: 'estudiante_id,docente_materia_id,fecha' })
    .select();

  if (error) return res.status(500).json({ error: error.message });

  // Notificaciones automáticas (correo). No bloquea la respuesta si falla.
  let notificaciones = { enviados: 0, fallidos: 0, omitidos: 0, detalle: [] };
  try {
    notificaciones = await notificarFaltasYAtrasos({
      institucionId: carga.institucionId,
      docenteMateriaId: docente_materia_id,
      fecha,
      registrosGuardados: data,
      registradoPor: req.profile.id,
      estadosPrevios
    });
  } catch (err) {
    console.error('[asistencia] error en notificaciones:', err?.message || err);
    notificaciones = {
      enviados: 0,
      fallidos: 0,
      omitidos: 0,
      detalle: [{ motivo: 'Error interno al notificar: ' + (err?.message || String(err)) }]
    };
  }

  res.status(201).json({
    guardados: data.length,
    registros: data,
    notificaciones
  });
});

// GET /asistencia?docente_materia_id=&fecha=
asistenciaRouter.get('/', requireAuth, async (req, res) => {
  const { docente_materia_id, fecha } = req.query;
  if (!docente_materia_id || !fecha) return res.status(400).json({ error: 'Faltan docente_materia_id o fecha.' });

  const carga = await cargaDeMiInstitucion(docente_materia_id);
  if (!carga) return res.status(404).json({ error: 'Carga docente no encontrada.' });
  if (req.profile.rol !== 'super_admin' && carga.institucionId !== req.profile.institucion_id) {
    return res.status(403).json({ error: 'Esa carga académica no pertenece a tu institución.' });
  }

  const { data, error } = await supabase
    .from('asistencia').select('*')
    .eq('docente_materia_id', docente_materia_id).eq('fecha', fecha);
  if (error) return res.status(500).json({ error: error.message });
  res.json(data);
});
