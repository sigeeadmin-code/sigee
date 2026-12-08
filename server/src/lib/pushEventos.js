/**
 * SIGEE · Eventos push en tiempo real (capa sobre pushEnvio).
 * Asistencia ya notifica vía notificacionesAsistencia.js al guardar faltas/atrasos.
 * Este módulo centraliza OTROS avisos: CRM, oficios, calificaciones, genéricos.
 *
 * Uso:
 *   import { notificarEventoPush } from './pushEventos.js';
 *   await notificarEventoPush({ tipo: 'crm_seguimiento', usuarioIds, titulo, cuerpo, url });
 *   await notificarEventoPushARepresentantes({ tipo: 'calificacion_alerta', estudianteIds, titulo, cuerpo, url });
 */
import { enviarPushAUsuarios, usuariosDeRepresentantes, construirMensaje } from './pushEnvio.js';

/** Claves de preferencia alineadas con el panel del representante. */
export const TIPOS_PUSH = {
  faltas_atrasos: {
    pref: 'faltas_atrasos',
    tag: 'asistencia',
    urlDefault: '/mi-asistencia'
  },
  crm_seguimiento: {
    pref: 'crm_seguimiento',
    tag: 'crm',
    urlDefault: '/'
  },
  oficio: {
    pref: 'oficios',
    tag: 'oficio',
    urlDefault: '/'
  },
  calificacion_alerta: {
    pref: 'calificaciones',
    tag: 'nota',
    urlDefault: '/calificaciones'
  },
  comunicado: {
    pref: 'comunicados',
    tag: 'comunicado',
    urlDefault: '/comunicados'
  },
  generico: {
    pref: null,
    tag: 'sigee',
    urlDefault: '/'
  }
};

/**
 * Envía push inmediato a una lista de profile ids.
 * No lanza: devuelve el resumen de enviarPushAUsuarios o { omitido }.
 */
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

/**
 * Resuelve representantes de los estudiantes y envía el push en el momento.
 */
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

export { construirMensaje };
