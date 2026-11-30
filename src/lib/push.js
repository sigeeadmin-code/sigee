/**
 * SIGEE · Push unificado (Web Push + preparación FCM)
 * Cliente: registro de Service Worker, suscripción VAPID y preferencias.
 */

import { supabase } from './supabaseClient.js';

const VAPID_PUBLIC_KEY = import.meta.env.VITE_VAPID_PUBLIC_KEY || '';

function urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(base64);
  const arr = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) arr[i] = raw.charCodeAt(i);
  return arr;
}

function detectarDispositivo() {
  const ua = navigator.userAgent || '';
  let browser = 'Navegador';
  if (/edg/i.test(ua)) browser = 'Edge';
  else if (/chrome|crios/i.test(ua)) browser = 'Chrome';
  else if (/firefox|fxios/i.test(ua)) browser = 'Firefox';
  else if (/safari/i.test(ua) && !/chrome|crios/i.test(ua)) browser = 'Safari';

  let os = 'Desconocido';
  if (/windows/i.test(ua)) os = 'Windows';
  else if (/android/i.test(ua)) os = 'Android';
  else if (/iphone|ipad|ipod/i.test(ua)) os = 'iOS';
  else if (/mac/i.test(ua)) os = 'macOS';
  else if (/linux/i.test(ua)) os = 'Linux';

  return `${browser} · ${os}`;
}

export function pushSoportado() {
  return (
    typeof window !== 'undefined' &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window
  );
}

export function permisoActual() {
  if (!pushSoportado()) return 'unsupported';
  return Notification.permission; // 'default' | 'granted' | 'denied'
}

/** Registra el Service Worker y devuelve la registration */
export async function registrarServiceWorker() {
  if (!pushSoportado()) throw new Error('Este navegador no soporta notificaciones push.');
  const reg = await navigator.serviceWorker.register('/sw.js', { scope: '/' });
  await navigator.serviceWorker.ready;
  return reg;
}

/**
 * Solicita permiso, crea la suscripción Web Push y la guarda en Supabase.
 * @returns {{ ok: boolean, mensaje: string, subscription?: object }}
 */
export async function activarPushWeb({ institucionId } = {}) {
  if (!pushSoportado()) {
    return { ok: false, mensaje: 'Tu navegador no soporta notificaciones push.' };
  }
  if (!VAPID_PUBLIC_KEY) {
    return { ok: false, mensaje: 'Falta configurar VITE_VAPID_PUBLIC_KEY en el entorno.' };
  }

  const permiso = await Notification.requestPermission();
  if (permiso !== 'granted') {
    return {
      ok: false,
      mensaje: permiso === 'denied'
        ? 'Has bloqueado las notificaciones. Actívalas en la configuración del navegador.'
        : 'No se concedió el permiso de notificaciones.'
    };
  }

  const reg = await registrarServiceWorker();
  let sub = await reg.pushManager.getSubscription();
  if (!sub) {
    sub = await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY)
    });
  }

  const json = sub.toJSON();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, mensaje: 'Debes iniciar sesión.' };

  // Desactivar posibles suscripciones previas con el mismo endpoint
  await supabase
    .from('push_subscriptions')
    .update({ activo: false, updated_at: new Date().toISOString() })
    .eq('endpoint', json.endpoint);

  const fila = {
    usuario_id: user.id,
    institucion_id: institucionId || null,
    plataforma: 'web',
    endpoint: json.endpoint,
    p256dh: json.keys?.p256dh || null,
    auth: json.keys?.auth || null,
    user_agent: navigator.userAgent?.slice(0, 400) || null,
    dispositivo: detectarDispositivo(),
    activo: true,
    ultimo_uso: new Date().toISOString(),
    updated_at: new Date().toISOString()
  };

  const { error } = await supabase.from('push_subscriptions').insert(fila);
  if (error) {
    // Si ya existe (unique), reactivar
    if (/duplicate|unique/i.test(error.message)) {
      await supabase
        .from('push_subscriptions')
        .update({ ...fila, activo: true })
        .eq('endpoint', json.endpoint);
    } else {
      return { ok: false, mensaje: error.message };
    }
  }

  return { ok: true, mensaje: 'Notificaciones activadas en este dispositivo.', subscription: json };
}

/** Lista las suscripciones activas del usuario actual */
export async function listarMisSuscripciones() {
  const { data, error } = await supabase
    .from('push_subscriptions')
    .select('id, plataforma, dispositivo, endpoint, fcm_token, activo, ultimo_uso, created_at, preferencias')
    .eq('activo', true)
    .order('ultimo_uso', { ascending: false });
  if (error) throw error;
  return data || [];
}

/** Revoca (desactiva) una suscripción por id */
export async function revocarSuscripcion(id) {
  const { error } = await supabase
    .from('push_subscriptions')
    .update({ activo: false, updated_at: new Date().toISOString() })
    .eq('id', id);
  if (error) throw error;

  // Si es la suscripción actual del navegador, también desuscribirse del PushManager
  try {
    const reg = await navigator.serviceWorker.getRegistration();
    const sub = await reg?.pushManager?.getSubscription();
    if (sub) await sub.unsubscribe();
  } catch { /* no crítico */ }
}

/** Actualiza preferencias de tipos de aviso */
export async function guardarPreferenciasPush(id, preferencias) {
  const { error } = await supabase
    .from('push_subscriptions')
    .update({ preferencias, updated_at: new Date().toISOString() })
    .eq('id', id);
  if (error) throw error;
}

/** Placeholder para cuando exista la app nativa (FCM) */
export async function registrarTokenFCM({ token, plataforma, dispositivo, institucionId }) {
  if (!token || !['android', 'ios'].includes(plataforma)) {
    throw new Error('Token FCM o plataforma inválidos.');
  }
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error('Debes iniciar sesión.');

  const fila = {
    usuario_id: user.id,
    institucion_id: institucionId || null,
    plataforma,
    fcm_token: token,
    dispositivo: dispositivo || plataforma,
    activo: true,
    ultimo_uso: new Date().toISOString(),
    updated_at: new Date().toISOString()
  };

  // Upsert por token
  const { data: existente } = await supabase
    .from('push_subscriptions')
    .select('id')
    .eq('fcm_token', token)
    .maybeSingle();

  if (existente?.id) {
    await supabase.from('push_subscriptions').update(fila).eq('id', existente.id);
  } else {
    await supabase.from('push_subscriptions').insert(fila);
  }
  return { ok: true };
}
