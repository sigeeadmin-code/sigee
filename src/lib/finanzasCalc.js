// Cálculos puros del módulo financiero del plantel (sin red ni React): se prueban en tests/finanzasCalc.test.mjs.
// La base de datos es la que manda (mora, saldos y asientos); aquí solo se muestran y se dan vistas previas.
import { urlWhatsApp, fechaCorta } from './fichaAsistencia.js';

export const r2 = n => Math.round((Number(n) || 0) * 100) / 100;
export const dinero = n => new Intl.NumberFormat('es-EC', { style: 'currency', currency: 'USD' }).format(Number(n) || 0);

export const saldoCuota = c => Math.max(0, r2((c.valor || 0) - (c.descuento || 0) + (c.mora || 0) - (c.pagado || 0)));

export function nombreCuota(c) {
  if (c.concepto) return c.concepto;
  if (c.tipo === 'matricula') return 'Matrícula';
  if (c.tipo === 'pension') return `Pensión ${c.num}`;
  if (c.tipo === 'convenio') return `Convenio cuota ${c.num}`;
  return 'Rubro';
}

/** Estado que se muestra: «vencida» si ya pasó el vencimiento y queda saldo (aunque la base aún no lo haya recalculado). */
export function estadoCuota(c, hoy = new Date().toISOString().slice(0, 10)) {
  if (['pagada', 'condonada', 'convenio'].includes(c.estado)) return c.estado;
  if (saldoCuota(c) <= 0) return 'pagada';
  if ((c.vencimiento || '') < hoy) return 'vencida';
  return c.pagado > 0 ? 'parcial' : 'pendiente';
}

const PESO_TIPO = { matricula: 0, pension: 1 };
/** Mismo orden que usa la base al repartir un cobro: vencimiento, matrícula primero, número. */
export function ordenarCuotasParaCobro(cuotas) {
  return [...cuotas].sort((a, b) =>
    (a.vencimiento || '').localeCompare(b.vencimiento || '')
    || (PESO_TIPO[a.tipo] ?? 2) - (PESO_TIPO[b.tipo] ?? 2)
    || (a.num || 0) - (b.num || 0));
}

/** Vista previa de a qué cuotas irá un monto. Es una estimación: la base recalcula la mora al cobrar. */
export function repartirPago(cuotas, monto) {
  let resto = r2(monto);
  const aplicaciones = [];
  for (const c of ordenarCuotasParaCobro(cuotas.filter(x => !['pagada', 'condonada', 'convenio'].includes(x.estado)))) {
    if (resto <= 0.009) break;
    const saldo = saldoCuota(c);
    if (saldo <= 0) continue;
    const aplica = Math.min(resto, saldo);
    aplicaciones.push({ cuota: c, monto: r2(aplica), salda: r2(aplica) >= saldo });
    resto = r2(resto - aplica);
  }
  return { aplicaciones, sobrante: Math.max(0, resto) };
}

/** Precio final → base + IVA (el precio de un rubro ya incluye el IVA). */
export function desgloseIva(total, ivaPct) {
  const t = r2(total);
  const base = ivaPct > 0 ? r2(t / (1 + ivaPct / 100)) : t;
  return { base, iva: r2(t - base), total: t };
}

export function resumenEstadoCuenta(cuotas, hoy) {
  let total = 0, pagado = 0, pendiente = 0, vencido = 0, vencidas = 0;
  for (const c of cuotas) {
    if (c.estado === 'condonada') continue;
    total += (c.valor || 0) - (c.descuento || 0);
    pagado += c.pagado || 0;
    const s = saldoCuota(c);
    pendiente += s;
    if (s > 0 && estadoCuota(c, hoy) === 'vencida') { vencido += s; vencidas++; }
  }
  return { total: r2(total), pagado: r2(pagado), pendiente: r2(pendiente), vencido: r2(vencido), vencidas };
}

