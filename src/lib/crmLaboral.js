/**
 * SIGEE · CRM Laboral B2 — cliente de ficha y funciones del personal
 */
import { supabase } from './supabase.js';

export const TIPOS_VINCULACION = [
  { value: 'nombramiento', label: 'Nombramiento' },
  { value: 'contrato', label: 'Contrato' },
  { value: 'hora_clase', label: 'Hora clase' },
  { value: 'administrativo', label: 'Administrativo' },
  { value: 'otro', label: 'Otro' }
];

export async function fetchCargosPlantel(institucionId) {
  if (!institucionId) return [];
  const { data, error } = await supabase
    .from('cargos_plantel')
    .select('id, codigo, nombre, descripcion, es_docente, activo')
    .eq('institucion_id', institucionId)
    .order('nombre');
  if (error) throw new Error(error.message);
  return data || [];
}

export async function guardarCargoPlantel(institucionId, cargo) {
  const fila = {
    institucion_id: institucionId,
    codigo: (cargo.codigo || cargo.nombre || '').toLowerCase().replace(/\s+/g, '_').slice(0, 40),
    nombre: (cargo.nombre || '').trim(),
    descripcion: cargo.descripcion || null,
    es_docente: !!cargo.es_docente,
    activo: cargo.activo !== false
  };
  if (!fila.nombre) throw new Error('El nombre del cargo es obligatorio.');
  if (cargo.id) {
    const { data, error } = await supabase.from('cargos_plantel').update(fila).eq('id', cargo.id).select().single();
    if (error) throw new Error(error.message);
    return data;
  }
  const { data, error } = await supabase.from('cargos_plantel').insert(fila).select().single();
  if (error) throw new Error(error.message);
  return data;
}

export async function fetchTrabajadores(institucionId, { soloActivos = true } = {}) {
  if (!institucionId) return [];
  let q = supabase
    .from('trabajadores')
    .select(`
      id, cedula, nombres, apellidos, email, telefono, fecha_ingreso, fecha_salida,
      activo, tipo_vinculacion, regimen, banco, cuenta_bancaria, tipo_cuenta, notas,
      docente_id, user_id,
      trabajador_cargos ( id, principal, desde, hasta, cargo_id, cargos_plantel ( id, nombre, codigo ) ),
      contratos_laborales ( id, fecha_inicio, fecha_fin, sueldo_base, jornada, activo, observaciones, modelo_id, valor_hora, horas_mensuales )
    `)
    .eq('institucion_id', institucionId)
    .order('apellidos');
  if (soloActivos) q = q.eq('activo', true);
  const { data, error } = await q;
  if (error) throw new Error(error.message);
  return (data || []).map(t => ({
    ...t,
    nombre: `${t.apellidos || ''} ${t.nombres || ''}`.trim(),
    cargos: (t.trabajador_cargos || []).map(tc => ({
      id: tc.id,
      principal: tc.principal,
      desde: tc.desde,
      hasta: tc.hasta,
      cargo_id: tc.cargo_id,
      cargo: tc.cargos_plantel
    })),
    contratos: t.contratos_laborales || [],
    contratoActivo: (t.contratos_laborales || []).find(c => c.activo) || null
  }));
}

export async function fetchTrabajador(id) {
  const { data, error } = await supabase
    .from('trabajadores')
    .select(`
      id, institucion_id, cedula, nombres, apellidos, email, telefono, fecha_ingreso, fecha_salida,
      activo, tipo_vinculacion, regimen, banco, cuenta_bancaria, tipo_cuenta, notas, docente_id, user_id,
      trabajador_cargos ( id, principal, desde, hasta, cargo_id, cargos_plantel ( id, nombre, codigo ) ),
      contratos_laborales ( id, fecha_inicio, fecha_fin, sueldo_base, jornada, activo, observaciones, modelo_id, valor_hora, horas_mensuales )
    `)
    .eq('id', id)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) return null;
  return {
    ...data,
    nombre: `${data.apellidos || ''} ${data.nombres || ''}`.trim(),
    cargos: (data.trabajador_cargos || []).map(tc => ({
      id: tc.id, principal: tc.principal, desde: tc.desde, hasta: tc.hasta,
      cargo_id: tc.cargo_id, cargo: tc.cargos_plantel
    })),
    contratos: data.contratos_laborales || [],
    contratoActivo: (data.contratos_laborales || []).find(c => c.activo) || null
  };
}

