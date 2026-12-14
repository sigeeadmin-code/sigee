/**
 * Cliente PayPhone (Ecuador) para cobros en línea del plantel.
 * Docs típicas: preparar botón → redirección → confirmar con transactionId.
 * Montos en centavos de USD.
 */

const URL_PREPARE = {
  pruebas: 'https://pay.payphonetodoesposible.com/api/button/Prepare',
  produccion: 'https://pay.payphonetodoesposible.com/api/button/Prepare'
};
const URL_CONFIRM = {
  pruebas: 'https://pay.payphonetodoesposible.com/api/button/V2/Confirm',
  produccion: 'https://pay.payphonetodoesposible.com/api/button/V2/Confirm'
};

function aCentavos(usd) {
  return Math.round(Number(usd) * 100);
}

/**
 * @param {object} cfg  { token, store_id, modo, response_url, cancel_url }
 * @param {object} intento { id, client_tx_id, monto, estudiante }
 */
export async function payphonePreparar(cfg, intento, meta = {}) {
  const modo = cfg.modo === 'produccion' ? 'produccion' : 'pruebas';
  const amount = aCentavos(intento.monto);
  if (!(amount > 0)) throw new Error('Monto inválido para PayPhone.');
  if (!cfg.token || !cfg.store_id) throw new Error('Falta Store ID o Token de PayPhone en la configuración del plantel.');

  const body = {
    amount,
    amountWithoutTax: amount,
    tax: 0,
    service: 0,
    tip: 0,
    currency: 'USD',
    storeId: cfg.store_id,
    clientTransactionId: intento.client_tx_id,
    reference: meta.referencia || `SIGEE-${intento.client_tx_id.slice(0, 12)}`,
    responseUrl: cfg.response_url || meta.responseUrl,
    cancellationUrl: cfg.cancel_url || meta.cancelUrl || cfg.response_url
  };

  const resp = await fetch(URL_PREPARE[modo], {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${cfg.token}`
    },
    body: JSON.stringify(body)
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    const msg = data?.message || data?.error || `PayPhone Prepare falló (${resp.status})`;
    throw new Error(typeof msg === 'string' ? msg : JSON.stringify(msg));
  }
  // Respuestas habituales: paymentId + payWithCard / paymentUrl
  const paymentId = data.paymentId || data.paymentID || data.id;
  const paymentUrl = data.payWithCard || data.paymentUrl || data.url || data.redirectTo;
  if (!paymentId || !paymentUrl) {
    throw new Error('PayPhone no devolvió paymentId o URL de pago. Revisa credenciales y modo (pruebas/producción).');
  }
  return { providerTxId: String(paymentId), paymentUrl, raw: data };
}

/** Confirma el estado de una transacción PayPhone (tras retorno o webhook). */
export async function payphoneConfirmar(cfg, { id, clientTxId }) {
  const modo = cfg.modo === 'produccion' ? 'produccion' : 'pruebas';
  if (!cfg.token) throw new Error('Falta Token de PayPhone.');
  const body = id ? { id: Number(id) } : { clientTxId };
  const resp = await fetch(URL_CONFIRM[modo], {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${cfg.token}`
    },
    body: JSON.stringify(body)
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    const msg = data?.message || data?.error || `PayPhone Confirm falló (${resp.status})`;
    throw new Error(typeof msg === 'string' ? msg : JSON.stringify(msg));
  }
  // statusCode: 3 = Approved (según docs PayPhone)
  const statusCode = Number(data.statusCode ?? data.status ?? -1);
  const aprobado = statusCode === 3 || String(data.transactionStatus || '').toLowerCase() === 'approved';
  return {
    aprobado,
    statusCode,
    transactionId: data.transactionId || data.id,
    clientTxId: data.clientTransactionId || clientTxId,
    amount: data.amount != null ? Number(data.amount) / 100 : null,
    raw: data
  };
}
