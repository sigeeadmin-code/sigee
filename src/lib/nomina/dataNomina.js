/**
 * SIGEE · Carga/guarda datos de nómina (Supabase).
 * Requiere migración 2026-12-08_nomina_aditiva.sql + B2 trabajadores.
 */
import { supabase } from '../supabase.js';
import { calcularRol, construirAsientoContable, filasArchivoBancario, round2 } from './calcularRol.js';

export function periodoActual() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export async function fetchParametrosAnio(anio) {
  const { data, error } = await supabase.from('parametros_anuales').select('*').eq('anio', anio).maybeSingle();
  if (error) throw new Error(error.message);
  return data || {
    anio,
    sbu: 482,
    pct_iess_personal: 0.0945,
    pct_iess_patronal: 0.1115,
    pct_fondo_reserva: 0.083333
  };
}

export async function fetchModelosContratacion() {
  const { data, error } = await supabase.from('modelos_contratacion').select('*').eq('activo', true).order('codigo');
  if (error) throw new Error(error.message);
  return data || [];
}

export async function fetchTrabajadoresNomina(institucionId) {
  const { data, error } = await supabase
    .from('trabajadores')
    .select(`
      id, cedula, nombres, apellidos, banco, cuenta_bancaria, tipo_cuenta, activo,
      contratos_laborales (
        id, sueldo_base, valor_hora, horas_mensuales, activo, modelo_id,
        modelos_contratacion ( id, codigo, nombre, tipo_pago, formula_base, aplica_iess, aplica_beneficios, cuenta_gasto_codigo )
      )
    `)
    .eq('institucion_id', institucionId)
    .eq('activo', true)
    .order('apellidos');
  if (error) throw new Error(error.message);
  return (data || []).map(t => {
    const c = (t.contratos_laborales || []).find(x => x.activo) || (t.contratos_laborales || [])[0] || null;
    return {
      ...t,
      nombre: `${t.apellidos || ''} ${t.nombres || ''}`.trim(),
      contrato: c,
      modelo: c?.modelos_contratacion || { codigo: 'FIJO', aplica_iess: true, aplica_beneficios: true, tipo_pago: 'dependencia' }
    };
  });
}

export async function fetchOAbrirPeriodo(institucionId, periodo) {
  const [anio, mes] = periodo.split('-').map(Number);
  const { data: existente } = await supabase
    .from('periodos_nomina')
    .select('*')
    .eq('institucion_id', institucionId)
    .eq('periodo', periodo)
    .maybeSingle();
  if (existente) return existente;
  const { data, error } = await supabase
    .from('periodos_nomina')
    .insert({ institucion_id: institucionId, periodo, anio, mes, estado: 'abierto' })
    .select()
    .single();
  if (error) throw new Error(error.message);
  return data;
}

export async function fetchNovedades(institucionId, periodo) {
  const { data, error } = await supabase
    .from('novedades_nomina')
    .select('*')
    .eq('institucion_id', institucionId)
    .eq('periodo', periodo);
  if (error) throw new Error(error.message);
  return data || [];
}

export async function upsertNovedad(institucionId, trabajadorId, periodo, campos) {
  const fila = {
    institucion_id: institucionId,
    trabajador_id: trabajadorId,
    periodo,
    dias_trabajados: campos.dias_trabajados ?? 30,
    horas_dictadas: campos.horas_dictadas ?? 0,
    horas_suplementarias: campos.horas_suplementarias ?? 0,
    horas_extraordinarias: campos.horas_extraordinarias ?? 0,
    bonos: campos.bonos ?? 0,
    anticipos: campos.anticipos ?? 0,
    prestamos_iess: campos.prestamos_iess ?? 0,
    retencion_ir: campos.retencion_ir ?? 0,
    otros_descuentos: campos.otros_descuentos ?? 0,
    estado: campos.estado || 'borrador'
  };
  const { data, error } = await supabase
    .from('novedades_nomina')
    .upsert(fila, { onConflict: 'trabajador_id,periodo' })
    .select()
    .single();
  if (error) throw new Error(error.message);
  return data;
}

export async function fetchRolesPeriodo(institucionId, periodo) {
  const { data, error } = await supabase
    .from('roles_pago')
    .select('*, trabajadores ( id, nombres, apellidos, cedula, banco, cuenta_bancaria, tipo_cuenta )')
    .eq('institucion_id', institucionId)
    .eq('periodo', periodo)
    .order('created_at');
  if (error) throw new Error(error.message);
  return data || [];
}

