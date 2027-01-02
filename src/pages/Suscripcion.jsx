import React, { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase.js';
import { useSession } from '../lib/SessionContext.jsx';

const rpc = async (fn, args) => { const { data, error } = await supabase.rpc(fn, args); if (error) throw error; return data; };
const DIA = 864e5, PRORROGA = 3 * DIA;
const dia = (d) => new Date(d).toLocaleDateString('es-EC');
export const estadoSuscripcion = (hasta) => {
  const v = new Date(hasta).getTime(), ahora = Date.now();
  return { cortado: ahora > v + PRORROGA, prorroga: ahora > v && ahora <= v + PRORROGA, porVencer: ahora <= v && v - ahora <= DIA, corte: v + PRORROGA };
};

function ReportarPago() {
  const [c, setC] = useState('');
  const [pendiente, setPendiente] = useState(null);
  const [msg, setMsg] = useState('');
  const leer = () => supabase.from('doc_pagos').select('comprobante, estado').order('creado_at', { ascending: false }).limit(1).then(({ data }) => setPendiente(data?.[0] || null));
  useEffect(() => { leer(); }, []);
  const enviar = async (e) => {
    e.preventDefault();
    try { await rpc('doc_reportar_pago', { p_comprobante: c }); setC(''); setMsg(''); leer(); } catch (er) { setMsg(er.message); }
  };
  if (pendiente?.estado === 'pendiente') return <p role="status">Tu pago (comprobante {pendiente.comprobante}) está en revisión.</p>;
  return (
    <form onSubmit={enviar} style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 8 }}>
      {pendiente?.estado === 'rechazado' && <p style={{ width: '100%' }}>Tu último comprobante fue rechazado. Revísalo y vuelve a enviarlo.</p>}
      <input className="fc" required minLength={4} placeholder="N.º de comprobante" aria-label="Número de comprobante" value={c} onChange={(e) => setC(e.target.value)} />
      <button className="btn btn-primary">Registrar pago de US$ 5</button>
      <small style={{ width: '100%' }}>Datos para transferir: solicítalos a sigee.admin@gmail.com</small>
      {msg && <p role="alert">{msg}</p>}
    </form>
  );
}

export function AvisoSuscripcion() {
  const { profile } = useSession();
  if (!profile.independiente) return null;
  const s = estadoSuscripcion(profile.gratisHasta);
  if (!s.porVencer && !s.prorroga) return null;
  return (
    <div role="alert" className="card" style={{ padding: 14, marginBottom: 12, borderLeft: `5px solid ${s.prorroga ? '#dc2626' : '#d97706'}` }}>
      <b>{s.prorroga ? `Tu suscripción venció. Tienes prórroga hasta el ${dia(s.corte)}.` : `Hoy vence tu suscripción (${dia(profile.gratisHasta)}). Renuévala.`}</b>
      <ReportarPago />
    </div>
  );
}

export function SuscripcionVencida() {
  return (
    <div className="card" style={{ maxWidth: 440, margin: '40px auto', padding: 20 }}>
      <h2>Renueva tu suscripción</h2>
      <p>El acceso está suspendido porque terminó la prórroga de 3 días. Tus cursos, asistencia y notas <b>se conservan</b>. Vuelve cuando se apruebe tu pago.</p>
      <ReportarPago />
      <button className="btn" style={{ marginTop: 12 }} onClick={() => window.location.reload()}>Ya me aprobaron · Actualizar</button>{' '}
      <button className="btn" onClick={() => supabase.auth.signOut({ scope: 'local' })}>Salir</button>
    </div>
  );
}

export function PagosDocentes() {
  const [filas, setFilas] = useState([]);
  const [msg, setMsg] = useState('');
  const leer = () => rpc('doc_pagos_lista').then((r) => setFilas(r || [])).catch((e) => setMsg(e.message));
  useEffect(() => { leer(); }, []);
  const revisar = (id, ok) => rpc('doc_revisar_pago', { p_id: id, p_aprobar: ok }).then(leer).catch((e) => setMsg(e.message));
  const mes = new Date().toISOString().slice(0, 7);
  const suma = (l) => l.reduce((s, x) => s + Number(x.monto), 0).toFixed(2);
  const aprobados = filas.filter((f) => f.estado === 'aprobado');
  return (
    <section className="card" style={{ padding: 16, marginBottom: 16 }}>
      <h3>Suscripciones de docentes (US$ 5 al mes)</h3>
      <p>Cobrado este mes: <b>US$ {suma(aprobados.filter((f) => f.revisado?.startsWith(mes)))}</b> · Total cobrado: <b>US$ {suma(aprobados)}</b> · Pendientes de revisión: <b>{filas.filter((f) => f.estado === 'pendiente').length}</b></p>
      {msg && <p role="alert">{msg}</p>}
      {filas.length ? (
        <div style={{ overflowX: 'auto' }}><table className="table"><thead><tr>{['Docente', 'Cédula', 'Comprobante', 'Fecha', 'Monto', 'Estado', 'Vigente hasta', ''].map((t) => <th key={t}>{t}</th>)}</tr></thead>
          <tbody>{filas.map((f) => <tr key={f.id}><td>{f.docente}</td><td>{f.cedula}</td><td>{f.comprobante}</td><td>{dia(f.fecha)}</td><td>${Number(f.monto).toFixed(2)}</td><td>{f.estado}</td><td>{dia(f.hasta)}</td>
            <td style={{ whiteSpace: 'nowrap' }}>{f.estado === 'pendiente' && <><button className="btn btn-primary" onClick={() => revisar(f.id, true)}>Aprobar</button>{' '}<button className="btn" onClick={() => revisar(f.id, false)}>Rechazar</button></>}</td></tr>)}</tbody></table></div>
      ) : <p>Aún no hay pagos registrados.</p>}
    </section>
  );
}
