import { Router } from 'express';
import { requireAuth, requireRole } from '../lib/auth.js';
import { supabase as admin } from '../lib/supabase.js';
import { payphonePreparar, payphoneConfirmar } from '../lib/pasarelaPayPhone.js';

export const pasarelaRouter = Router();

function nuevoClientTxId() {
  return `sg${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
}

async function cfgPlantel(instId) {
  const { data, error } = await admin.from('financiero_pasarela_config').select('*').eq('institucion_id', instId).maybeSingle();
  if (error) throw new Error(error.message);
  return data;
}

/** GET /pasarela/config — estado sin secretos */
pasarelaRouter.get('/config', requireAuth, requireRole('admin_plantel', 'contador_plantel', 'secretario', 'super_admin'), async (req, res) => {
  try {
    const inst = req.profile?.institucion_id;
    if (!inst && req.profile?.rol !== 'super_admin') return res.status(400).json({ error: 'Sin institución.' });
    const instId = req.query.inst || inst;
    const cfg = await cfgPlantel(instId);
    if (!cfg) return res.json({ proveedor: 'ninguno', activo: false, configurado: false });
    res.json({
      proveedor: cfg.proveedor,
      activo: cfg.activo,
      modo: cfg.modo,
      configurado: !!(cfg.token && (cfg.store_id || cfg.merchant_id)),
      store_id: cfg.store_id ? '••••' + String(cfg.store_id).slice(-4) : null,
      tiene_token: !!cfg.token
    });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

/** POST /pasarela/config — guardar credenciales del plantel */
pasarelaRouter.post('/config', requireAuth, requireRole('admin_plantel', 'contador_plantel', 'super_admin'), async (req, res) => {
  try {
    const inst = req.body.institucion_id || req.profile?.institucion_id;
    if (!inst) return res.status(400).json({ error: 'institucion_id requerido.' });
    const b = req.body || {};
    const fila = {
      institucion_id: inst,
      proveedor: b.proveedor || 'payphone',
      activo: !!b.activo,
      modo: b.modo === 'produccion' ? 'produccion' : 'pruebas',
      response_url: b.response_url || null,
      cancel_url: b.cancel_url || null,
      updated_at: new Date().toISOString(),
      updated_by: req.profile?.id || null
    };
    // Solo actualiza secretos si vienen no vacíos (evita borrar al guardar otros campos)
    if (b.store_id) fila.store_id = String(b.store_id).trim();
    if (b.token) fila.token = String(b.token).trim();
    if (b.merchant_id) fila.merchant_id = String(b.merchant_id).trim();
    if (b.login) fila.login = String(b.login).trim();
    if (b.secret_key) fila.secret_key = String(b.secret_key).trim();
    if (b.webhook_secret) fila.webhook_secret = String(b.webhook_secret).trim();

    const { data, error } = await admin.from('financiero_pasarela_config').upsert(fila, { onConflict: 'institucion_id' }).select().single();
    if (error) throw new Error(error.message);
    res.json({ ok: true, proveedor: data.proveedor, activo: data.activo, modo: data.modo });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

/**
 * POST /pasarela/iniciar
 * body: { estudiante_id, monto, cuota_ids?: uuid[], response_url?, cancel_url? }
 */
pasarelaRouter.post('/iniciar', requireAuth, async (req, res) => {
  try {
    const inst = req.profile?.institucion_id;
    if (!inst) return res.status(400).json({ error: 'Sin institución en el perfil.' });
    const { estudiante_id, monto, cuota_ids = [], response_url, cancel_url } = req.body || {};
    if (!estudiante_id) return res.status(400).json({ error: 'estudiante_id requerido.' });
    const m = Number(monto);
    if (!(m > 0)) return res.status(400).json({ error: 'Monto inválido.' });

    const cfg = await cfgPlantel(inst);
    if (!cfg?.activo || cfg.proveedor === 'ninguno') {
      return res.status(400).json({ error: 'La pasarela de pagos no está activa en este plantel. Configúrala en Finanzas → Configuración.' });
    }

    const client_tx_id = nuevoClientTxId();
    const { data: intento, error: eIns } = await admin.from('financiero_intentos_pago').insert({
      institucion_id: inst,
      estudiante_id,
      monto: m,
      cuota_ids: cuota_ids || [],
      proveedor: cfg.proveedor,
      estado: 'pendiente',
      client_tx_id,
      created_by: req.profile?.id || null,
      raw_request: { monto: m, cuota_ids }
    }).select().single();
    if (eIns) throw new Error(eIns.message);

    let prep;
    if (cfg.proveedor === 'payphone') {
      prep = await payphonePreparar(cfg, intento, { responseUrl: response_url || cfg.response_url, cancelUrl: cancel_url || cfg.cancel_url });
    } else {
      throw new Error(`Proveedor «${cfg.proveedor}» aún no implementado en el servidor. Usa PayPhone o desactiva la pasarela.`);
    }

    const { data: upd, error: eUp } = await admin.from('financiero_intentos_pago').update({
      estado: 'redirigido',
      provider_tx_id: prep.providerTxId,
      payment_url: prep.paymentUrl,
      raw_response: prep.raw,
      updated_at: new Date().toISOString()
    }).eq('id', intento.id).select().single();
    if (eUp) throw new Error(eUp.message);

    res.json({
      intento_id: upd.id,
      client_tx_id: upd.client_tx_id,
      payment_url: upd.payment_url,
      provider_tx_id: upd.provider_tx_id
    });
  } catch (e) {
    console.error('[pasarela/iniciar]', e);
    res.status(400).json({ error: e.message || 'No se pudo iniciar el pago.' });
  }
});

/**
 * POST /pasarela/confirmar
 * Tras el retorno del usuario desde PayPhone (o consulta manual).
 * body: { client_tx_id } o { provider_tx_id }
 */
pasarelaRouter.post('/confirmar', requireAuth, async (req, res) => {
  try {
    const inst = req.profile?.institucion_id;
    const { client_tx_id, provider_tx_id } = req.body || {};
    if (!client_tx_id && !provider_tx_id) return res.status(400).json({ error: 'client_tx_id o provider_tx_id requerido.' });

    let q = admin.from('financiero_intentos_pago').select('*');
    if (client_tx_id) q = q.eq('client_tx_id', client_tx_id);
    else q = q.eq('provider_tx_id', String(provider_tx_id));
    if (inst) q = q.eq('institucion_id', inst);
    const { data: intento, error } = await q.maybeSingle();
    if (error) throw new Error(error.message);
    if (!intento) return res.status(404).json({ error: 'Intento de pago no encontrado.' });
    if (intento.estado === 'aprobado') return res.json({ ok: true, estado: 'aprobado', ya_registrado: true });

    const cfg = await cfgPlantel(intento.institucion_id);
    if (!cfg) return res.status(400).json({ error: 'Sin configuración de pasarela.' });

    let conf;
    if (cfg.proveedor === 'payphone') {
      conf = await payphoneConfirmar(cfg, { id: intento.provider_tx_id, clientTxId: intento.client_tx_id });
    } else {
      throw new Error('Proveedor no soportado en confirmación.');
    }

    if (!conf.aprobado) {
      await admin.from('financiero_intentos_pago').update({
        estado: 'rechazado',
        raw_webhook: conf.raw,
        updated_at: new Date().toISOString()
      }).eq('id', intento.id);
      return res.json({ ok: false, estado: 'rechazado', detalle: conf.raw });
    }

    // Registrar cobro contable vía RPC existente
    const { data: cobro, error: eCob } = await admin.rpc('financiero_cobrar_estudiante', {
      p_estudiante: intento.estudiante_id,
      p_monto: Number(intento.monto),
      p_metodo: 'tarjeta',
      p_fecha: new Date().toISOString().slice(0, 10),
      p_adjunto: null,
      p_cuotas: intento.cuota_ids?.length ? intento.cuota_ids : null,
      p_banco: 'PayPhone',
      p_referencia: String(conf.transactionId || intento.provider_tx_id || '')
    });
    if (eCob) throw new Error('Pago aprobado en pasarela pero falló el registro contable: ' + eCob.message);

    const pagoIds = Array.isArray(cobro?.pagos) ? cobro.pagos.map(p => p.id) : [];
    await admin.from('financiero_intentos_pago').update({
      estado: 'aprobado',
      referencia: String(conf.transactionId || ''),
      pago_ids: pagoIds,
      raw_webhook: conf.raw,
      updated_at: new Date().toISOString()
    }).eq('id', intento.id);

    res.json({
      ok: true,
      estado: 'aprobado',
      comprobante: cobro?.comprobante || null,
      intento_id: intento.id
    });
  } catch (e) {
    console.error('[pasarela/confirmar]', e);
    res.status(400).json({ error: e.message || 'No se pudo confirmar el pago.' });
  }
});

/** Webhook público opcional (PayPhone puede notificar sin sesión de usuario) */
pasarelaRouter.post('/webhook/payphone', async (req, res) => {
  try {
    const body = req.body || {};
    const clientTxId = body.clientTransactionId || body.clientTxId;
    const paymentId = body.id || body.transactionId;
    if (!clientTxId && !paymentId) return res.status(400).json({ error: 'payload inválido' });

    let q = admin.from('financiero_intentos_pago').select('*');
    if (clientTxId) q = q.eq('client_tx_id', clientTxId);
    else q = q.eq('provider_tx_id', String(paymentId));
    const { data: intento } = await q.maybeSingle();
    if (!intento) return res.status(404).json({ error: 'intento no encontrado' });
    if (intento.estado === 'aprobado') return res.json({ ok: true });

    const cfg = await cfgPlantel(intento.institucion_id);
    const conf = await payphoneConfirmar(cfg, { id: intento.provider_tx_id, clientTxId: intento.client_tx_id });
    if (!conf.aprobado) {
      await admin.from('financiero_intentos_pago').update({ estado: 'rechazado', raw_webhook: body, updated_at: new Date().toISOString() }).eq('id', intento.id);
      return res.json({ ok: false });
    }
    const { data: cobro, error: eCob } = await admin.rpc('financiero_cobrar_estudiante', {
      p_estudiante: intento.estudiante_id,
      p_monto: Number(intento.monto),
      p_metodo: 'tarjeta',
      p_fecha: new Date().toISOString().slice(0, 10),
      p_adjunto: null,
      p_cuotas: intento.cuota_ids?.length ? intento.cuota_ids : null,
      p_banco: 'PayPhone',
      p_referencia: String(conf.transactionId || intento.provider_tx_id || '')
    });
    if (eCob) {
      console.error('[webhook] cobro', eCob);
      return res.status(500).json({ error: eCob.message });
    }
    await admin.from('financiero_intentos_pago').update({
      estado: 'aprobado',
      referencia: String(conf.transactionId || ''),
      pago_ids: Array.isArray(cobro?.pagos) ? cobro.pagos.map(p => p.id) : [],
      raw_webhook: body,
      updated_at: new Date().toISOString()
    }).eq('id', intento.id);
    res.json({ ok: true });
  } catch (e) {
    console.error('[pasarela/webhook]', e);
    res.status(500).json({ error: e.message });
  }
});
