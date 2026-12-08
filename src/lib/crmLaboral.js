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
      contratos_laborales ( id, fecha_inicio, fecha_fin, sueldo_base, jornada, activo, observaciones )
    `)
    .eq('institucion_id', institucionId)
    .order('apellidos');
  if (soloActivos) q = q.eq('activo', true);
  const { data, error } = await q;
  if (error) throw new Error(error.message);
  return (data || []).map(t => ({
    ...t,
    nombre: `${t.apellidos || ''} ${t.nombres || ''}`.trim(),
    cargoPrincipal: (t.trabajador_cargos || []).find(c => c.principal)?.cargos_plantel?.nombre
      || (t.trabajador_cargos || [])[0]?.cargos_plantel?.nombre
      || '—',
    contratoActivo: (t.contratos_laborales || []).find(c => c.activo) || null
  }));
}

export async function fetchTrabajador(id) {
  const { data, error } = await supabase
    .from('trabajadores')
    .select(`
      *,
      trabajador_cargos ( id, principal, desde, hasta, cargo_id, cargos_plantel ( id, nombre, codigo, es_docente ) ),
      contratos_laborales ( id, fecha_inicio, fecha_fin, sueldo_base, jornada, activo, observaciones, created_at )
    `)
    .eq('id', id)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data;
}

export async function guardarTrabajador(institucionId, form) {
  const fila = {
    institucion_id: institucionId,
    cedula: form.cedula || null,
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
    docente_id: form.docente_id || null,
    user_id: form.user_id || null,
    updated_at: new Date().toISOString()
  };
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

export async function asignarCargoTrabajador({ trabajadorId, cargoId, principal = false, desde = null }) {
  const fila = {
    trabajador_id: trabajadorId,
    cargo_id: cargoId,
    principal: !!principal,
    desde: desde || new Date().toISOString().slice(0, 10)
  };
  if (principal) {
    await supabase.from('trabajador_cargos').update({ principal: false }).eq('trabajador_id', trabajadorId);
  }
  const { data, error } = await supabase.from('trabajador_cargos').insert(fila).select().single();
  if (error) throw new Error(error.message);
  return data;
}

export async function quitarCargoTrabajador(id) {
  const { error } = await supabase.from('trabajador_cargos').delete().eq('id', id);
  if (error) throw new Error(error.message);
}

export async function guardarContratoLaboral(institucionId, trabajadorId, form) {
  const fila = {
    trabajador_id: trabajadorId,
    institucion_id: institucionId,
    fecha_inicio: form.fecha_inicio,
    fecha_fin: form.fecha_fin || null,
    sueldo_base: form.sueldo_base != null && form.sueldo_base !== '' ? Number(form.sueldo_base) : null,
    jornada: form.jornada || null,
    observaciones: form.observaciones || null,
    activo: form.activo !== false
  };
  if (!fila.fecha_inicio) throw new Error('La fecha de inicio del contrato es obligatoria.');
  if (form.id) {
    const { data, error } = await supabase.from('contratos_laborales').update(fila).eq('id', form.id).select().single();
    if (error) throw new Error(error.message);
    return data;
  }
  if (fila.activo) {
    await supabase.from('contratos_laborales').update({ activo: false }).eq('trabajador_id', trabajadorId).eq('activo', true);
  }
  const { data, error } = await supabase.from('contratos_laborales').insert(fila).select().single();
  if (error) throw new Error(error.message);
  return data;
}
