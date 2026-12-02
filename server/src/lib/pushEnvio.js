/**
 * SIGEE · Motor de envío de notificaciones Push (Web Push con VAPID).
 *
 * Variables de entorno (Railway): VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY y, recomendado, VAPID_SUBJECT (mailto:…).
 *
 * Reglas de este motor:
 *  - Solo se desactiva una suscripción cuando el servicio push responde 404 o 410 (dispositivo dado de baja).
 *    Cualquier otro error (red, 5xx, claves mal configuradas) NO desactiva a nadie.
 *  - Las respuestas devuelven solo conteos y motivos agregados: nunca ids de usuarios ni errores crudos,
 *    porque el resultado se devuelve al navegador del docente que guarda la asistencia.
 *  - Los envíos se hacen en tandas pequeñas con tiempo máximo, para no frenar el guardado de la asistencia.
 */
import { supabase } from './supabase.js';

export const PREF_DEFAULT = { faltas_atrasos: true };
export const TTL_SEGUNDOS = 24 * 60 * 60;   // un aviso de asistencia caduca a las 24 h si el dispositivo está apagado
export const TIMEOUT_MS = 8000;
export const TANDA = 8;

export function pushWebConfigurado() {
  return Boolean(process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY);
}

/** Solo rutas internas del sitio («/mi-asistencia»); cualquier otra cosa vuelve a «/». */
export function urlInterna(url) {
  const u = String(url || '/');
  return /^\/(?!\/)/.test(u) && !/[\r\n\\]/.test(u) ? u.slice(0, 300) : '/';
}

/** El servicio push avisa de que el dispositivo ya no existe con 404 o 410. */
export function debeDesactivar(err) {
  const c = Number(err?.statusCode);
  return c === 404 || c === 410;
}

export function quiereAviso(preferencias, clave) {
  if (!clave) return true;
  return { ...PREF_DEFAULT, ...(preferencias || {}) }[clave] !== false;
}

export function construirMensaje({ titulo, cuerpo, url, tag }) {
  return JSON.stringify({
    titulo: String(titulo || 'SIGEE').slice(0, 120),
    cuerpo: String(cuerpo || '').slice(0, 300),
    url: urlInterna(url),
    tag: String(tag || 'sigee').slice(0, 100),
    icon: '/icons/icon-192.png',
    badge: '/icons/badge-96.png'
  });
}

let webPush = null;
async function getWebPush() {
  if (webPush) return webPush;
  try {
    const mod = await import('web-push');
    const wp = mod.default || mod;            // web-push es CommonJS: la API vive en .default
    wp.setVapidDetails(process.env.VAPID_SUBJECT || 'mailto:soporte@sigee.local', process.env.VAPID_PUBLIC_KEY, process.env.VAPID_PRIVATE_KEY);
    webPush = wp;                             // solo se guarda si la configuración fue válida
    return wp;
  } catch (e) {
    console.warn('[pushEnvio] web-push no disponible o claves VAPID inválidas:', e.message);
    return null;
  }
}

/**
 * Envía un push a una lista de usuario_id.
 * @param {string[]} usuarioIds
 * @param {{ titulo: string, cuerpo: string, url?: string, tag?: string, preferencia?: string }} payload
 * @param {{ db?: object, wp?: object }} deps  (inyectables para pruebas)
 * @returns {{ enviados: number, fallidos: number, omitidos: number, motivos: Record<string, number> }}
 */
