import { Router } from 'express';
import { requireAuth } from '../lib/auth.js';
import { enviarPushAUsuarios, pushWebConfigurado } from '../lib/pushEnvio.js';
import { notificarEventoPushARepresentantes, notificarEventoPush } from '../lib/pushEventos.js';

export const pushRouter = Router();

pushRouter.get('/estado', requireAuth, (_req, res) => {
  const configurado = pushWebConfigurado();
  res.json({ configurado, clavePublica: configurado ? process.env.VAPID_PUBLIC_KEY : null });
});

pushRouter.post('/prueba', requireAuth, async (req, res) => {
  if (!pushWebConfigurado()) return res.status(501).json({ error: 'Las notificaciones push aún no están configuradas en el servidor.' });
  const r = await enviarPushAUsuarios([req.profile.id], {
    titulo: 'Prueba de SIGEE',
    cuerpo: 'Si ves este mensaje, las notificaciones funcionan en este dispositivo.',
    url: '/',
    tag: 'sigee-prueba'
  });
  if (r.enviados === 0) {
    const motivo = Object.keys(r.motivos || {})[0];
    return res.status(409).json({ error: motivo ? `No se pudo enviar: ${motivo}.` : 'No se pudo enviar la notificación de prueba.', ...r });
  }
  res.json(r);
});

pushRouter.post('/evento', requireAuth, async (req, res) => {
  try {
    const rol = req.profile?.rolDb || req.profile?.rol;
    const ok = ['super_admin', 'admin_plantel', 'secretario', 'inspector_general', 'supervisor_plantel', 'docente'].includes(rol);
    if (!ok) return res.status(403).json({ error: 'No autorizado a emitir este aviso.' });
    const { tipo, estudianteIds, usuarioIds, titulo, cuerpo, url } = req.body || {};
    if (!titulo) return res.status(400).json({ error: 'Falta título.' });
    let r;
    if (Array.isArray(estudianteIds) && estudianteIds.length) {
      r = await notificarEventoPushARepresentantes({ tipo: tipo || 'generico', estudianteIds, titulo, cuerpo, url });
    } else if (Array.isArray(usuarioIds) && usuarioIds.length) {
      r = await notificarEventoPush({ tipo: tipo || 'generico', usuarioIds, titulo, cuerpo, url });
    } else {
      return res.status(400).json({ error: 'Indica estudianteIds o usuarioIds.' });
    }
    res.json(r || { ok: true });
  } catch (e) {
    console.warn('[push/evento]', e?.message || e);
    res.status(500).json({ error: 'No se pudo enviar el aviso.' });
  }
});
