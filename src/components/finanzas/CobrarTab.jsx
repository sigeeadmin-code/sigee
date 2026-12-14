import React, { useEffect, useMemo, useState } from 'react';
import { buscarEstudiantes, fetchEstadoCuenta, cobrarEstudiante, anularPago, aplicarBeca, fetchDatosRecibo } from '../../lib/finanzas.js';
import { dinero, saldoCuota, nombreCuota, estadoCuota, resumenEstadoCuenta, repartirPago, r2 } from '../../lib/finanzasCalc.js';
import { Metric, BadgeCuota, Modal, Campo, hoyISO, fechaCorta, nombreEst } from './ui.jsx';
import ReciboCobro from '../ReciboCobro.jsx';
import { crearClienteBackend } from '../../lib/backend.js';
import { API_URL } from '../../lib/data.js';
import { supabase } from '../../lib/supabase.js';

const llamarBackend = crearClienteBackend({
  apiUrl: API_URL,
  getSession: () => supabase.auth.getSession(),
  refreshSession: () => supabase.auth.refreshSession()
});

const METODOS = [['efectivo', 'Efectivo'], ['transferencia', 'Transferencia'], ['deposito', 'Depósito'], ['tarjeta', 'Tarjeta'], ['cheque', 'Cheque']];
const pideReferencia = m => ['transferencia', 'deposito', 'cheque'].includes(m);

