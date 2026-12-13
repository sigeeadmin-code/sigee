import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useSession } from '../lib/SessionContext.jsx';
import {
  TIPOS_VINCULACION,
  fetchCargosPlantel,
  fetchTrabajadores,
  guardarTrabajador,
  guardarCargoPlantel,
  asignarCargoTrabajador,
  quitarCargoTrabajador,
  guardarContratoLaboral,
  fetchModelosContrato
} from '../lib/crmLaboral.js';

const ROLES = ['super_admin', 'admin_plantel', 'contador_plantel', 'secretario'];
const $ = n => (n == null || n === '' ? '—' : new Intl.NumberFormat('es-EC', { style: 'currency', currency: 'USD' }).format(Number(n) || 0));
const hoy = () => new Date().toISOString().slice(0, 10);

const vacioTrabajador = () => ({
  id: null, cedula: '', nombres: '', apellidos: '', email: '', telefono: '',
  fecha_ingreso: hoy(), fecha_salida: '', activo: true, tipo_vinculacion: 'contrato',
  regimen: '', banco: '', cuenta_bancaria: '', tipo_cuenta: 'ahorros', notas: ''
});

const vacioContrato = () => ({
  id: null, fecha_inicio: hoy(), fecha_fin: '', sueldo_base: '', jornada: 'completa',
  observaciones: '', modelo_id: '', valor_hora: '', horas_mensuales: '', activo: true
});

