import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useSession } from '../lib/SessionContext.jsx';
import {
  TIPOS_VINCULACION,
  fetchCargosPlantel,
  fetchTrabajadores,
  fetchTrabajador,
  guardarTrabajador,
  guardarCargoPlantel,
  asignarCargoTrabajador,
  quitarCargoTrabajador,
  guardarContratoLaboral
} from '../lib/crmLaboral.js';

const TABS = [
  { id: 'datos', label: 'Datos' },
  { id: 'funciones', label: 'Funciones' },
  { id: 'contrato', label: 'Contrato' }
];

const vacio = () => ({
  id: null,
  cedula: '', nombres: '', apellidos: '', email: '', telefono: '',
  fecha_ingreso: '', fecha_salida: '', activo: true,
  tipo_vinculacion: 'contrato', regimen: '',
  banco: '', cuenta_bancaria: '', tipo_cuenta: '', notas: ''
});

export default function CrmLaboral() {
  const { profile, institucion } = useSession();
  const institucionId = institucion?.id;
  const puedeEditar = ['super_admin', 'admin_plantel', 'secretario', 'contador_plantel'].includes(profile?.rolDb);

  const [lista, setLista] = useState([]);
  const [cargos, setCargos] = useState([]);
  const [busqueda, setBusqueda] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState(null);

  const [modal, setModal] = useState(null); // form trabajador
  const [tab, setTab] = useState('datos');
  const [detalle, setDetalle] = useState(null); // trabajador completo con cargos/contratos
  const [guardando, setGuardando] = useState(false);

  const [nuevoCargo, setNuevoCargo] = useState({ nombre: '', codigo: '', es_docente: false });
  const [cargoAsignar, setCargoAsignar] = useState('');
  const [contratoForm, setContratoForm] = useState({
    id: null, fecha_inicio: '', fecha_fin: '', sueldo_base: '', jornada: '', observaciones: '', activo: true
  });

  const cargar = useCallback(async () => {
    if (!institucionId) return;
    setLoading(true); setError('');
    try {
      const [t, c] = await Promise.all([
        fetchTrabajadores(institucionId, { soloActivos: false }),
        fetchCargosPlantel(institucionId)
      ]);
      setLista(t);
      setCargos(c.filter(x => x.activo !== false));
    } catch (e) {
      setError(e.message || 'No se pudo cargar el personal. ¿Está aplicada la migración B2?');
    }
    setLoading(false);
  }, [institucionId]);

  useEffect(() => { cargar(); }, [cargar]);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3000);
    return () => clearTimeout(t);
  }, [toast]);

  const filtrados = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    if (!q) return lista;
    return lista.filter(t =>
      (t.nombre || '').toLowerCase().includes(q)
      || (t.cedula || '').includes(q)
      || (t.cargoPrincipal || '').toLowerCase().includes(q)
    );
  }, [lista, busqueda]);

  async function abrir(id) {
    setError('');
    setTab('datos');
    if (!id) {
      setModal(vacio());
      setDetalle(null);
      setContratoForm({ id: null, fecha_inicio: '', fecha_fin: '', sueldo_base: '', jornada: '', observaciones: '', activo: true });
      return;
    }
    try {
      const t = await fetchTrabajador(id);
      if (!t) { setError('No se encontró el trabajador.'); return; }
      setModal({
        id: t.id,
        cedula: t.cedula || '',
        nombres: t.nombres || '',
        apellidos: t.apellidos || '',
        email: t.email || '',
        telefono: t.telefono || '',
        fecha_ingreso: t.fecha_ingreso || '',
        fecha_salida: t.fecha_salida || '',
        activo: t.activo !== false,
        tipo_vinculacion: t.tipo_vinculacion || 'contrato',
        regimen: t.regimen || '',
        banco: t.banco || '',
        cuenta_bancaria: t.cuenta_bancaria || '',
        tipo_cuenta: t.tipo_cuenta || '',
        notas: t.notas || ''
      });
      setDetalle(t);
      const ca = (t.contratos_laborales || []).find(c => c.activo) || (t.contratos_laborales || [])[0];
      setContratoForm(ca ? {
        id: ca.id,
        fecha_inicio: ca.fecha_inicio || '',
        fecha_fin: ca.fecha_fin || '',
        sueldo_base: ca.sueldo_base ?? '',
        jornada: ca.jornada || '',
        observaciones: ca.observaciones || '',
        activo: ca.activo !== false
      } : { id: null, fecha_inicio: '', fecha_fin: '', sueldo_base: '', jornada: '', observaciones: '', activo: true });
    } catch (e) {
      setError(e.message);
    }
  }

  function upd(k, v) { setModal(m => ({ ...m, [k]: v })); }

  async function guardarDatos() {
    if (!puedeEditar || !modal) return;
    setGuardando(true); setError('');
    try {
      const saved = await guardarTrabajador(institucionId, modal);
      setToast({ tipo: 'ok', msg: 'Datos guardados.' });
      await cargar();
      await abrir(saved.id);
    } catch (e) {
      setError(e.message);
    }
    setGuardando(false);
  }

  async function crearCargoCatalogo() {
    if (!puedeEditar || !nuevoCargo.nombre.trim()) return;
    try {
      await guardarCargoPlantel(institucionId, nuevoCargo);
      setNuevoCargo({ nombre: '', codigo: '', es_docente: false });
      setCargos(await fetchCargosPlantel(institucionId));
      setToast({ tipo: 'ok', msg: 'Cargo agregado al catálogo.' });
    } catch (e) {
      setError(e.message);
    }
  }

  async function asignarCargo() {
    if (!puedeEditar || !modal?.id || !cargoAsignar) return;
    try {
      await asignarCargoTrabajador({ trabajadorId: modal.id, cargoId: cargoAsignar, principal: !(detalle?.trabajador_cargos || []).length });
      setCargoAsignar('');
      await abrir(modal.id);
      await cargar();
      setToast({ tipo: 'ok', msg: 'Función asignada.' });
    } catch (e) {
      setError(e.message);
    }
  }

  async function quitarCargo(id) {
    if (!puedeEditar) return;
    try {
      await quitarCargoTrabajador(id);
      await abrir(modal.id);
      await cargar();
    } catch (e) {
      setError(e.message);
    }
  }

  async function guardarContrato() {
    if (!puedeEditar || !modal?.id) return;
    setGuardando(true); setError('');
    try {
      await guardarContratoLaboral(institucionId, modal.id, contratoForm);
      setToast({ tipo: 'ok', msg: 'Contrato guardado.' });
      await abrir(modal.id);
      await cargar();
    } catch (e) {
      setError(e.message);
    }
    setGuardando(false);
  }

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 10, marginBottom: 14 }}>
        <div>
          <h2 style={{ margin: '0 0 4px' }}>Personal / CRM laboral</h2>
          <p className="muted" style={{ margin: 0, fontSize: 13 }}>
            {institucion?.nombre || ''} · Ficha, funciones y contrato base (sin nómina aún)
          </p>
        </div>
        {puedeEditar && (
          <button className="btn btn-primary" onClick={() => abrir(null)}>+ Nuevo trabajador</button>
        )}
      </div>

      {toast && <div className={'toast ' + (toast.tipo === 'ok' ? 'ok' : 'err')} style={{ marginBottom: 10 }}>{toast.msg}</div>}
      {error && <div className="lerr" style={{ marginBottom: 10 }}>{error}</div>}

      <div style={{ marginBottom: 12 }}>
        <input
          className="fc"
          style={{ maxWidth: 360 }}
          placeholder="Buscar por nombre, cédula o cargo…"
          value={busqueda}
          onChange={e => setBusqueda(e.target.value)}
        />
      </div>

      {loading ? (
        <p className="muted">Cargando…</p>
      ) : filtrados.length === 0 ? (
        <div className="empty">
          <span className="ti ti-users" />
          <p>No hay personal registrado en esta ficha laboral. Usa «Nuevo trabajador» o aplica la migración B2.</p>
        </div>
      ) : (
        <div className="card"><div className="cb" style={{ padding: 0, overflowX: 'auto' }}>
          <table className="data" style={{ width: '100%' }}>
            <thead>
              <tr>
                <th>Nombre</th>
                <th>Cédula</th>
                <th>Función</th>
                <th>Vinculación</th>
                <th>Estado</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {filtrados.map(t => (
                <tr key={t.id}>
                  <td><strong>{t.nombre}</strong></td>
                  <td className="mono">{t.cedula || '—'}</td>
                  <td>{t.cargoPrincipal}</td>
                  <td>{TIPOS_VINCULACION.find(x => x.value === t.tipo_vinculacion)?.label || t.tipo_vinculacion || '—'}</td>
                  <td>{t.activo ? <span className="badge b-ok">Activo</span> : <span className="badge b-muted">Inactivo</span>}</td>
                  <td style={{ textAlign: 'right' }}>
                    <button className="btn btn-ghost btn-sm" onClick={() => abrir(t.id)}>Ficha</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div></div>
      )}

      {modal && (
        <div className="modal-bg" onClick={() => setModal(null)}>
          <div className="modal" style={{ maxWidth: 640 }} onClick={e => e.stopPropagation()}>
            <div className="modal-h">
              <h3>{modal.id ? 'Ficha laboral' : 'Nuevo trabajador'}</h3>
              <button className="btn btn-ghost btn-sm" onClick={() => setModal(null)}><span className="ti ti-x" /></button>
            </div>

            <div style={{ display: 'flex', gap: 6, padding: '0 16px 8px', borderBottom: '1px solid var(--line)' }}>
              {TABS.map(tb => (
                <button
                  key={tb.id}
                  type="button"
                  className={'btn btn-sm ' + (tab === tb.id ? 'btn-primary' : 'btn-secondary')}
                  onClick={() => setTab(tb.id)}
                  disabled={!modal.id && tb.id !== 'datos'}
                  title={!modal.id && tb.id !== 'datos' ? 'Guarda primero los datos' : ''}
                >
                  {tb.label}
                </button>
              ))}
            </div>

            <div className="modal-b">
              {tab === 'datos' && (
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                  <div>
                    <label className="fl">Apellidos *</label>
                    <input className="fc" value={modal.apellidos} disabled={!puedeEditar} onChange={e => upd('apellidos', e.target.value)} />
                  </div>
                  <div>
                    <label className="fl">Nombres *</label>
                    <input className="fc" value={modal.nombres} disabled={!puedeEditar} onChange={e => upd('nombres', e.target.value)} />
                  </div>
                  <div>
                    <label className="fl">Cédula</label>
                    <input className="fc" value={modal.cedula} disabled={!puedeEditar} onChange={e => upd('cedula', e.target.value)} />
                  </div>
                  <div>
                    <label className="fl">Vinculación</label>
                    <select className="fc" value={modal.tipo_vinculacion} disabled={!puedeEditar} onChange={e => upd('tipo_vinculacion', e.target.value)}>
                      {TIPOS_VINCULACION.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="fl">Email</label>
                    <input className="fc" value={modal.email} disabled={!puedeEditar} onChange={e => upd('email', e.target.value)} />
                  </div>
                  <div>
                    <label className="fl">Teléfono</label>
                    <input className="fc" value={modal.telefono} disabled={!puedeEditar} onChange={e => upd('telefono', e.target.value)} />
                  </div>
                  <div>
                    <label className="fl">Fecha ingreso</label>
                    <input className="fc" type="date" value={modal.fecha_ingreso} disabled={!puedeEditar} onChange={e => upd('fecha_ingreso', e.target.value)} />
                  </div>
                  <div>
                    <label className="fl">Régimen</label>
                    <input className="fc" value={modal.regimen} disabled={!puedeEditar} onChange={e => upd('regimen', e.target.value)} placeholder="Ej. Código de Trabajo" />
                  </div>
                  <div>
                    <label className="fl">Banco</label>
                    <input className="fc" value={modal.banco} disabled={!puedeEditar} onChange={e => upd('banco', e.target.value)} />
                  </div>
                  <div>
                    <label className="fl">Cuenta</label>
                    <input className="fc" value={modal.cuenta_bancaria} disabled={!puedeEditar} onChange={e => upd('cuenta_bancaria', e.target.value)} />
                  </div>
                  <div style={{ gridColumn: '1 / -1' }}>
                    <label className="fl">Notas</label>
                    <textarea className="fc" rows={2} value={modal.notas} disabled={!puedeEditar} onChange={e => upd('notas', e.target.value)} />
                  </div>
                  {modal.id && (
                    <label style={{ display: 'flex', alignItems: 'center', gap: 8, gridColumn: '1 / -1' }}>
                      <input type="checkbox" checked={modal.activo} disabled={!puedeEditar} onChange={e => upd('activo', e.target.checked)} />
                      Activo en el plantel
                    </label>
                  )}
                </div>
              )}

              {tab === 'funciones' && modal.id && (
                <div>
                  <h4 style={{ marginTop: 0 }}>Funciones asignadas</h4>
                  {(detalle?.trabajador_cargos || []).length === 0 && (
                    <p className="muted">Sin funciones. Asigna al menos un cargo del catálogo.</p>
                  )}
                  <ul style={{ listStyle: 'none', padding: 0, margin: '0 0 12px' }}>
                    {(detalle?.trabajador_cargos || []).map(c => (
                      <li key={c.id} style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid var(--line)' }}>
                        <span>
                          <strong>{c.cargos_plantel?.nombre || 'Cargo'}</strong>
                          {c.principal && <span className="badge b-info" style={{ marginLeft: 6 }}>Principal</span>}
                        </span>
                        {puedeEditar && (
                          <button type="button" className="btn btn-ghost btn-sm" onClick={() => quitarCargo(c.id)}>Quitar</button>
                        )}
                      </li>
                    ))}
                  </ul>

                  {puedeEditar && (
                    <>
                      <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
                        <select className="fc" value={cargoAsignar} onChange={e => setCargoAsignar(e.target.value)} style={{ flex: 1 }}>
                          <option value="">— Elegir cargo —</option>
                          {cargos.map(c => <option key={c.id} value={c.id}>{c.nombre}</option>)}
                        </select>
                        <button type="button" className="btn btn-primary" disabled={!cargoAsignar} onClick={asignarCargo}>Asignar</button>
                      </div>
                      <div style={{ padding: 12, background: 'var(--page)', borderRadius: 8 }}>
                        <div style={{ fontSize: 12, fontWeight: 700, marginBottom: 8 }}>Nuevo cargo en el catálogo</div>
                        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                          <input className="fc" placeholder="Nombre (ej. Inspector)" value={nuevoCargo.nombre}
                            onChange={e => setNuevoCargo(x => ({ ...x, nombre: e.target.value }))} style={{ flex: 1, minWidth: 140 }} />
                          <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13 }}>
                            <input type="checkbox" checked={nuevoCargo.es_docente}
                              onChange={e => setNuevoCargo(x => ({ ...x, es_docente: e.target.checked }))} />
                            Es docente
                          </label>
                          <button type="button" className="btn btn-secondary" onClick={crearCargoCatalogo}>Agregar</button>
                        </div>
                      </div>
                    </>
                  )}
                </div>
              )}

              {tab === 'contrato' && modal.id && (
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                  <div>
                    <label className="fl">Inicio *</label>
                    <input className="fc" type="date" value={contratoForm.fecha_inicio} disabled={!puedeEditar}
                      onChange={e => setContratoForm(f => ({ ...f, fecha_inicio: e.target.value }))} />
                  </div>
                  <div>
                    <label className="fl">Fin</label>
                    <input className="fc" type="date" value={contratoForm.fecha_fin} disabled={!puedeEditar}
                      onChange={e => setContratoForm(f => ({ ...f, fecha_fin: e.target.value }))} />
                  </div>
                  <div>
                    <label className="fl">Sueldo base</label>
                    <input className="fc" type="number" step="0.01" value={contratoForm.sueldo_base} disabled={!puedeEditar}
                      onChange={e => setContratoForm(f => ({ ...f, sueldo_base: e.target.value }))} />
                  </div>
                  <div>
                    <label className="fl">Jornada</label>
                    <input className="fc" value={contratoForm.jornada} disabled={!puedeEditar}
                      onChange={e => setContratoForm(f => ({ ...f, jornada: e.target.value }))} placeholder="Completa / Parcial" />
                  </div>
                  <div style={{ gridColumn: '1 / -1' }}>
                    <label className="fl">Observaciones</label>
                    <textarea className="fc" rows={2} value={contratoForm.observaciones} disabled={!puedeEditar}
                      onChange={e => setContratoForm(f => ({ ...f, observaciones: e.target.value }))} />
                  </div>
                  <p className="muted" style={{ gridColumn: '1 / -1', fontSize: 12, margin: 0 }}>
                    Los roles de pago, anticipos, IESS y décimos se implementan en fases posteriores (B3–B5).
                  </p>
                </div>
              )}
            </div>

            <div className="modal-f">
              <button className="btn btn-secondary" onClick={() => setModal(null)}>Cerrar</button>
              {puedeEditar && tab === 'datos' && (
                <button className="btn btn-primary" disabled={guardando} onClick={guardarDatos}>
                  {guardando ? 'Guardando…' : 'Guardar datos'}
                </button>
              )}
              {puedeEditar && tab === 'contrato' && modal.id && (
                <button className="btn btn-primary" disabled={guardando} onClick={guardarContrato}>
                  {guardando ? 'Guardando…' : 'Guardar contrato'}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
