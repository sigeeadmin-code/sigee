import { Router } from 'express';
import { requireAuth } from '../lib/auth.js';
import { enviarPushAUsuarios, pushWebConfigurado } from '../lib/pushEnvio.js';

export const pushRouter = Router();

// GET /push/estado — ¿está configurado el envío? Devuelve la clave PÚBLICA VAPID (es pública por diseño),
// así el navegador no necesita una variable VITE_ aparte ni un redeploy del frontend al configurar las claves.
pushRouter.get('/estado', requireAuth, (_req, res) => {
  const configurado = pushWebConfigurado();
  res.json({ configurado, clavePublica: configurado ? process.env.VAPID_PUBLIC_KEY : null });
});

// POST /push/prueba — envía una notificación de prueba a los dispositivos del PROPIO usuario (nunca a otros).
pushRouter.post('/prueba', requireAuth, async (req, res) => {
  if (!pushWebConfigurado()) return res.status(501).json({ error: 'Las notificaciones push aún no están configuradas en el servidor.' });
  const r = await enviarPushAUsuarios([req.profile.id], {
    titulo: 'Prueba de SIGEE',
    cuerpo: 'Si ves este mensaje, las notificaciones funcionan en este dispositivo.',
    url: '/',
    tag: 'sigee-prueba'
  });
  if (r.enviados === 0) {
    const motivo = Object.keys(r.motivos)[0];
    return res.status(409).json({ error: motivo ? `No se pudo enviar: ${motivo}.` : 'No se pudo enviar la notificación de prueba.', ...r });
  }
  res.json(r);
});