export default function CrmLaboral() {
  const { profile, institucion } = useSession();
  const inst = institucion?.id;
  const puedeEditar = ROLES.includes(profile?.rolDb);

  const [lista, setLista] = useState([]);
  const [cargos, setCargos] = useState([]);
  const [modelos, setModelos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState(null);
  const [q, setQ] = useState('');
  const [sel, setSel] = useState(null);
  const [tab, setTab] = useState('datos');
  const [form, setForm] = useState(vacioTrabajador());
  const [contrato, setContrato] = useState(vacioContrato());
  const [cargoNuevo, setCargoNuevo] = useState('');
  const [cargoAsignar, setCargoAsignar] = useState('');
  const [ocupado, setOcupado] = useState('');

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 5000);
    return () => clearTimeout(t);
  }, [toast]);

  const ok = msg => setToast({ tipo: 'ok', msg });
  const fallo = e => setToast({ tipo: 'err', msg: e?.message || String(e) });

  const cargar = useCallback(async () => {
    if (!inst) { setLoading(false); return; }
    setLoading(true); setError('');
    try {
      const [t, c, m] = await Promise.all([
        fetchTrabajadores(inst, { soloActivos: false }),
        fetchCargosPlantel(inst),
        fetchModelosContrato().catch(() => [])
      ]);
      setLista(t); setCargos(c); setModelos(m);
    } catch (e) {
      setLista([]); setCargos([]);
      setError(e.message || 'No se pudo cargar el personal. ¿Aplicaste el SQL de CRM laboral?');
    } finally {
      setLoading(false);
    }
  }, [inst]);

  useEffect(() => { cargar(); }, [cargar]);

  const vista = useMemo(() => {
    const t = q.trim().toLowerCase();
    if (!t) return lista;
    return lista.filter(x =>
      `${x.apellidos} ${x.nombres} ${x.cedula} ${x.email || ''}`.toLowerCase().includes(t)
    );
  }, [lista, q]);

  function abrirNuevo() {
    setSel(null);
    setForm(vacioTrabajador());
    setContrato(vacioContrato());
    setTab('datos');
  }

  function abrir(t) {
    setSel(t);
    setForm({
      id: t.id, cedula: t.cedula || '', nombres: t.nombres || '', apellidos: t.apellidos || '',
      email: t.email || '', telefono: t.telefono || '', fecha_ingreso: t.fecha_ingreso || '',
      fecha_salida: t.fecha_salida || '', activo: t.activo !== false,
      tipo_vinculacion: t.tipo_vinculacion || 'contrato', regimen: t.regimen || '',
      banco: t.banco || '', cuenta_bancaria: t.cuenta_bancaria || '', tipo_cuenta: t.tipo_cuenta || 'ahorros',
      notas: t.notas || ''
    });
    const ca = t.contratoActivo || t.contratos?.[0];
    setContrato(ca ? {
      id: ca.id, fecha_inicio: ca.fecha_inicio || hoy(), fecha_fin: ca.fecha_fin || '',
      sueldo_base: ca.sueldo_base ?? '', jornada: ca.jornada || 'completa',
      observaciones: ca.observaciones || '', modelo_id: ca.modelo_id || '',
      valor_hora: ca.valor_hora ?? '', horas_mensuales: ca.horas_mensuales ?? '', activo: ca.activo !== false
    } : vacioContrato());
    setTab('datos');
  }

  async function guardarDatos(e) {
    e?.preventDefault();
    if (!puedeEditar) return;
    setOcupado('datos');
    try {
      const saved = await guardarTrabajador(inst, form);
      ok(form.id ? 'Ficha actualizada.' : 'Trabajador registrado.');
      await cargar();
      const t = (await fetchTrabajadores(inst, { soloActivos: false })).find(x => x.id === saved.id);
      if (t) abrir(t);
      else abrirNuevo();
    } catch (err) { fallo(err); }
    finally { setOcupado(''); }
  }

  async function guardarContrato(e) {
    e?.preventDefault();
    if (!puedeEditar || !form.id) {
      fallo(new Error('Guarda primero los datos del trabajador.'));
      return;
    }
    setOcupado('contrato');
    try {
      await guardarContratoLaboral(inst, form.id, contrato);
      ok(contrato.id ? 'Contrato actualizado.' : 'Contrato guardado. El anterior activo se cerró si existía.');
      await cargar();
      const t = lista.find(x => x.id === form.id) || (await fetchTrabajadores(inst, { soloActivos: false })).find(x => x.id === form.id);
      if (t) abrir(t);
    } catch (err) { fallo(err); }
    finally { setOcupado(''); }
  }

  async function crearCargo() {
    if (!cargoNuevo.trim()) return;
    setOcupado('cargo');
    try {
      await guardarCargoPlantel(inst, { nombre: cargoNuevo.trim(), es_docente: /docente|profesor|tutor/i.test(cargoNuevo) });
      setCargoNuevo('');
      ok('Cargo creado.');
      setCargos(await fetchCargosPlantel(inst));
    } catch (err) { fallo(err); }
    finally { setOcupado(''); }
  }

  async function asignarCargo() {
    if (!form.id || !cargoAsignar) return;
    setOcupado('asignar');
    try {
      await asignarCargoTrabajador(form.id, cargoAsignar, { principal: true });
      ok('Cargo asignado.');
      await cargar();
      const t = (await fetchTrabajadores(inst, { soloActivos: false })).find(x => x.id === form.id);
      if (t) abrir(t);
    } catch (err) { fallo(err); }
    finally { setOcupado(''); }
  }

  async function quitarCargo(id) {
    if (!window.confirm('¿Quitar este cargo del trabajador?')) return;
    try {
      await quitarCargoTrabajador(id);
      ok('Cargo quitado.');
      await cargar();
      const t = (await fetchTrabajadores(inst, { soloActivos: false })).find(x => x.id === form.id);
      if (t) abrir(t);
    } catch (err) { fallo(err); }
  }

  if (!ROLES.includes(profile?.rolDb) || !inst) {
    return (
      <div className="empty">
        <span className="ti ti-lock" />
        <p>Solo Dirección, Secretaría o Colecturía gestionan contratos laborales.</p>
      </div>
    );
  }

  return (
    <div>
      <div style={{ marginBottom: 16, display: 'flex', flexWrap: 'wrap', gap: 12, justifyContent: 'space-between', alignItems: 'end' }}>
        <div>
          <h2 style={{ margin: 0 }}>Personal / contratos laborales</h2>
          <p className="muted" style={{ margin: '4px 0 0' }}>
            Ficha, cargos y contratos de {institucion?.nombre}. Base obligatoria para la nómina.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button type="button" className="btn btn-secondary" onClick={abrirNuevo}>+ Nuevo trabajador</button>
          <Link className="btn btn-primary" to="/nomina">Ir a Nómina</Link>
        </div>
      </div>

      {toast && (
        <div className="card" style={{ marginBottom: 12 }}>
          <div className="cb" style={{ color: toast.tipo === 'ok' ? 'var(--greenD)' : 'var(--redD)', fontSize: 13 }}>{toast.msg}</div>
        </div>
      )}

      {error && (
        <div className="card" style={{ marginBottom: 12 }}>
          <div className="cb" style={{ background: 'var(--amberXL)', color: 'var(--amberD)', fontSize: 13 }}>
            <strong>{error}</strong>
            <div style={{ marginTop: 6 }}>En Supabase ejecuta <code>2026-12-08_crm_laboral_ficha.sql</code> y luego <code>2026-12-08_nomina_aditiva.sql</code>.</div>
          </div>
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(260px, 1fr) minmax(320px, 1.4fr)', gap: 16 }}>
        {/* Lista */}
        <div className="card" style={{ margin: 0 }}>
          <div className="ch" style={{ flexWrap: 'wrap', gap: 8 }}>
            <h3>Trabajadores ({vista.length})</h3>
            <input className="fc" placeholder="Buscar…" value={q} onChange={e => setQ(e.target.value)} style={{ maxWidth: 180 }} />
          </div>
          {loading ? (
            <div className="cb muted">Cargando…</div>
          ) : vista.length === 0 ? (
            <div className="cb muted">Sin registros. Crea el primero con «Nuevo trabajador».</div>
          ) : (
            <div style={{ maxHeight: 520, overflow: 'auto' }}>
              <table className="data">
                <thead>
                  <tr><th>Nombre</th><th>Sueldo</th><th></th></tr>
                </thead>
                <tbody>
                  {vista.map(t => (
                    <tr key={t.id} style={{ cursor: 'pointer', background: sel?.id === t.id ? 'var(--muted)' : undefined }} onClick={() => abrir(t)}>
                      <td>
                        {t.apellidos} {t.nombres}
                        <div className="muted">{t.cedula}</div>
                      </td>
                      <td>
                        {t.contratoActivo ? $((t.contratoActivo.sueldo_base)) : <span className="badge b-warn">Sin contrato</span>}
                      </td>
                      <td>{t.activo ? <span className="badge b-ok">Activo</span> : <span className="badge b-warn">Inactivo</span>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Detalle */}
        <div className="card" style={{ margin: 0 }}>
          <div className="ch">
            <h3>{form.id ? `${form.apellidos} ${form.nombres}` : 'Nuevo trabajador'}</h3>
          </div>
          <div className="tabs" style={{ marginBottom: 12 }}>
            {[['datos', 'Datos'], ['contrato', 'Contrato'], ['cargos', 'Cargos']].map(([k, l]) => (
              <button key={k} type="button" className={'tab ' + (tab === k ? 'on' : '')} onClick={() => setTab(k)}>{l}</button>
            ))}
          </div>

          {tab === 'datos' && (
            <form onSubmit={guardarDatos} className="cb" style={{ display: 'grid', gap: 10 }}>
              <div className="grid-2">
                <label>Cédula<input className="fc" required value={form.cedula} onChange={e => setForm({ ...form, cedula: e.target.value })} /></label>
                <label>Tipo de vinculación
                  <select className="fc" value={form.tipo_vinculacion} onChange={e => setForm({ ...form, tipo_vinculacion: e.target.value })}>
                    {TIPOS_VINCULACION.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
                  </select>
                </label>
              </div>
              <div className="grid-2">
                <label>Apellidos<input className="fc" required value={form.apellidos} onChange={e => setForm({ ...form, apellidos: e.target.value })} /></label>
                <label>Nombres<input className="fc" required value={form.nombres} onChange={e => setForm({ ...form, nombres: e.target.value })} /></label>
              </div>
              <div className="grid-2">
                <label>Email<input className="fc" type="email" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} /></label>
                <label>Teléfono<input className="fc" value={form.telefono} onChange={e => setForm({ ...form, telefono: e.target.value })} /></label>
              </div>
              <div className="grid-2">
                <label>Ingreso<input className="fc" type="date" value={form.fecha_ingreso} onChange={e => setForm({ ...form, fecha_ingreso: e.target.value })} /></label>
                <label>Salida<input className="fc" type="date" value={form.fecha_salida} onChange={e => setForm({ ...form, fecha_salida: e.target.value })} /></label>
              </div>
              <div className="grid-3">
                <label>Banco<input className="fc" value={form.banco} onChange={e => setForm({ ...form, banco: e.target.value })} /></label>
                <label>N° cuenta<input className="fc" value={form.cuenta_bancaria} onChange={e => setForm({ ...form, cuenta_bancaria: e.target.value })} /></label>
                <label>Tipo cuenta
                  <select className="fc" value={form.tipo_cuenta} onChange={e => setForm({ ...form, tipo_cuenta: e.target.value })}>
                    <option value="ahorros">Ahorros</option>
                    <option value="corriente">Corriente</option>
                  </select>
                </label>
              </div>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <input type="checkbox" checked={form.activo} onChange={e => setForm({ ...form, activo: e.target.checked })} /> Activo
              </label>
              {puedeEditar && (
                <button type="submit" className="btn btn-primary" disabled={!!ocupado}>
                  {ocupado === 'datos' ? 'Guardando…' : (form.id ? 'Actualizar ficha' : 'Registrar trabajador')}
                </button>
              )}
            </form>
          )}

          {tab === 'contrato' && (
            <form onSubmit={guardarContrato} className="cb" style={{ display: 'grid', gap: 10 }}>
              {!form.id && <p className="muted">Guarda primero la ficha del trabajador para poder crear el contrato.</p>}
              <div className="grid-2">
                <label>Inicio<input className="fc" type="date" required value={contrato.fecha_inicio} onChange={e => setContrato({ ...contrato, fecha_inicio: e.target.value })} /></label>
                <label>Fin (opcional)<input className="fc" type="date" value={contrato.fecha_fin} onChange={e => setContrato({ ...contrato, fecha_fin: e.target.value })} /></label>
              </div>
              <div className="grid-2">
                <label>Sueldo base (USD)<input className="fc" type="number" min="0" step="0.01" value={contrato.sueldo_base} onChange={e => setContrato({ ...contrato, sueldo_base: e.target.value })} /></label>
                <label>Jornada
                  <select className="fc" value={contrato.jornada} onChange={e => setContrato({ ...contrato, jornada: e.target.value })}>
                    <option value="completa">Completa</option>
                    <option value="parcial">Parcial</option>
                    <option value="hora">Por hora</option>
                  </select>
                </label>
              </div>
              <div className="grid-2">
                <label>Valor hora<input className="fc" type="number" min="0" step="0.01" value={contrato.valor_hora} onChange={e => setContrato({ ...contrato, valor_hora: e.target.value })} /></label>
                <label>Horas mensuales<input className="fc" type="number" min="0" step="1" value={contrato.horas_mensuales} onChange={e => setContrato({ ...contrato, horas_mensuales: e.target.value })} /></label>
              </div>
              {modelos.length > 0 && (
                <label>Modelo de contratación
                  <select className="fc" value={contrato.modelo_id} onChange={e => setContrato({ ...contrato, modelo_id: e.target.value })}>
                    <option value="">— Seleccionar —</option>
                    {modelos.map(m => <option key={m.id} value={m.id}>{m.codigo} · {m.nombre}</option>)}
                  </select>
                </label>
              )}
              <label>Observaciones<textarea className="fc" rows={2} value={contrato.observaciones} onChange={e => setContrato({ ...contrato, observaciones: e.target.value })} /></label>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <input type="checkbox" checked={contrato.activo} onChange={e => setContrato({ ...contrato, activo: e.target.checked })} /> Contrato activo
              </label>
              <p className="muted" style={{ fontSize: 12 }}>
                Al guardar un contrato nuevo como activo se cierra automáticamente el contrato activo anterior (un solo vigente por persona).
              </p>
              {puedeEditar && form.id && (
                <button type="submit" className="btn btn-primary" disabled={!!ocupado}>
                  {ocupado === 'contrato' ? 'Guardando…' : (contrato.id ? 'Actualizar contrato' : 'Crear contrato')}
                </button>
              )}
              {sel?.contratos?.length > 1 && (
                <div style={{ marginTop: 8 }}>
                  <div className="muted" style={{ fontSize: 12, marginBottom: 4 }}>Historial de contratos</div>
                  <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13 }}>
                    {sel.contratos.map(c => (
                      <li key={c.id}>
                        {c.fecha_inicio} → {c.fecha_fin || 'vigente'} · {$ (c.sueldo_base)}{' '}
                        {c.activo ? <span className="badge b-ok">Activo</span> : <span className="badge">Cerrado</span>}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </form>
          )}

          {tab === 'cargos' && (
            <div className="cb" style={{ display: 'grid', gap: 12 }}>
              {!form.id && <p className="muted">Guarda la ficha antes de asignar cargos.</p>}
              <div>
                <div className="muted" style={{ fontSize: 12, marginBottom: 6 }}>Cargos asignados</div>
                {(sel?.cargos || []).length === 0 ? (
                  <p className="muted">Sin cargos.</p>
                ) : (
                  <ul style={{ margin: 0, paddingLeft: 18 }}>
                    {(sel?.cargos || []).map(c => (
                      <li key={c.id} style={{ marginBottom: 4 }}>
                        {c.cargo?.nombre || c.cargo_id}{c.principal ? ' (principal)' : ''}
                        {puedeEditar && (
                          <button type="button" className="btn btn-ghost btn-sm" style={{ marginLeft: 8 }} onClick={() => quitarCargo(c.id)}>Quitar</button>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              {puedeEditar && form.id && (
                <div className="grid-2" style={{ alignItems: 'end' }}>
                  <label>Asignar cargo existente
                    <select className="fc" value={cargoAsignar} onChange={e => setCargoAsignar(e.target.value)}>
                      <option value="">— Elegir —</option>
                      {cargos.filter(c => c.activo).map(c => <option key={c.id} value={c.id}>{c.nombre}</option>)}
                    </select>
                  </label>
                  <button type="button" className="btn btn-secondary" disabled={!cargoAsignar || !!ocupado} onClick={asignarCargo}>
                    {ocupado === 'asignar' ? '…' : 'Asignar'}
                  </button>
                </div>
              )}
              {puedeEditar && (
                <div className="grid-2" style={{ alignItems: 'end' }}>
                  <label>Crear cargo del plantel
                    <input className="fc" placeholder="Ej. Docente de matemáticas" value={cargoNuevo} onChange={e => setCargoNuevo(e.target.value)} />
                  </label>
                  <button type="button" className="btn btn-secondary" disabled={!cargoNuevo.trim() || !!ocupado} onClick={crearCargo}>
                    {ocupado === 'cargo' ? '…' : 'Crear cargo'}
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