/** Genera o regenera roles del periodo para todos los trabajadores activos con contrato. */
export async function generarRolesPeriodo(institucionId, periodo, { provisionar_decimos = false } = {}) {
  const anio = Number(periodo.slice(0, 4));
  const [parametros, trabajadores, novedades] = await Promise.all([
    fetchParametrosAnio(anio),
    fetchTrabajadoresNomina(institucionId),
    fetchNovedades(institucionId, periodo)
  ]);
  const novMap = new Map(novedades.map(n => [n.trabajador_id, n]));
  const generados = [];

  for (const t of trabajadores) {
    if (!t.contrato) continue;
    const nov = novMap.get(t.id) || {
      dias_trabajados: 30,
      horas_dictadas: t.contrato.horas_mensuales || 0,
      horas_suplementarias: 0,
      horas_extraordinarias: 0,
      bonos: 0,
      anticipos: 0,
      prestamos_iess: 0,
      retencion_ir: 0,
      otros_descuentos: 0
    };
    const calc = calcularRol({
      contrato: t.contrato,
      modelo: t.modelo,
      novedad: nov,
      parametros,
      flags: { provisionar_decimos, acumula_fondos_reserva: false }
    });
    const fila = {
      institucion_id: institucionId,
      trabajador_id: t.id,
      periodo,
      modelo_codigo: calc.modelo_codigo,
      ingresos_gravables: calc.ingresos_gravables,
      ingresos_no_gravables: calc.ingresos_no_gravables,
      aporte_iess_personal: calc.aporte_iess_personal,
      aporte_iess_patronal: calc.aporte_iess_patronal,
      decimo_tercero: calc.decimo_tercero,
      decimo_cuarto: calc.decimo_cuarto,
      fondo_reserva: calc.fondo_reserva,
      total_descuentos: calc.total_descuentos,
      total_egresos_patronales: calc.total_egresos_patronales,
      liquido_a_pagar: calc.liquido_a_pagar,
      detalle_json: calc.detalle,
      estado_pago: 'pendiente'
    };
    const { data, error } = await supabase
      .from('roles_pago')
      .upsert(fila, { onConflict: 'trabajador_id,periodo' })
      .select()
      .single();
    if (error) throw new Error(`${t.nombre}: ${error.message}`);
    generados.push({ ...data, trabajador: t });
  }
  return generados;
}

export async function marcarRolesPagados(institucionId, periodo) {
  const hoy = new Date().toISOString().slice(0, 10);
  const { error } = await supabase
    .from('roles_pago')
    .update({ estado_pago: 'pagado', fecha_pago: hoy })
    .eq('institucion_id', institucionId)
    .eq('periodo', periodo)
    .eq('estado_pago', 'pendiente');
  if (error) throw new Error(error.message);
}

export function construirAsientoDesdeRoles(periodo, roles) {
  return construirAsientoContable({ periodo, roles });
}

export async function guardarAsientoSiCuadrado(institucionId, asiento) {
  if (!asiento?.cuadrado) throw new Error('El asiento no está cuadrado (Debe ≠ Haber). No se guarda.');
  const { data: cab, error } = await supabase
    .from('asientos_contables')
    .insert({
      institucion_id: institucionId,
      periodo: asiento.periodo,
      glosa: asiento.glosa,
      total_debe: asiento.total_debe,
      total_haber: asiento.total_haber,
      cuadrado: true,
      estado: 'cuadrado'
    })
    .select()
    .single();
  if (error) throw new Error(error.message);
  const dets = (asiento.lineas || []).map(l => ({
    asiento_id: cab.id,
    cuenta_codigo: l.cuenta_codigo,
    cuenta_nombre: l.cuenta_nombre,
    debe: l.debe,
    haber: l.haber
  }));
  if (dets.length) {
    const { error: e2 } = await supabase.from('asientos_detalle').insert(dets);
    if (e2) throw new Error(e2.message);
  }
  return cab;
}

export function descargarCsvBancario(rolesConTrabajador, periodo) {
  const filas = filasArchivoBancario(
    (rolesConTrabajador || []).map(r => ({
      cedula: r.trabajadores?.cedula || r.trabajador?.cedula,
      nombres: r.trabajadores?.nombres || r.trabajador?.nombres,
      apellidos: r.trabajadores?.apellidos || r.trabajador?.apellidos,
      banco: r.trabajadores?.banco || r.trabajador?.banco,
      cuenta_bancaria: r.trabajadores?.cuenta_bancaria || r.trabajador?.cuenta_bancaria,
      tipo_cuenta: r.trabajadores?.tipo_cuenta || r.trabajador?.tipo_cuenta,
      liquido_a_pagar: r.liquido_a_pagar
    }))
  );
  const header = 'cedula,nombre,banco,cuenta,tipo_cuenta,valor';
  const body = filas.map(f =>
    [f.cedula, `"${(f.nombre || '').replace(/"/g, '')}"`, f.banco, f.cuenta, f.tipo_cuenta, f.valor].join(',')
  ).join('\n');
  const blob = new Blob([[header, body].filter(Boolean).join('\n')], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `nomina_banco_${periodo}.csv`;
  a.click();
  URL.revokeObjectURL(a.href);
  return filas.length;
}

export { round2, calcularRol, construirAsientoContable, filasArchivoBancario };
