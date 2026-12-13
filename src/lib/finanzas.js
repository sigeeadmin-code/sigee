// Acceso a datos del módulo financiero del PLANTEL (cobros a estudiantes). Cada colegio ve y maneja solo lo suyo:
// el aislamiento por institución lo garantiza la base (RLS + fin_acceso). Toda escritura contable pasa por funciones SQL.
import { supabase } from './supabase.js';
import { crearClienteBackend } from './backend.js';
import { API_URL } from './data.js';

const llamarBackend = crearClienteBackend({
  apiUrl: API_URL,
  getSession: () => supabase.auth.getSession(),
  refreshSession: () => supabase.auth.refreshSession()
});

const orFail = ({ data, error }) => { if (error) throw new Error(error.message); return data; };
const rpc = (fn, args) => supabase.rpc(fn, args).then(orFail);

export const anioLectivoActual = () => {
  const d = new Date(), a = d.getFullYear();
  return d.getMonth() >= 7 ? `${a}-${a + 1}` : `${a - 1}-${a}`;
};

/* ── Configuración del colegio ── */
export const inicializarPlanCuentas = inst => rpc('financiero_sembrar_plan', { p_inst: inst });
export const fetchPlanCuentas = inst => supabase.from('financiero_cuentas').select('codigo').eq('institucion_id', inst).limit(1).then(orFail);

export const fetchEmisor = inst => supabase.from('financiero_emisor').select('*').eq('institucion_id', inst).maybeSingle().then(orFail);
export async function guardarEmisor(inst, campos, userId) {
  const fila = { ...campos, institucion_id: inst, updated_at: new Date().toISOString(), updated_by: userId };
  for (const k of Object.keys(fila)) if (fila[k] === '') fila[k] = null;
  return orFail(await supabase.from('financiero_emisor').upsert(fila, { onConflict: 'institucion_id' }).select().single());
}

export const fetchCuentasCobro = inst => supabase.from('financiero_cuentas_cobro').select('*').eq('institucion_id', inst).order('created_at').then(orFail);
export const guardarCuentaCobro = (inst, c) => supabase.from('financiero_cuentas_cobro').upsert({ ...c, institucion_id: inst }).select().single().then(orFail);

export const fetchConfigCobros = (inst, anio) => supabase.from('financiero_config_cobros').select('*').eq('institucion_id', inst).eq('anio_lectivo', anio).order('nivel', { nullsFirst: true }).then(orFail);
export const guardarConfigCobros = (inst, c) => supabase.from('financiero_config_cobros').upsert({ ...c, institucion_id: inst }).select().single().then(orFail);
export const borrarConfigCobros = id => supabase.from('financiero_config_cobros').delete().eq('id', id).then(orFail);

/* ── Rubros ── */
export const fetchRubros = inst => supabase.from('financiero_rubros').select('*').eq('institucion_id', inst).order('nombre').then(orFail);
export const guardarRubro = (inst, r) => supabase.from('financiero_rubros').upsert({ ...r, institucion_id: inst }).select().single().then(orFail);
export const asignarRubro = (rubroId, anio, estudiantes, vencimiento, valor, concepto) =>
  rpc('financiero_asignar_rubro', { p_rubro: rubroId, p_anio: anio, p_estudiantes: estudiantes, p_vencimiento: vencimiento, p_valor: valor ?? null, p_concepto: concepto || null });

/* ── Cronograma masivo y cartera ── */
export const cronogramaMasivo = (inst, anio, fechaInicio, gradoId, paraleloId) =>
  rpc('financiero_generar_cronograma_masivo', { p_inst: inst, p_anio: anio, p_fecha_inicio: fechaInicio, p_grado: gradoId || null, p_paralelo: paraleloId || null });
export const fetchCartera = (inst, anio) => rpc('financiero_cartera', { p_inst: inst, p_anio: anio || null });