export async function enviarPushAUsuarios(usuarioIds, payload, deps = {}) {
  const db = deps.db || supabase;
  const r = { enviados: 0, fallidos: 0, omitidos: 0, motivos: {} };
  const omitir = (motivo, n = 1) => { r.omitidos += n; r.motivos[motivo] = (r.motivos[motivo] || 0) + n; };
  const ids = [...new Set((usuarioIds || []).filter(Boolean))];
  if (!ids.length) return r;

  const { data: subs, error } = await db
    .from('push_subscriptions')
    .select('id, usuario_id, plataforma, endpoint, p256dh, auth_key, preferencias')
    .in('usuario_id', ids)
    .eq('activo', true);
  if (error) { console.warn('[pushEnvio] no se pudieron leer suscripciones:', error.message); omitir('No se pudo leer las suscripciones', ids.length); return r; }
  if (!subs?.length) { omitir('Sin dispositivos con notificaciones activas', ids.length); return r; }

  const destinos = [];
  for (const s of subs) {
    if (!quiereAviso(s.preferencias, payload?.preferencia)) { omitir('El usuario desactivó este tipo de aviso'); continue; }
    if (s.plataforma !== 'web' || !s.endpoint || !s.p256dh || !s.auth_key) { omitir('Dispositivo no compatible'); continue; }
    destinos.push(s);
  }
  if (!destinos.length) return r;
  if (!deps.wp && !pushWebConfigurado()) { omitir('Notificaciones push no configuradas en el servidor', destinos.length); return r; }
  const wp = deps.wp || await getWebPush();
  if (!wp) { omitir('Motor de notificaciones no disponible', destinos.length); return r; }

  const mensaje = construirMensaje(payload || {});
  const ok = [], baja = [];
  for (let i = 0; i < destinos.length; i += TANDA) {
    const lote = destinos.slice(i, i + TANDA);
    const res = await Promise.allSettled(lote.map(s => wp.sendNotification(
      { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth_key } }, mensaje, { TTL: TTL_SEGUNDOS, urgency: 'normal', timeout: TIMEOUT_MS })));
    res.forEach((x, k) => {
      if (x.status === 'fulfilled') { r.enviados++; ok.push(lote[k].id); return; }
      r.fallidos++;
      if (debeDesactivar(x.reason)) baja.push(lote[k].id);
      console.warn('[pushEnvio] fallo de envío (código ' + (x.reason?.statusCode ?? 'sin código') + ')');
    });
  }
  const ahora = new Date().toISOString();
  try {
    if (ok.length) await db.from('push_subscriptions').update({ ultimo_uso: ahora }).in('id', ok);
    if (baja.length) await db.from('push_subscriptions').update({ activo: false, updated_at: ahora }).in('id', baja);
  } catch (e) { console.warn('[pushEnvio] no se pudo actualizar el estado de las suscripciones:', e?.message || e); }
  return r;
}

/**
 * Para cada estudiante, los usuarios (profiles.id) de sus representantes. Devuelve Map(estudiante_id -> [profile_id]).
 * Vínculo oficial: representantes.profile_id. Respaldo: representantes SIN cuenta enlazada se buscan por correo,
 * solo entre perfiles con rol «padre» de la MISMA institución.
 */
export async function usuariosPorEstudiante(estudianteIds, db = supabase) {
  const mapa = new Map();
  const ids = [...new Set((estudianteIds || []).filter(Boolean))];
  if (!ids.length) return mapa;
  const { data: vinc, error } = await db
    .from('representantes_estudiantes')
    .select('estudiante_id, representantes(id, institucion_id, profile_id, email, activo)')
    .in('estudiante_id', ids);
  if (error) { console.warn('[pushEnvio] no se pudieron leer los representantes:', error.message); return mapa; }

  const agregar = (est, uid) => { if (!mapa.has(est)) mapa.set(est, new Set()); mapa.get(est).add(uid); };
  const sinCuenta = [];
  for (const v of vinc || []) {
    const rep = v.representantes;
    if (!rep || rep.activo === false) continue;
    if (rep.profile_id) agregar(v.estudiante_id, rep.profile_id);
    else if (rep.email && rep.institucion_id) sinCuenta.push({ est: v.estudiante_id, email: String(rep.email).trim().toLowerCase(), inst: rep.institucion_id });
  }
  if (sinCuenta.length) {
    const { data: perfiles, error: e2 } = await db
      .from('profiles').select('id, email, institucion_id').eq('rol', 'padre').in('email', [...new Set(sinCuenta.map(x => x.email))]);
    if (e2) console.warn('[pushEnvio] no se pudo buscar cuentas por correo:', e2.message);
    for (const p of perfiles || []) {
      const email = String(p.email || '').trim().toLowerCase();
      for (const x of sinCuenta) if (x.email === email && x.inst === p.institucion_id) agregar(x.est, p.id);
    }
  }
  return new Map([...mapa].map(([est, set]) => [est, [...set]]));
}

/** Lista plana de usuarios de los representantes (sin distinguir de qué estudiante). */
export async function usuariosDeRepresentantes(estudianteIds, db = supabase) {
  const m = await usuariosPorEstudiante(estudianteIds, db);
  return [...new Set([...m.values()].flat())];
}
