/**
 * Eventos push tipados (oficio, CRM, calificaciones, etc.).
 * La asistencia sigue en notificacionesAsistencia.js.
 */
import { enviarPushAUsuarios, usuariosDeRepresentantes } from './pushEnvio.js';

export const TIPOS_PUSH = {
  faltas_atrasos: { pref: 'faltas_atrasos', tag: 'asistencia', urlDefault: '/mi-asistencia' },
  crm_seguimiento: { pref: 'crm_seguimiento', tag: 'crm', urlDefault: '/' },
  oficio: { pref: 'oficios', tag: 'oficio', urlDefault: '/' },
  calificacion_alerta: { pref: 'calificaciones', tag: 'nota', urlDefault: '/calificaciones' },
  comunicado: { pref: 'comunicados', tag: 'comunicado', urlDefault: '/comunicados' },
  generico: { pref: null, tag: 'sigee', urlDefault: '/' }
};

export async function notificarEventoPush({
  tipo = 'generico',
  usuarioIds = [],
  titulo,
  cuerpo,
  url,
  tag
} = {}) {
  const meta = TIPOS_PUSH[tipo] || TIPOS_PUSH.generico;
  const ids = [...new Set((usuarioIds || []).filter(Boolean))];
  if (!ids.length) return { enviados: 0, motivo: 'sin_destinatarios' };
  try {
    return await enviarPushAUsuarios(ids, {
      titulo: titulo || 'SIGEE',
      cuerpo: cuerpo || '',
      url: url || meta.urlDefault,
      tag: tag || meta.tag,
      preferencia: meta.pref
    });
  } catch (e) {
    console.warn('[pushEventos]', tipo, e?.message || e);
    return { enviados: 0, error: e?.message || String(e) };
  }
}

export async function notificarEventoPushARepresentantes({
  tipo = 'generico',
  estudianteIds = [],
  titulo,
  cuerpo,
  url,
  tag
} = {}) {
  const idsEst = [...new Set((estudianteIds || []).filter(Boolean))];
  if (!idsEst.length) return { enviados: 0, motivo: 'sin_estudiantes' };
  let usuarioIds = [];
  try {
    usuarioIds = await usuariosDeRepresentantes(idsEst);
  } catch (e) {
    console.warn('[pushEventos] representantes:', e?.message || e);
    return { enviados: 0, error: e?.message || String(e) };
  }
  return notificarEventoPush({ tipo, usuarioIds, titulo, cuerpo, url, tag });
}