/* ── Estudiantes (puente con módulo Estudiantes / matrículas) ── */
export async function buscarEstudiantes(inst, texto) {
  const t = String(texto || '').replace(/[,()%*\\"'`;:]/g, ' ').trim();
  if (t.length < 2) return [];
  const palabras = t.split(/\s+/).filter(Boolean);
  const p = palabras.sort((a, b) => b.length - a.length)[0];
  const filas = orFail(await supabase.from('estudiantes').select('id, nombres, apellidos, cedula').eq('institucion_id', inst).eq('activo', true)
    .or(`nombres.ilike.%${p}%,apellidos.ilike.%${p}%,cedula.ilike.%${p}%`).limit(60));
  return filas;
}
export async function fetchEstudiantesConCurso(inst) {
  // Matrícula activa del plantel + curso/paralelo cuando existan en el esquema.
  // Es el puente entre el módulo Estudiantes y Finanzas del plantel.
  let m;
  try {
    m = orFail(await supabase.from('matriculas').select(
      'estudiante_id, grado_id, paralelo_id, estudiantes!inner(id, nombres, apellidos, cedula, institucion_id, activo), grados(nombre), paralelos(nombre)'
    ).eq('estado', 'activa').eq('estudiantes.institucion_id', inst).limit(5000));
  } catch {
    m = orFail(await supabase.from('matriculas').select(
      'estudiante_id, grado_id, paralelo_id, estudiantes!inner(id, nombres, apellidos, cedula, institucion_id, activo)'
    ).eq('estado', 'activa').eq('estudiantes.institucion_id', inst).limit(5000));
  }
  return m.map(x => ({
    id: x.estudiante_id,
    grado_id: x.grado_id,
    paralelo_id: x.paralelo_id,
    nombres: x.estudiantes?.nombres,
    apellidos: x.estudiantes?.apellidos,
    cedula: x.estudiantes?.cedula,
    curso: x.grados?.nombre || '',
    paralelo: x.paralelos?.nombre || '',
  }));
}

/* ── Estado de cuenta, cobro y anulación ── */
export async function fetchEstadoCuenta(estudianteId, { refrescar = false } = {}) {
  if (refrescar) await rpc('financiero_refrescar_estudiante', { p_estudiante: estudianteId });
  const cuotas = orFail(await supabase.from('financiero_cuotas').select('*').eq('estudiante_id', estudianteId).order('anio_lectivo', { ascending: false }).order('vencimiento').order('num'));
  const ids = cuotas.map(c => c.id);
  const pagos = ids.length ? orFail(await supabase.from('financiero_pagos').select('*').in('cuota_id', ids).order('created_at', { ascending: false })) : [];
  return { cuotas, pagos };
}
export const recalcularMora = inst => rpc('financiero_recalcular_mora', { p_inst: inst });
export const cobrarEstudiante = (estudianteId, monto, metodo, fecha, o = {}) =>
  rpc('financiero_cobrar_estudiante', { p_estudiante: estudianteId, p_monto: monto, p_metodo: metodo, p_fecha: fecha, p_adjunto: o.adjunto || null, p_cuotas: o.cuotas || null, p_banco: o.banco || null, p_referencia: o.referencia || null });
export const anularPago = (pagoId, motivo) => rpc('financiero_anular_pago', { p_pago: pagoId, p_motivo: motivo });
export const aplicarBeca = (cuotaId, tipo, valor, motivo) => rpc('financiero_aplicar_beca', { p_cuota: cuotaId, p_tipo: tipo, p_valor: valor, p_motivo: motivo });

/* ── Transferencias reportadas ── */
export const fetchReportes = (inst, estado) => {
  let q = supabase.from('financiero_pagos_reportados').select('*, estudiantes(nombres, apellidos, cedula)').eq('institucion_id', inst).order('created_at', { ascending: false }).limit(300);
  if (estado) q = q.eq('estado', estado);
  return q.then(orFail);
};
export const fetchMisReportes = estudianteIds => estudianteIds.length
  ? supabase.from('financiero_pagos_reportados').select('*').in('estudiante_id', estudianteIds).order('created_at', { ascending: false }).then(orFail) : Promise.resolve([]);
export const resolverReporte = (id, aprobar, notas) => rpc('financiero_resolver_reporte', { p_id: id, p_aprobar: aprobar, p_notas: notas || null });

const EXT_OK = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'application/pdf': 'pdf' };
export async function subirComprobante(inst, estudianteId, archivo) {
  const ext = EXT_OK[archivo.type];
  if (!ext) throw new Error('El comprobante debe ser una imagen (JPG, PNG, WEBP) o un PDF.');
  if (archivo.size > 5 * 1024 * 1024) throw new Error('El comprobante supera los 5 MB.');
  const ruta = `${inst}/${estudianteId}/${crypto.randomUUID()}.${ext}`;
  const { error } = await supabase.storage.from('comprobantes-pago').upload(ruta, archivo, { contentType: archivo.type, upsert: false });
  if (error) throw new Error('No se pudo subir el comprobante: ' + error.message);
  return ruta;
}
export async function urlComprobante(ruta) {
  if (!ruta) return null;
  const { data, error } = await supabase.storage.from('comprobantes-pago').createSignedUrl(ruta, 300);
  return error ? null : data.signedUrl;
}
export async function reportarPago(p) {
  return rpc('financiero_reportar_pago', {
    p_estudiante: p.estudianteId, p_monto: p.monto, p_metodo: p.metodo, p_fecha: p.fecha, p_banco: p.banco || null,
    p_referencia: p.referencia, p_adjunto_path: p.adjuntoPath || null, p_observacion: p.observacion || null, p_cuotas: p.cuotas || null
  });
}

/* ── Conciliación ── */
export const fetchPagosBancarios = (inst, desde) => supabase.from('financiero_pagos')
  .select('id, fecha, monto, metodo, comprobante_num, banco, referencia_bancaria, conciliado, conciliado_en, anulado, cuota_id, financiero_cuotas(estudiante_id, concepto, tipo, num, estudiantes(nombres, apellidos))')
  .eq('institucion_id', inst).in('metodo', ['transferencia', 'deposito']).eq('anulado', false).gte('fecha', desde).order('fecha', { ascending: false }).limit(1000).then(orFail);
export const conciliarPagos = (ids, valor = true) => rpc('financiero_conciliar', { p_pagos: ids, p_valor: valor });

/* ── Recordatorios ── */
export const fetchRecordatorios = (inst, limite = 100) => supabase.from('financiero_recordatorios').select('*, estudiantes(nombres, apellidos)').eq('institucion_id', inst).order('fecha_hora', { ascending: false }).limit(limite).then(orFail);
export const registrarRecordatorio = (inst, r, userId) => supabase.from('financiero_recordatorios').insert({
  institucion_id: inst, estudiante_id: r.estudianteId, cuota_id: r.cuotaId || null, canal: r.canal, destinatario: r.destinatario || null,
  mensaje: r.mensaje || null, estado: r.estado || 'generado', usuario_id: userId }).then(orFail);
export const enviarRecordatorio = (estudianteId, canal) => llamarBackend('POST', '/finanzas/recordatorio', { estudiante_id: estudianteId, canal });
export const estadoEnvios = () => llamarBackend('GET', '/finanzas/estado');

/* ── Datos del recibo ── */
export async function fetchDatosRecibo(inst) {
  const [i, e] = await Promise.all([
    supabase.from('instituciones').select('nombre, amie, direccion, telefono, canton, logo_url').eq('id', inst).maybeSingle().then(orFail),
    fetchEmisor(inst)
  ]);
  return { colegio: i, emisor: e };
}
