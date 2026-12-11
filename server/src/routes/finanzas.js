import { Router } from 'express';
import { requireAuth, requireRole } from '../lib/auth.js';
import { supabase } from '../lib/supabase.js';
import { correoConfigurado, enviarCorreo, correoValido } from '../lib/correo.js';
import { enviarPushAUsuarios, pushWebConfigurado, usuariosDeRepresentantes } from '../lib/pushEnvio.js';
import { construirRecordatorio } from '../lib/recordatorioPago.js';

export const finanzasRouter = Router();
const ROLES = ['admin_plantel', 'contador_plantel'];

// GET /finanzas/estado — qué canales de recordatorio están disponibles (sin exponer claves).
finanzasRouter.get('/estado', requireAuth, requireRole(...ROLES), (_req, res) => res.json({ correo: correoConfigurado(), push: pushWebConfigurado() }));

// POST /finanzas/recordatorio  body: { estudiante_id, canal: 'email' | 'push' }
// Destinatarios, montos y cuentas se leen aquí de la base (nunca del cliente) y solo de la institución del usuario.
finanzasRouter.post('/recordatorio', requireAuth, requireRole(...ROLES), async (req, res) => {
  const { estudiante_id: estId, canal } = req.body || {};
  if (!estId || !['email', 'push'].includes(canal)) return res.status(400).json({ error: 'Faltan estudiante_id o canal (email o push).' });
  if (req.demo?.es_demo) return res.status(403).json({ error: 'Los envíos están desactivados en la demostración.' });
  if (canal === 'email' && !correoConfigurado()) return res.status(501).json({ error: 'El envío de correo aún no está configurado en el servidor. Pide al administrador de SIGEE que lo active.' });
  if (canal === 'push' && !pushWebConfigurado()) return res.status(501).json({ error: 'Las notificaciones push aún no están configuradas en el servidor.' });

  const { data: est } = await supabase.from('estudiantes').select('id, institucion_id, nombres, apellidos').eq('id', estId).maybeSingle();
  if (!est) return res.status(404).json({ error: 'Estudiante no encontrado.' });
  if (est.institucion_id !== req.profile.institucion_id) return res.status(403).json({ error: 'Ese estudiante no pertenece a tu institución.' });

  const hoy = new Date().toISOString().slice(0, 10);
  const [{ data: cuotas, error: eC }, { data: cuentas }, { data: inst }, { data: vinc }] = await Promise.all([
    supabase.from('financiero_cuotas').select('id, tipo, num, concepto, valor, descuento, mora, pagado, estado, vencimiento').eq('estudiante_id', est.id).in('estado', ['pendiente', 'parcial', 'vencida']),
    supabase.from('financiero_cuentas_cobro').select('banco, tipo_cuenta, numero, titular').eq('institucion_id', est.institucion_id).eq('activa', true),
    supabase.from('instituciones').select('nombre').eq('id', est.institucion_id).maybeSingle(),
    supabase.from('representantes_estudiantes').select('representantes(nombres, apellidos, email, activo)').eq('estudiante_id', est.id)
  ]);
  if (eC) return res.status(500).json({ error: 'No se pudieron leer las cuotas.' });
  const reps = (vinc || []).map(v => v.representantes).filter(r => r && r.activo !== false);
  const rep = reps[0] ? `${reps[0].nombres || ''} ${reps[0].apellidos || ''}`.trim() : '';
  const msg = construirRecordatorio({ colegio: inst?.nombre || 'El colegio', estudiante: `${est.nombres} ${est.apellidos}`.trim(), representante: rep, cuotas, cuentas: cuentas || [], hoy });
  if (!msg) return res.status(422).json({ error: 'Este estudiante no tiene valores pendientes.' });

  const registrar = (estado, destinatario) => supabase.from('financiero_recordatorios').insert({
    institucion_id: est.institucion_id, estudiante_id: est.id, canal, destinatario: destinatario || null, mensaje: msg.texto.slice(0, 2000), estado, usuario_id: req.profile.id
  }).then(({ error }) => { if (error) console.error('[finanzas] no se pudo registrar el recordatorio', error.message); });

  if (canal === 'email') {
    const destinos = [...new Set(reps.map(r => String(r.email || '').trim().toLowerCase()).filter(correoValido))].slice(0, 2);
    if (!destinos.length) return res.status(422).json({ error: 'El representante no tiene un correo válido registrado. Agrégalo en el módulo de Estudiantes.' });
    try {
      await enviarCorreo({ to: destinos, subject: msg.asunto, html: msg.html, text: msg.texto, replyTo: req.user.email, nombreRemitente: inst?.nombre });
    } catch (err) {
      console.error('[finanzas] fallo al enviar correo', err.codigo || '', err.status || '', err.message);
      await registrar('fallido', destinos.join(', '));
      return res.status(err.codigo === 'proveedor' ? 502 : 500).json({ error: 'No se pudo enviar el correo: ' + err.message });
    }
    await registrar('enviado', destinos.join(', '));
    return res.status(201).json({ enviado: true, destinos });
  }

  const usuarios = await usuariosDeRepresentantes([est.id]);
  const r = await enviarPushAUsuarios(usuarios, { titulo: 'Recordatorio de pago', cuerpo: msg.pushCuerpo, url: '/mis-pagos', tag: 'pago-' + est.id, preferencia: 'pagos' });
  if (r.enviados === 0) {
    await registrar('fallido', null);
    const motivo = Object.keys(r.motivos)[0];
    return res.status(409).json({ error: motivo ? `No se pudo enviar: ${motivo}.` : 'No se pudo enviar la notificación.', ...r });
  }
  await registrar('enviado', `${r.enviados} dispositivo(s)`);
  res.status(201).json(r);
});