export async function guardarTrabajador(institucionId, form) {
  const fila = {
    institucion_id: institucionId,
    cedula: (form.cedula || '').replace(/\D/g, '').slice(0, 13),
    nombres: (form.nombres || '').trim(),
    apellidos: (form.apellidos || '').trim(),
    email: form.email || null,
    telefono: form.telefono || null,
    fecha_ingreso: form.fecha_ingreso || null,
    fecha_salida: form.fecha_salida || null,
    activo: form.activo !== false,
    tipo_vinculacion: form.tipo_vinculacion || 'contrato',
    regimen: form.regimen || null,
    banco: form.banco || null,
    cuenta_bancaria: form.cuenta_bancaria || null,
    tipo_cuenta: form.tipo_cuenta || null,
    notas: form.notas || null,
    docente_id: form.docente_id || null
  };
  if (!fila.cedula || fila.cedula.length < 10) throw new Error('La cédula es obligatoria (mínimo 10 dígitos).');
  if (!fila.nombres || !fila.apellidos) throw new Error('Nombres y apellidos son obligatorios.');
  if (form.id) {
    const { data, error } = await supabase.from('trabajadores').update(fila).eq('id', form.id).select().single();
    if (error) throw new Error(error.message);
    return data;
  }
  const { data, error } = await supabase.from('trabajadores').insert(fila).select().single();
  if (error) throw new Error(error.message);
  return data;
}

export async function asignarCargoTrabajador(trabajadorId, cargoId, { principal = true, desde = null } = {}) {
  const fila = {
    trabajador_id: trabajadorId,
    cargo_id: cargoId,
    principal: !!principal,
    desde: desde || new Date().toISOString().slice(0, 10),
    hasta: null
  };
  const { data, error } = await supabase.from('trabajador_cargos').insert(fila).select().single();
  if (error) throw new Error(error.message);
  return data;
}

export async function quitarCargoTrabajador(trabajadorCargoId) {
  const { error } = await supabase.from('trabajador_cargos').delete().eq('id', trabajadorCargoId);
  if (error) throw new Error(error.message);
}

function numOpc(v) {
  if (v === '' || v == null) return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

/** Modelos de contratación (FIJO, HORA_CATEDRA, HONORARIOS) para elegir en el contrato. */
export async function fetchModelosContrato() {
  const { data, error } = await supabase.from('modelos_contratacion').select('id, codigo, nombre, tipo_pago').eq('activo', true).order('codigo');
  if (error) throw new Error(error.message);
  return data || [];
}

export async function guardarContratoLaboral(institucionId, trabajadorId, form) {
  const fila = {
    trabajador_id: trabajadorId,
    institucion_id: institucionId,
    fecha_inicio: form.fecha_inicio,
    fecha_fin: form.fecha_fin || null,
    sueldo_base: numOpc(form.sueldo_base),
    jornada: form.jornada || null,
    observaciones: form.observaciones || null,
    modelo_id: form.modelo_id || null,
    valor_hora: numOpc(form.valor_hora),
    horas_mensuales: numOpc(form.horas_mensuales),
    activo: form.activo !== false
  };
  if (!fila.fecha_inicio) throw new Error('La fecha de inicio del contrato es obligatoria.');
  for (const [k, etiqueta] of [['sueldo_base', 'El sueldo base'], ['valor_hora', 'El valor por hora'], ['horas_mensuales', 'Las horas mensuales']]) {
    if (fila[k] != null && (!Number.isFinite(fila[k]) || fila[k] < 0)) throw new Error(`${etiqueta} no puede ser negativo.`);
  }
  if (form.id) {
    const { data, error } = await supabase.from('contratos_laborales').update(fila).eq('id', form.id).select().single();
    if (error) throw new Error(error.message);
    return data;
  }
  // Solo un contrato activo por trabajador: se desactiva el vigente antes de insertar el nuevo.
  let previos = [];
  if (fila.activo) {
    const { data: act, error: eAct } = await supabase.from('contratos_laborales').select('id').eq('trabajador_id', trabajadorId).eq('activo', true);
    if (eAct) throw new Error(eAct.message);
    previos = (act || []).map(c => c.id);
    if (previos.length) {
      const { error } = await supabase.from('contratos_laborales').update({ activo: false }).in('id', previos);
      if (error) throw new Error('No se pudo cerrar el contrato anterior: ' + error.message);
    }
  }
  const { data, error } = await supabase.from('contratos_laborales').insert(fila).select().single();
  if (error) {
    if (previos.length) await supabase.from('contratos_laborales').update({ activo: true }).in('id', previos);
    throw new Error(error.message);
  }
  return data;
}
