/**
 * SIGEE · Notificaciones push (Web Push). Lado del navegador.
 *
 * - La clave pública VAPID la entrega el servidor (GET /push/estado): no hace falta una variable VITE_ ni un redeploy.
 * - El dispositivo se registra con la función de base de datos registrar_push_web(), que lo REASIGNA al usuario
 *   que inicia sesión (equipo compartido) y toma la institución de la sesión, no del cliente.
 * - Al cerrar sesión se llama desactivarPushDeEsteDispositivo() para que el usuario siguiente no reciba avisos ajenos.
 */
import { supabase } from './supabase.js';
import { API_URL } from './data.js';

export const PREFERENCIAS_PUSH = ['faltas_atrasos'];   // tipos de aviso que el servidor envía hoy

function urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(base64);
  const arr = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) arr[i] = raw.charCodeAt(i);
  return arr;
}

export function detectarDispositivo(ua = (typeof navigator !== 'undefined' && navigator.userAgent) || '') {
  let browser = 'Navegador';
  if (/edg/i.test(ua)) browser = 'Edge';
  else if (/chrome|crios/i.test(ua)) browser = 'Chrome';
  else if (/firefox|fxios/i.test(ua)) browser = 'Firefox';
  else if (/safari/i.test(ua)) browser = 'Safari';
  let os = 'Desconocido';
  if (/android/i.test(ua)) os = 'Android';
  else if (/iphone|ipad|ipod/i.test(ua)) os = 'iOS';
  else if (/windows/i.test(ua)) os = 'Windows';
  else if (/mac/i.test(ua)) os = 'macOS';
  else if (/linux/i.test(ua)) os = 'Linux';
  return `${browser} · ${os}`;
}

export function pushSoportado() {
  return typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
}

export function permisoActual() {
  if (!pushSoportado()) return 'unsupported';
  return Notification.permission; // 'default' | 'granted' | 'denied'
}

/** En iPhone/iPad las notificaciones web solo funcionan si SIGEE está instalado en la pantalla de inicio. */
export function requiereInstalarEnIOS() {
  if (typeof navigator === 'undefined') return false;
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent || '');
  const instalada = (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
  return ios && !instalada;
}

