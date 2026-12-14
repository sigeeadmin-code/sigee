import React, { useEffect, useMemo, useState, useCallback } from 'react';
import { fetchReportes, resolverReporte, urlComprobante, fetchPagosBancarios, conciliarPagos } from '../../lib/finanzas.js';
import { dinero, emparejarExtracto } from '../../lib/finanzasCalc.js';
import { BadgeReporte, Metric, fechaCorta, nombreEst, hoyISO, Modal, Campo } from './ui.jsx';

export default function TransferenciasTab({ inst, toast, onCambio }) {
  const [vista, setVista] = useState('revision');
  return (
    <div>
      <div className="tabs">
        <button type="button" className={'tab ' + (vista === 'revision' ? 'on' : '')} onClick={() => setVista('revision')}>Comprobantes de los representantes</button>
        <button type="button" className={'tab ' + (vista === 'conciliacion' ? 'on' : '')} onClick={() => setVista('conciliacion')}>Conciliación bancaria</button>
      </div>
      {vista === 'revision' ? <Revision inst={inst} toast={toast} onCambio={onCambio} /> : <Conciliacion inst={inst} toast={toast} />}
    </div>
  );
}

function Revision({ inst, toast, onCambio }) {
  const [estado, setEstado] = useState('pendiente');
  const [filas, setFilas] = useState(null);
  const [rechazo, setRechazo] = useState(null);
  const [ocupado, setOcupado] = useState(null);

  const cargar = useCallback(async () => {
    setFilas(null);
    try { setFilas(await fetchReportes(inst, estado)); }
    catch (e) { toast.err(e); setFilas([]); }
  }, [inst, estado]); // eslint-disable-line
  useEffect(() => { cargar(); }, [cargar]);

  async function ver(ruta) {
    const u = await urlComprobante(ruta);
    u ? window.open(u, '_blank', 'noopener') : toast.err('No se pudo abrir el comprobante.');
  }
  async function aprobar(r) {
    if (!window.confirm(`¿Verificaste en el banco que ingresaron ${dinero(r.monto)} (ref. ${r.referencia})? Se registrará el cobro y se emitirá el recibo.`)) return;
    setOcupado(r.id);
    try {
      const res = await resolverReporte(r.id, true);
      toast.ok(`Aprobado. Recibo ${res.comprobante}.`);
      await cargar();
      onCambio?.();
    } catch (e) { toast.err(e); }
    setOcupado(null);
  }
  async function rechazar(motivo) {
    try {
      await resolverReporte(rechazo.id, false, motivo);
      toast.ok('Reporte rechazado. El representante verá el motivo.');
      setRechazo(null);
      await cargar();
    } catch (e) { toast.err(e); }
  }

  return (
    <div>
      <div style={{ marginBottom: 10 }}>
        <select className="fc" style={{ maxWidth: 220 }} value={estado} onChange={e => setEstado(e.target.value)}>
          <option value="pendiente">En revisión</option>
          <option value="aprobado">Aprobados</option>
          <option value="rechazado">Rechazados</option>
          <option value="">Todos</option>
        </select>
      </div>
      {filas === null ? <p className="muted">Cargando…</p> : filas.length === 0 ? (
        <div className="empty"><span className="ti ti-inbox" /><p>No hay comprobantes {estado === 'pendiente' ? 'por revisar' : 'en este estado'}.</p></div>
      ) : (
        <div className="card"><table className="data">
          <thead><tr><th>Reportado</th><th>Estudiante</th><th>Pago</th><th style={{ textAlign: 'right' }}>Monto</th><th>Banco / Ref.</th><th>Estado</th><th></th></tr></thead>
          <tbody>{filas.map(r => (
            <tr key={r.id}>
              <td>{fechaCorta(r.created_at?.slice(0, 10))}</td>
              <td>{nombreEst(r.estudiantes)}<div className="muted">{r.estudiantes?.cedula}</div></td>
              <td>{fechaCorta(r.fecha_pago)} · {r.metodo}{r.observacion && <div className="muted">{r.observacion}</div>}</td>
              <td style={{ textAlign: 'right', fontWeight: 700 }}>{dinero(r.monto)}</td>
              <td>{r.banco || '—'}<div className="muted">{r.referencia}</div></td>
              <td><BadgeReporte estado={r.estado} />{r.comprobante_num && <div className="muted">Recibo {r.comprobante_num}</div>}{r.notas_revision && <div className="muted">{r.notas_revision}</div>}</td>
              <td style={{ whiteSpace: 'nowrap' }}>
                {r.adjunto_path && <button type="button" className="btn btn-ghost btn-sm" onClick={() => ver(r.adjunto_path)}>Ver comprobante</button>}{' '}
                {r.estado === 'pendiente' && (
                  <>
                    <button type="button" className="btn btn-success btn-sm" disabled={ocupado === r.id} onClick={() => aprobar(r)}>Aprobar</button>{' '}
                    <button type="button" className="btn btn-danger btn-sm" onClick={() => setRechazo(r)}>Rechazar</button>
                  </>
                )}
              </td>
            </tr>
          ))}</tbody>
        </table></div>
      )}
      {rechazo && <MotivoRechazo onClose={() => setRechazo(null)} onOk={rechazar} />}
    </div>
  );
}

