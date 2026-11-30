/**
 * SIGEE · Motor de envío Push (Web Push + FCM)
 * - Web: usa la librería `web-push` con claves VAPID
 * - FCM: listo para Firebase Admin cuando exista la app nativa
 *
 * Variables de entorno (Railway):
 *   VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT
 *   (opcionales FCM) FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, FIREBASE_PRIVATE_KEY
 */
import { supabase } from './supabase.js';

const PREF_DEFAULT = {
  clases_sin_registro: true,
  faltas_atrasos: true,
  comunicados_importantes: true,
  oficios_accion: true,
  resumen_diario: false
};

export function pushWebConfigurado() {
  return Boolean(process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY);
}

export function pushFcmConfigurado() {
  return Boolean(
    process.env.FIREBASE_PROJECT_ID &&
    process.env.FIREBASE_CLIENT_EMAIL &&
    process.env.FIREBASE_PRIVATE_KEY
  );
}

let webPushMod = null;
async function getWebPush() {
  if (webPushMod) return webPushMod;
  try {
    webPushMod = await import('web-push');
    webPushMod.setVapidDetails(
      process.env.VAPID_SUBJECT || 'mailto:soporte@sigee.local',
      process.env.VAPID_PUBLIC_KEY,
      process.env.VAPID_PRIVATE_KEY
    );
    return webPushMod;
  } catch (e) {
    console.warn('[pushEnvio] web-push no disponible:', e.message);
    return null;
  }
}

/**
 * Envía un push a una lista de usuario_id (auth.users).
 * Respeta preferencias de cada suscripción.
 *
 * @param {string[]} usuarioIds
 * @param {{ titulo: string, cuerpo: string, url?: string, tag?: string, preferencia?: string }}
 *   preferencia: clave en preferencias (ej. 'faltas_atrasos'). Si no se indica, se envía a todos.
 * @returns {{ enviados: number, fallidos: number, omitidos: number, detalle: object[] }}
 */
export async function enviarPushAUsuarios(usuarioIds, payload) {
  const resultado = { enviados: 0, fallidos: 0, omitidos: 0, detalle: [] };
  const ids = [...new Set((usuarioIds || []).filter(Boolean))];
  if (!ids.length) return resultado;

  const titulo = String(payload?.titulo || 'SIGEE').slice(0, 120);
  const cuerpo = String(payload?.cuerpo || '').slice(0, 300);
  const url = payload?.url || '/';
  const tag = payload?.tag || 'sigee';
  const prefKey = payload?.preferencia || null;

  const { data: subs, error } = await supabase
    .from('push_subscriptions')
    .select('id, usuario_id, plataforma, endpoint, p256dh, auth, fcm_token, preferencias')
    .in('usuario_id', ids)
    .eq('activo', true);

  if (error) {
    console.warn('[pushEnvio] no se pudieron leer suscripciones:', error.message);
    resultado.omitidos = ids.length;
    resultado.detalle.push({ motivo: error.message });
    return resultado;
  }

  if (!subs?.length) {
    resultado.omitidos = ids.length;
    resultado.detalle.push({ motivo: 'Sin suscripciones activas' });
    return resultado;
  }

  const mensajeWeb = JSON.stringify({
    titulo,
    cuerpo,
    body: cuerpo,
    url,
    tag,
    icon: '/icon-192.png'
  });

  for (const sub of subs) {
    const prefs = { ...PREF_DEFAULT, ...(sub.preferencias || {}) };
    if (prefKey && prefs[prefKey] === false) {
      resultado.omitidos++;
      resultado.detalle.push({ usuario_id: sub.usuario_id, motivo: `Preferencia ${prefKey} desactivada` });
      continue;
    }

    try {
      if (sub.plataforma === 'web' && sub.endpoint && sub.p256dh && sub.auth) {
        if (!pushWebConfigurado()) {
          resultado.omitidos++;
          resultado.detalle.push({ usuario_id: sub.usuario_id, motivo: 'VAPID no configurado' });
          continue;
        }
        const wp = await getWebPush();
        if (!wp) {
          resultado.omitidos++;
          resultado.detalle.push({ usuario_id: sub.usuario_id, motivo: 'Módulo web-push no instalado' });
          continue;
        }
        await wp.sendNotification(
          { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
          mensajeWeb
        );
        resultado.enviados++;
        resultado.detalle.push({ usuario_id: sub.usuario_id, plataforma: 'web', ok: true });
        // Marcar último uso (no bloqueante)
        supabase
          .from('push_subscriptions')
          .update({ ultimo_uso: new Date().toISOString() })
          .eq('id', sub.id)
          .then(() => {})
          .catch(() => {});
      } else if ((sub.plataforma === 'android' || sub.plataforma === 'ios') && sub.fcm_token) {
        // FCM: cuando Firebase Admin esté configurado
        if (!pushFcmConfigurado()) {
          resultado.omitidos++;
          resultado.detalle.push({ usuario_id: sub.usuario_id, motivo: 'FCM no configurado aún' });
          continue;
        }
        // Placeholder: integrar firebase-admin aquí
        // await admin.messaging().send({ token: sub.fcm_token, notification: { title: titulo, body: cuerpo }, data: { url } })
        resultado.omitidos++;
        resultado.detalle.push({ usuario_id: sub.usuario_id, motivo: 'FCM Admin pendiente de cablear' });
      } else {
        resultado.omitidos++;
        resultado.detalle.push({ usuario_id: sub.usuario_id, motivo: 'Suscripción incompleta' });
      }
    } catch (err) {
      const msg = err?.message || String(err);
      // Suscripción expirada o inválida → desactivar
      if (/410|404|gone|unsubscribed|invalid/i.test(msg)) {
        await supabase
          .from('push_subscriptions')
          .update({ activo: false, updated_at: new Date().toISOString() })
          .eq('id', sub.id);
      }
      resultado.fallidos++;
      resultado.detalle.push({ usuario_id: sub.usuario_id, ok: false, error: msg });
      console.warn('[pushEnvio] fallo', sub.usuario_id, msg);
    }
  }

  return resultado;
}

/**
 * Resuelve usuario_id de representantes a partir de estudiante_ids.
 * Intenta: representantes.usuario_id, o perfiles/usuarios con el mismo email.
 */
export async function usuariosDeRepresentantes(estudianteIds) {
  const ids = [...new Set((estudianteIds || []).filter(Boolean))];
  if (!ids.length) return [];

  const { data: vinc } = await supabase
    .from('representantes_estudiantes')
    .select('estudiante_id, representantes(id, email, usuario_id)')
    .in('estudiante_id', ids);

  const userIds = new Set();
  const emails = new Set();

  for (const v of vinc || []) {
    const r = v.representantes;
    if (!r) continue;
    if (r.usuario_id) userIds.add(r.usuario_id);
    const em = String(r.email || '').trim().toLowerCase();
    if (em) emails.add(em);
  }

  // Buscar perfiles/usuarios por email si no hay usuario_id directo
  if (emails.size) {
    try {
      const { data: perfiles } = await supabase
        .from('perfiles')
        .select('id, email')
        .in('email', [...emails]);
      for (const p of perfiles || []) {
        if (p.id) userIds.add(p.id);
      }
    } catch {
      // Si la columna email no existe en perfiles, no es crítico
    }
  }

  return [...userIds];
}