export function textoRecordatorio({ colegio, estudiante, representante, cuotas, cuentas = [], hoy }) {
  const pend = ordenarCuotasParaCobro(cuotas.filter(c => saldoCuota(c) > 0));
  const venc = pend.filter(c => estadoCuota(c, hoy) === 'vencida');
  const lista = (venc.length ? venc : pend).slice(0, 6).map(c => `• ${nombreCuota(c)} (vence ${fechaCorta(c.vencimiento)}): ${dinero(saldoCuota(c))}`).join('\n');
  const total = r2(pend.reduce((s, c) => s + saldoCuota(c), 0));
  const saludo = representante ? `Estimado/a ${representante}` : 'Estimado/a representante';
  const dest = cuentas.slice(0, 2).map(c => `${c.banco} ${c.tipo_cuenta} N.º ${c.numero} (${c.titular})`).join('; ');
  const cabeza = venc.length ? `registra valores vencidos` : `tiene valores por pagar`;
  return [
    `${saludo}: ${colegio} le informa que ${estudiante} ${cabeza}.`, '', lista,
    '', `Total pendiente: ${dinero(total)}.`,
    dest ? `Puede pagar por transferencia o depósito a: ${dest}, y reportar el comprobante desde SIGEE (Mis pagos).` : 'Puede reportar su pago desde SIGEE (Mis pagos) o acercarse a Colecturía.',
    'Si ya realizó el pago, por favor ignore este mensaje.'
  ].join('\n');
}

export function urlWhatsAppRecordatorio(telefono, datos) {
  return urlWhatsApp(telefono, textoRecordatorio(datos));
}

export const RECIBO_AVISO = 'Documento interno de cobro. No reemplaza a la factura electrónica autorizada por el SRI.';

/* ── Identidad tributaria (SRI) ── */
/** RUC ecuatoriano: 13 dígitos, provincia 01-24 o 30, y establecimiento distinto de 000. Validación de forma (no consulta al SRI). */
export function rucValido(ruc) {
  const r = String(ruc || '').trim();
  if (!/^\d{13}$/.test(r)) return false;
  const prov = Number(r.slice(0, 2));
  if (!((prov >= 1 && prov <= 24) || prov === 30)) return false;
  if (Number(r[2]) === 7 || Number(r[2]) === 8) return false;
  return Number(r.slice(10)) >= 1;
}

export const CATEGORIAS_RUBRO = {
  util: ['Útiles y material', '4.1.06'], uniforme: ['Uniformes', '4.1.04'], transporte: ['Transporte', '4.1.05'],
  alimentacion: ['Alimentación', '4.1.07'], actividad: ['Actividades y cursos', '4.1.03'], otro: ['Otros servicios', '4.3.01']
};

/* ── Conciliación con el extracto bancario ── */
const numeros = linea => (String(linea).match(/\d[\d.,]*/g) || []).map(t => {
  const limpio = t.includes(',') && t.includes('.') ? (t.lastIndexOf(',') > t.lastIndexOf('.') ? t.replace(/\./g, '').replace(',', '.') : t.replace(/,/g, ''))
    : t.includes(',') ? (/,\d{1,2}$/.test(t) ? t.replace(',', '.') : t.replace(/,/g, '')) : t;
  return Number(limpio);
}).filter(n => Number.isFinite(n));
const compacta = t => String(t || '').toLowerCase().replace(/[^a-z0-9]/g, '');

/**
 * Empareja los pagos del sistema con las líneas del extracto: la línea debe contener la referencia bancaria Y el monto exacto.
 * Cada línea del extracto se usa una sola vez. Devuelve los ids a conciliar y los pagos sin pareja.
 */
export function emparejarExtracto(textoCsv, pagos) {
  const lineas = String(textoCsv || '').split(/\r?\n/).filter(l => l.trim()).map(l => ({ crudo: l, compacta: compacta(l), nums: numeros(l), usada: false }));
  const ids = [], sinPareja = [];
  for (const p of pagos) {
    const ref = compacta(p.referencia_bancaria);
    const hit = ref.length >= 4 ? lineas.find(l => !l.usada && l.compacta.includes(ref) && l.nums.some(n => Math.abs(n - Number(p.monto)) < 0.005)) : null;
    if (hit) { hit.usada = true; ids.push(p.id); } else sinPareja.push(p);
  }
  return { ids, sinPareja };
}