function MotivoRechazo({ onClose, onOk }) {
  const [m, setM] = useState('');
  return (
    <Modal titulo="Rechazar comprobante" onClose={onClose}>
      <Campo label="Motivo (lo verá el representante)">
        <textarea className="fc" rows={3} value={m} onChange={e => setM(e.target.value)} placeholder="Ej.: El valor no consta en el estado de cuenta del banco." />
      </Campo>
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
        <button type="button" className="btn btn-secondary" onClick={onClose}>Cancelar</button>
        <button type="button" className="btn btn-danger" disabled={m.trim().length < 5} onClick={() => onOk(m.trim())}>Rechazar</button>
      </div>
    </Modal>
  );
}

function Conciliacion({ inst, toast }) {
  const desdeDefecto = () => { const d = new Date(); d.setMonth(d.getMonth() - 2); d.setDate(1); return d.toISOString().slice(0, 10); };
  const [desde, setDesde] = useState(desdeDefecto);
  const [pagos, setPagos] = useState(null);
  const [soloPend, setSoloPend] = useState(true);
  const [sel, setSel] = useState(new Set());
  const [resultado, setResultado] = useState(null);

  const cargar = useCallback(async () => {
    setPagos(null);
    try { setPagos(await fetchPagosBancarios(inst, desde)); }
    catch (e) { toast.err(e); setPagos([]); }
    setSel(new Set());
  }, [inst, desde]); // eslint-disable-line
  useEffect(() => { cargar(); }, [cargar]);

  const vista = useMemo(() => (pagos || []).filter(p => !soloPend || !p.conciliado), [pagos, soloPend]);
  const pendientes = (pagos || []).filter(p => !p.conciliado);
  const totalPend = pendientes.reduce((s, p) => s + Number(p.monto), 0);

  const alternar = id => setSel(prev => { const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n; });
  async function marcar(ids, valor = true) {
    if (!ids.length) return;
    try {
      const n = await conciliarPagos(ids, valor);
      toast.ok(`${n} pago(s) ${valor ? 'conciliados' : 'devueltos a pendiente'}.`);
      await cargar();
    } catch (e) { toast.err(e); }
  }
  async function cargarExtracto(ev) {
    const arch = ev.target.files?.[0];
    ev.target.value = '';
    if (!arch) return;
    const txt = await arch.text();
    const r = emparejarExtracto(txt, pendientes.filter(p => p.referencia_bancaria));
    setResultado({ pareados: r.ids.length, sinPareja: r.sinPareja.length, ids: r.ids });
  }

  return (
    <div>
      <div className="grid-3">
        <Metric color="amber" label="Por conciliar" value={pendientes.length} sub={dinero(totalPend)} />
        <Metric color="green" label="Conciliados" value={(pagos || []).length - pendientes.length} />
      </div>
      <div className="card">
        <div className="ch" style={{ flexWrap: 'wrap', gap: 8 }}>
          <h3>Transferencias y depósitos</h3>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            <label className="muted">Desde <input className="fc" type="date" max={hoyISO()} value={desde} onChange={e => setDesde(e.target.value)} style={{ width: 150, display: 'inline-block' }} /></label>
            <label className="muted"><input type="checkbox" checked={soloPend} onChange={e => setSoloPend(e.target.checked)} /> Solo pendientes</label>
            <label className="btn btn-secondary btn-sm" style={{ cursor: 'pointer' }}>📄 Cargar extracto (CSV)<input type="file" accept=".csv,.txt" hidden onChange={cargarExtracto} /></label>
            <button type="button" className="btn btn-primary btn-sm" disabled={!sel.size} onClick={() => marcar([...sel])}>Marcar {sel.size || ''} conciliado(s)</button>
          </div>
        </div>
        {resultado && (
          <div className="cb" style={{ background: 'var(--page)' }}>
            El extracto coincide con <strong>{resultado.pareados}</strong> pago(s) (referencia y monto exactos); <strong>{resultado.sinPareja}</strong> no encontraron pareja.
            <div style={{ marginTop: 8, display: 'flex', gap: 8 }}>
              <button type="button" className="btn btn-success btn-sm" disabled={!resultado.pareados} onClick={async () => { await marcar(resultado.ids); setResultado(null); }}>Conciliar los {resultado.pareados} coincidentes</button>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setResultado(null)}>Descartar</button>
            </div>
          </div>
        )}
        {pagos === null ? <div className="cb muted">Cargando…</div> : vista.length === 0 ? (
          <div className="empty"><span className="ti ti-circle-check" /><p>No hay pagos por conciliar en este período.</p></div>
        ) : (
          <table className="data">
            <thead><tr><th></th><th>Fecha</th><th>Recibo</th><th>Estudiante</th><th>Banco / Ref.</th><th style={{ textAlign: 'right' }}>Monto</th><th>Estado</th></tr></thead>
            <tbody>{vista.map(p => (
              <tr key={p.id}>
                <td>{!p.conciliado && <input type="checkbox" checked={sel.has(p.id)} onChange={() => alternar(p.id)} aria-label="Elegir pago" />}</td>
                <td>{fechaCorta(p.fecha)}</td>
                <td>{p.comprobante_num}</td>
                <td>{nombreEst(p.financiero_cuotas?.estudiantes)}</td>
                <td>{p.banco || '—'}<div className="muted">{p.referencia_bancaria || 'sin referencia'}</div></td>
                <td style={{ textAlign: 'right' }}>{dinero(p.monto)}</td>
                <td>{p.conciliado ? <><span className="badge b-ok">Conciliado</span> <button type="button" className="btn btn-ghost btn-sm" onClick={() => marcar([p.id], false)}>Deshacer</button></> : <span className="badge b-warn">Pendiente</span>}</td>
              </tr>
            ))}</tbody>
          </table>
        )}
      </div>
    </div>
  );
}