export default function CobrarTab({ inst, profile, toast, estudianteInicial, onCambio }) {
  const [texto, setTexto] = useState('');
  const [resultados, setResultados] = useState([]);
  const [est, setEst] = useState(null);
  const [data, setData] = useState({ cuotas: [], pagos: [] });
  const [cargando, setCargando] = useState(false);
  const [sel, setSel] = useState(new Set());
  const [f, setF] = useState({ monto: '', metodo: 'efectivo', fecha: hoyISO(), banco: '', referencia: '' });
  const [guardando, setGuardando] = useState(false);
  const [pagandoOnline, setPagandoOnline] = useState(false);
  const [recibo, setRecibo] = useState(null);
  const [datosRecibo, setDatosRecibo] = useState(null);
  const [modalAnular, setModalAnular] = useState(null);
  const [modalBeca, setModalBeca] = useState(null);

  useEffect(() => { fetchDatosRecibo(inst).then(setDatosRecibo).catch(() => {}); }, [inst]);

  useEffect(() => {
    const t = setTimeout(async () => {
      if (texto.trim().length < 2) { setResultados([]); return; }
      try { setResultados(await buscarEstudiantes(inst, texto)); } catch (e) { toast.err(e); }
    }, 300);
    return () => clearTimeout(t);
  }, [texto, inst]); // eslint-disable-line

  async function abrir(e) {
    setEst(e); setResultados([]); setTexto(''); setSel(new Set()); setCargando(true);
    try { setData(await fetchEstadoCuenta(e.id, { refrescar: true })); } catch (er) { toast.err(er); }
    setCargando(false);
  }
  useEffect(() => { if (estudianteInicial) abrir(estudianteInicial); /* eslint-disable-next-line */ }, [estudianteInicial?.id]);

  const recargar = async () => { if (est) setData(await fetchEstadoCuenta(est.id, { refrescar: true })); onCambio?.(); };

  const pendientes = data.cuotas.filter(c => saldoCuota(c) > 0 && !['condonada', 'convenio'].includes(c.estado));
  const resumen = useMemo(() => resumenEstadoCuenta(data.cuotas), [data.cuotas]);
  const aCobrar = sel.size ? pendientes.filter(c => sel.has(c.id)) : pendientes;
  const totalElegido = r2(aCobrar.reduce((s, c) => s + saldoCuota(c), 0));
  const monto = Number(f.monto) || 0;
  const vista = useMemo(() => repartirPago(aCobrar, monto), [aCobrar, monto]);

  useEffect(() => { setF(x => ({ ...x, monto: totalElegido > 0 ? String(totalElegido) : '' })); /* eslint-disable-next-line */ }, [est?.id, sel.size, data.cuotas.length]);

  const alternar = id => setSel(prev => { const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n; });

  async function cobrar() {
    if (monto <= 0) return toast.err('Ingresa un monto mayor a cero.');
    if (pideReferencia(f.metodo) && !f.referencia.trim()) return toast.err('Ingresa el número de comprobante o referencia.');
    if (vista.sobrante > 0.009) return toast.err(`El monto supera lo pendiente en ${dinero(vista.sobrante)}.`);
    setGuardando(true);
    try {
      const r = await cobrarEstudiante(est.id, monto, f.metodo, f.fecha, { cuotas: sel.size ? [...sel] : null, banco: f.banco, referencia: f.referencia });
      const lineas = r.pagos.map(p => { const c = data.cuotas.find(x => x.id === p.cuota_id); return { concepto: nombreCuota(c || {}), monto: Number(p.monto), ivaPct: Number(c?.iva_pct) || 0 }; });
      setRecibo({ comprobante: r.comprobante, fecha: f.fecha, metodo: f.metodo, referencia: f.referencia, banco: f.banco, estudiante: { nombre: nombreEst(est), cedula: est.cedula }, lineas, cobradoPor: `${profile.nombres || ''} ${profile.apellidos || ''}`.trim() });
      toast.ok(`Cobro registrado. Recibo ${r.comprobante}.`);
      setSel(new Set()); setF(x => ({ ...x, referencia: '', banco: '' }));
      await recargar();
    } catch (e) { toast.err(e); }
    setGuardando(false);
  }

  async function pagarEnLinea() {
    if (!est || monto <= 0) return toast.err('Indica un monto válido.');
    if (vista.sobrante > 0.009) return toast.err(`El monto supera lo pendiente en ${dinero(vista.sobrante)}.`);
    setPagandoOnline(true);
    try {
      const origin = window.location.origin;
      const r = await llamarBackend('POST', '/pasarela/iniciar', {
        estudiante_id: est.id,
        monto,
        cuota_ids: sel.size ? [...sel] : [],
        response_url: `${origin}/financiero?pasarela=retorno`,
        cancel_url: `${origin}/financiero?pasarela=cancelado`
      });
      if (r.client_tx_id) sessionStorage.setItem('sigee_pasarela_tx', r.client_tx_id);
      if (r.payment_url) window.location.href = r.payment_url;
      else toast.err('La pasarela no devolvió URL de pago.');
    } catch (e) { toast.err(e); }
    finally { setPagandoOnline(false); }
  }

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('pasarela') !== 'retorno') return;
    const tx = sessionStorage.getItem('sigee_pasarela_tx');
    if (!tx) return;
    (async () => {
      try {
        const r = await llamarBackend('POST', '/pasarela/confirmar', { client_tx_id: tx });
        sessionStorage.removeItem('sigee_pasarela_tx');
        if (r.ok) toast.ok(r.comprobante ? `Pago en línea OK. Recibo ${r.comprobante}.` : 'Pago en línea confirmado.');
        else toast.err('El pago no fue aprobado en la pasarela.');
      } catch (e) { toast.err(e); }
      try { window.history.replaceState({}, '', window.location.pathname); } catch { /* */ }
    })();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function reciboDe(comprobante) {
    const ps = data.pagos.filter(p => p.comprobante_num === comprobante && !p.anulado);
    if (!ps.length) return;
    const p0 = ps[0];
    setRecibo({
      comprobante, fecha: p0.fecha, metodo: p0.metodo, referencia: p0.referencia_bancaria, banco: p0.banco, estudiante: { nombre: nombreEst(est), cedula: est.cedula },
      lineas: ps.map(p => { const c = data.cuotas.find(x => x.id === p.cuota_id); return { concepto: nombreCuota(c || {}), monto: Number(p.monto), ivaPct: Number(c?.iva_pct) || 0 }; })
    });
  }

  async function confirmarAnular(motivo) {
    try { await anularPago(modalAnular.id, motivo); toast.ok('Pago anulado: el sistema generó el asiento de reverso.'); setModalAnular(null); await recargar(); } catch (e) { toast.err(e); }
  }
  async function confirmarBeca(b) {
    try { await aplicarBeca(modalBeca.id, b.tipo, Number(b.valor), b.motivo); toast.ok('Descuento aplicado.'); setModalBeca(null); await recargar(); } catch (e) { toast.err(e); }
  }

  return (
    <div>
      <div className="card"><div className="cb">
        <label className="fl">Buscar estudiante (nombre, apellido o cédula)</label>
        <input className="fc" value={texto} onChange={e => setTexto(e.target.value)} placeholder="Ej.: Pérez Ana" autoFocus />
        {resultados.length > 0 && (
          <div style={{ border: '1px solid var(--line)', borderRadius: 8, marginTop: 6, maxHeight: 260, overflow: 'auto' }}>
            {resultados.map(r => <button type="button" key={r.id} className="btn btn-ghost" style={{ display: 'block', width: '100%', textAlign: 'left', border: 'none', borderBottom: '1px solid var(--line)', borderRadius: 0 }} onClick={() => abrir(r)}>{nombreEst(r)} <span className="muted">· {r.cedula || 'sin cédula'}</span></button>)}
          </div>
        )}
      </div></div>

      {!est && <div className="empty"><span className="ti ti-cash" /><p>Busca a un estudiante para ver su estado de cuenta y registrar un cobro.</p></div>}

      {est && (
        <>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
            <h3 style={{ margin: 0 }}>{nombreEst(est)} <span className="muted" style={{ fontWeight: 400 }}>· {est.cedula || 'sin cédula'}</span></h3>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setEst(null); setData({ cuotas: [], pagos: [] }); }}>Cambiar</button>
          </div>
          <div className="grid-4">
            <Metric color="blue" label="Total del año" value={dinero(resumen.total)} />
            <Metric color="green" label="Pagado" value={dinero(resumen.pagado)} />
            <Metric color="amber" label="Pendiente" value={dinero(resumen.pendiente)} />
            <Metric color="red" label="Vencido" value={dinero(resumen.vencido)} sub={resumen.vencidas ? `${resumen.vencidas} cuota(s)` : null} />
          </div>

          {cargando ? <p className="muted">Cargando…</p> : data.cuotas.length === 0 ? (
            <div className="empty"><span className="ti ti-calendar-off" /><p>Este estudiante no tiene cuotas. Genera el cronograma (pestaña «Cronograma») o asígnale un rubro.</p></div>
          ) : (
            <div className="card">
              <div className="ch"><h3>Cuotas</h3><span className="muted">Marca las cuotas que paga; si no marcas ninguna se cobran las más antiguas primero.</span></div>
              <table className="data">
                <thead><tr><th></th><th>Concepto</th><th>Año</th><th>Vence</th><th style={{ textAlign: 'right' }}>Valor</th><th style={{ textAlign: 'right' }}>Desc.</th><th style={{ textAlign: 'right' }}>Mora</th><th style={{ textAlign: 'right' }}>Saldo</th><th>Estado</th><th></th></tr></thead>
                <tbody>
                  {data.cuotas.map(c => {
                    const s = saldoCuota(c); const puede = s > 0 && !['condonada', 'convenio'].includes(c.estado);
                    return (
                      <tr key={c.id}>
                        <td>{puede && <input type="checkbox" checked={sel.has(c.id)} onChange={() => alternar(c.id)} aria-label={'Elegir ' + nombreCuota(c)} />}</td>
                        <td>{nombreCuota(c)}{c.iva_pct > 0 && <span className="muted"> · IVA {c.iva_pct}%</span>}</td>
                        <td>{c.anio_lectivo}</td><td>{fechaCorta(c.vencimiento)}</td>
                        <td style={{ textAlign: 'right' }}>{dinero(c.valor)}</td><td style={{ textAlign: 'right' }}>{c.descuento > 0 ? dinero(c.descuento) : '—'}</td>
                        <td style={{ textAlign: 'right' }}>{c.mora > 0 ? dinero(c.mora) : '—'}</td><td style={{ textAlign: 'right', fontWeight: 700 }}>{dinero(s)}</td>
                        <td><BadgeCuota cuota={c} /></td>
                        <td>{puede && c.tipo !== 'rubro' && <button type="button" className="btn btn-ghost btn-sm" onClick={() => setModalBeca(c)}>Descuento</button>}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {pendientes.length > 0 && (
            <div className="card">
              <div className="ch"><h3>Registrar cobro</h3><span className="muted">Se emite un solo recibo aunque cubra varias cuotas. «Pagar en línea» usa la pasarela configurada (PayPhone).</span></div>
              <div className="cb">
                <div className="grid-3">
                  <Campo label="Monto recibido (USD)"><input className="fc" type="number" min="0" step="0.01" value={f.monto} onChange={e => setF({ ...f, monto: e.target.value })} /></Campo>
                  <Campo label="Forma de pago"><select className="fc" value={f.metodo} onChange={e => setF({ ...f, metodo: e.target.value })}>{METODOS.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></Campo>
                  <Campo label="Fecha del pago"><input className="fc" type="date" max={hoyISO()} value={f.fecha} onChange={e => setF({ ...f, fecha: e.target.value })} /></Campo>
                </div>
                {pideReferencia(f.metodo) && (
                  <div className="grid-2">
                    <Campo label="Banco"><input className="fc" value={f.banco} onChange={e => setF({ ...f, banco: e.target.value })} placeholder="Ej.: Pichincha" /></Campo>
                    <Campo label="N.º de comprobante / referencia"><input className="fc" value={f.referencia} onChange={e => setF({ ...f, referencia: e.target.value })} /></Campo>
                  </div>
                )}
                {monto > 0 && (
                  <div style={{ background: 'var(--page)', borderRadius: 8, padding: 12, marginBottom: 12, fontSize: 13 }}>
                    <strong>Se aplicará a:</strong>
                    <ul style={{ margin: '6px 0 0 18px' }}>
                      {vista.aplicaciones.map(a => <li key={a.cuota.id}>{nombreCuota(a.cuota)}: {dinero(a.monto)} {a.salda ? '(queda pagada)' : '(abono parcial)'}</li>)}
                    </ul>
                    {vista.sobrante > 0.009 && <div style={{ color: 'var(--redD)', marginTop: 6 }}>⚠ El monto supera lo pendiente por {dinero(vista.sobrante)}.</div>}
                  </div>
                )}
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                  <button type="button" className="btn btn-primary" disabled={guardando || monto <= 0 || vista.sobrante > 0.009} onClick={cobrar}>{guardando ? 'Registrando…' : '💵 Registrar cobro'}</button>
                  <button type="button" className="btn btn-secondary" disabled={pagandoOnline || monto <= 0 || vista.sobrante > 0.009} onClick={pagarEnLinea}>{pagandoOnline ? 'Abriendo pasarela…' : '💳 Pagar en línea'}</button>
                </div>
              </div>
            </div>
          )}

          {data.pagos.length > 0 && (
            <div className="card">
              <div className="ch"><h3>Historial de pagos</h3></div>
              <table className="data">
                <thead><tr><th>Fecha</th><th>Recibo</th><th>Concepto</th><th>Forma</th><th style={{ textAlign: 'right' }}>Monto</th><th>Estado</th><th></th></tr></thead>
                <tbody>
                  {data.pagos.map(p => { const c = data.cuotas.find(x => x.id === p.cuota_id); return (
                    <tr key={p.id} style={p.anulado ? { opacity: .55, textDecoration: 'line-through' } : null}>
                      <td>{fechaCorta(p.fecha)}</td><td>{p.comprobante_num}</td><td>{nombreCuota(c || {})}</td><td>{p.metodo}{p.referencia_bancaria ? ` · ${p.referencia_bancaria}` : ''}</td>
                      <td style={{ textAlign: 'right' }}>{dinero(p.monto)}</td>
                      <td>{p.anulado ? <span className="badge b-err">Anulado</span> : p.conciliado ? <span className="badge b-ok">Conciliado</span> : <span className="badge b-info">Registrado</span>}</td>
                      <td style={{ whiteSpace: 'nowrap' }}>
                        {!p.anulado && <button type="button" className="btn btn-ghost btn-sm" onClick={() => reciboDe(p.comprobante_num)}>Recibo</button>}{' '}
                        {!p.anulado && <button type="button" className="btn btn-ghost btn-sm" onClick={() => setModalAnular(p)}>Anular</button>}
                      </td>
                    </tr>
                  ); })}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      {recibo && <ReciboCobro recibo={recibo} emisor={datosRecibo} onClose={() => setRecibo(null)} />}
      {modalAnular && <ModalMotivo titulo="Anular pago" etiqueta="Motivo de la anulación (queda en la auditoría)" boton="Anular pago" peligro onClose={() => setModalAnular(null)} onOk={confirmarAnular} />}
      {modalBeca && <ModalBeca cuota={modalBeca} onClose={() => setModalBeca(null)} onOk={confirmarBeca} />}
    </div>
  );
}

function ModalMotivo({ titulo, etiqueta, boton, peligro, onClose, onOk }) {
  const [m, setM] = useState(''); const [ocupado, setOcupado] = useState(false);
  return (
    <Modal titulo={titulo} onClose={onClose}>
      <Campo label={etiqueta}><textarea className="fc" rows={3} value={m} onChange={e => setM(e.target.value)} /></Campo>
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
        <button type="button" className="btn btn-secondary" onClick={onClose}>Cancelar</button>
        <button type="button" className={'btn ' + (peligro ? 'btn-danger' : 'btn-primary')} disabled={ocupado || m.trim().length < 5} onClick={async () => { setOcupado(true); await onOk(m.trim()); setOcupado(false); }}>{boton}</button>
      </div>
    </Modal>
  );
}
export { ModalMotivo };

function ModalBeca({ cuota, onClose, onOk }) {
  const [b, setB] = useState({ tipo: 'porcentaje', valor: '', motivo: '' }); const [ocupado, setOcupado] = useState(false);
  const valido = Number(b.valor) > 0 && b.motivo.trim().length >= 5 && (b.tipo === 'monto' || Number(b.valor) <= 100);
  return (
    <Modal titulo={`Descuento — ${nombreCuota(cuota)}`} onClose={onClose}>
      <div className="grid-2">
        <Campo label="Tipo"><select className="fc" value={b.tipo} onChange={e => setB({ ...b, tipo: e.target.value })}><option value="porcentaje">Porcentaje (%)</option><option value="monto">Monto (USD)</option></select></Campo>
        <Campo label="Valor"><input className="fc" type="number" min="0" step="0.01" value={b.valor} onChange={e => setB({ ...b, valor: e.target.value })} /></Campo>
      </div>
      <Campo label="Motivo (beca, hermanos, pronto pago…)"><input className="fc" value={b.motivo} onChange={e => setB({ ...b, motivo: e.target.value })} /></Campo>
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
        <button type="button" className="btn btn-secondary" onClick={onClose}>Cancelar</button>
        <button type="button" className="btn btn-primary" disabled={!valido || ocupado} onClick={async () => { setOcupado(true); await onOk(b); setOcupado(false); }}>Aplicar descuento</button>
      </div>
    </Modal>
  );
}