async function conSesion(ruta, opciones = {}) {
  const { data: sesion } = await supabase.auth.getSession();
  const token = sesion?.session?.access_token;
  if (!token) throw new Error('Sesión expirada. Vuelve a iniciar sesión.');
  const resp = await fetch(`${API_URL}${ruta}`, { ...opciones, headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}`, ...(opciones.headers || {}) } });
  const cuerpo = await resp.json().catch(() => ({}));
  if (!resp.ok) throw new Error(cuerpo.error || `Error del servidor (${resp.status}).`);
  return cuerpo;
}

/** { configurado, clavePublica } — si el servidor aún no tiene las claves VAPID, configurado es false. */
export function estadoServidorPush() { return conSesion('/push/estado'); }

export async function registrarServiceWorker() {
  if (!pushSoportado()) throw new Error('Este navegador no soporta notificaciones push.');
  const reg = await navigator.serviceWorker.register('/sw.js', { scope: '/' });
  await navigator.serviceWorker.ready;
  return reg;
}

/** Endpoint de la suscripción de ESTE navegador (o null). Sirve para saber cuál fila de la lista es «este equipo». */
export async function endpointActual() {
  try {
    if (!pushSoportado()) return null;
    const reg = await navigator.serviceWorker.getRegistration('/');
    const sub = await reg?.pushManager?.getSubscription();
    return sub?.endpoint || null;
  } catch { return null; }
}

function mismaClave(sub, bytes) {
  const actual = sub?.options?.applicationServerKey;
  if (!actual) return false;
  const a = new Uint8Array(actual);
  return a.length === bytes.length && a.every((v, i) => v === bytes[i]);
}

/** Pide permiso, suscribe este navegador y lo registra a nombre del usuario actual. */
export async function activarPushWeb() {
  if (!pushSoportado()) return { ok: false, mensaje: 'Tu navegador no soporta notificaciones push.' };
  if (requiereInstalarEnIOS()) return { ok: false, mensaje: 'En iPhone o iPad, primero instala SIGEE: toca Compartir y luego «Añadir a pantalla de inicio»; después ábrelo desde ese ícono.' };
  let estado;
  try { estado = await estadoServidorPush(); } catch (e) { return { ok: false, mensaje: e.message }; }
  if (!estado.configurado || !estado.clavePublica) return { ok: false, mensaje: 'Las notificaciones aún no están habilitadas en el servidor. Avisa al administrador.' };

  const permiso = await Notification.requestPermission();
  if (permiso !== 'granted') {
    return { ok: false, mensaje: permiso === 'denied'
      ? 'Bloqueaste las notificaciones. Actívalas en la configuración del sitio (candado junto a la dirección) y recarga la página.'
      : 'No se concedió el permiso de notificaciones.' };
  }

  const clave = urlBase64ToUint8Array(estado.clavePublica);
  const reg = await registrarServiceWorker();
  let sub = await reg.pushManager.getSubscription();
  if (sub && !mismaClave(sub, clave)) { try { await sub.unsubscribe(); } catch { /* se vuelve a crear */ } sub = null; }
  if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: clave });

  const json = sub.toJSON();
  const { error } = await supabase.rpc('registrar_push_web', {
    p_endpoint: json.endpoint, p_p256dh: json.keys?.p256dh, p_auth_key: json.keys?.auth,
    p_user_agent: (navigator.userAgent || '').slice(0, 400), p_dispositivo: detectarDispositivo()
  });
  if (error) return { ok: false, mensaje: error.message };
  return { ok: true, mensaje: 'Notificaciones activadas en este dispositivo.' };
}

/** Dispositivos activos del usuario actual (la RLS solo deja ver los propios). */
export async function listarMisSuscripciones() {
  const { data, error } = await supabase
    .from('push_subscriptions')
    .select('id, plataforma, dispositivo, endpoint, ultimo_uso, created_at, preferencias')
    .eq('activo', true)
    .order('ultimo_uso', { ascending: false });
  if (error) throw error;
  return data || [];
}

/** Desactiva un dispositivo. Solo se da de baja la suscripción de ESTE navegador si el dispositivo revocado es este. */
export async function revocarSuscripcion(id, endpoint) {
  const { error } = await supabase.from('push_subscriptions').update({ activo: false, updated_at: new Date().toISOString() }).eq('id', id);
  if (error) throw error;
  try {
    const actual = await endpointActual();
    if (actual && endpoint && actual === endpoint) {
      const reg = await navigator.serviceWorker.getRegistration('/');
      await (await reg?.pushManager?.getSubscription())?.unsubscribe();
    }
  } catch { /* no crítico */ }
}

/** Al cerrar sesión: este navegador deja de recibir avisos de la cuenta que se cierra. No bloquea más de 3 s. */
export async function desactivarPushDeEsteDispositivo() {
  try {
    const endpoint = await endpointActual();
    if (!endpoint) return;
    await Promise.race([
      supabase.rpc('desactivar_push_endpoint', { p_endpoint: endpoint }),
      new Promise(resolve => setTimeout(resolve, 3000))
    ]);
  } catch { /* el cierre de sesión nunca debe fallar por esto */ }
}

export async function guardarPreferenciasPush(id, preferencias) {
  const limpias = Object.fromEntries(PREFERENCIAS_PUSH.map(k => [k, preferencias?.[k] !== false]));
  const { error } = await supabase.from('push_subscriptions').update({ preferencias: limpias, updated_at: new Date().toISOString() }).eq('id', id);
  if (error) throw error;
}

/** Envía una notificación de prueba a los dispositivos del propio usuario. */
export function enviarPruebaPush() { return conSesion('/push/prueba', { method: 'POST' }); }
