import React, { useEffect, useMemo, useState, useCallback } from 'react';
import { fetchCartera, fetchEstadoCuenta, fetchCuentasCobro, fetchDatosRecibo, registrarRecordatorio, enviarRecordatorio, estadoEnvios, fetchRecordatorios } from '../../lib/finanzas.js';
import { textoRecordatorio, dinero } from '../../lib/finanzasCalc.js';
import { urlWhatsApp } from '../../lib/fichaAsistencia.js';
import { coincideBusqueda } from '../../lib/fichaAsistencia.js';
import { fechaCorta, nombreEst } from './ui.jsx';

const ICONO = { whatsapp: '💬 WhatsApp', email: '✉️ Correo', push: '🔔 Push' };

export default function RecordatoriosTab({ inst, anio, profile, toast }) {
  const [filas, setFilas] = useState(null);
  const [hist, setHist] = useState([]);
  const [q, setQ] = useState('');
  const [envios, setEnvios] = useState({ correo: null, push: null });
  const [ocupado, setOcupado] = useState(null);

  const cargar = useCallback(async () => {
    try { const [c, h] = await Promise.all([fetchCartera(inst, anio), fetchRecordatorios(inst, 60)]); setFilas(c.filter(x => Number(x.deuda_vencida) > 0)); setHist(h); } catch (e) { toast.err(e); setFilas([]); }
  }, [inst, anio]);   // eslint-disable-line
  useEffect(() => { cargar(); estadoEnvios().then(setEnvios).catch(() => setEnvios({ correo: false, push: false })); }, [cargar]);

  const vista = useMemo(() => (filas || []).filter(f => !q.trim() || coincideBusqueda(`${f.apellidos} ${f.nombres} ${f.cedula} ${f.curso}`, q)), [filas, q]);

  async function whatsapp(f) {
    if (!f.rep_telefono) return toast.err('El representante no tiene un teléfono registrado.');
    setOcupado(f.estudiante_id + 'w');
    try {
      const [{ cuotas }, cuentas, d] = await Promise.all([fetchEstadoCuenta(f.estudiante_id), fetchCuentasCobro(inst), fetchDatosRecibo(inst)]);
      const mensaje = textoRecordatorio({ colegio: d.colegio?.nombre || 'el colegio', estudiante: nombreEst(f), representante: f.rep_nombre, cuotas, cuentas: cuentas.filter(c => c.activa) });
      const url = urlWhatsApp(f.rep_telefono, mensaje);
      if (!url) return toast.err('El teléfono del representante no parece un celular ecuatoriano válido.');
      window.open(url, '_blank', 'noopener');
      await registrarRecordatorio(inst, { estudianteId: f.estudiante_id, canal: 'whatsapp', destinatario: f.rep_telefono, mensaje, estado: 'generado' }, profile.id);
      toast.ok('WhatsApp abierto con el mensaje listo. Confirma el envío en tu teléfono o WhatsApp Web.'); cargar();
    } catch (e) { toast.err(e); }
    setOcupado(null);
  }
  async function porServidor(f, canal) {
    setOcupado(f.estudiante_id + canal);
    try { const r = await enviarRecordatorio(f.estudiante_id, canal); toast.ok(canal === 'email' ? `Correo enviado a ${r.destinos?.join(', ')}.` : `Notificación enviada a ${r.enviados} dispositivo(s).`); cargar(); } catch (e) { toast.err(e); }
    setOcupado(null);
  }

  return (
    <div>
      {(envios.correo === false || envios.push === false) && (
        <div className="card"><div className="cb" style={{ background: 'var(--amberXL)', color: 'var(--amberD)', fontSize: 13 }}>
          {envios.correo === false && <div>✉️ El envío de correo aún no está activado en el servidor de SIGEE.</div>}
          {envios.push === false && <div>🔔 Las notificaciones push aún no están activadas en el servidor de SIGEE.</div>}
          <div>WhatsApp funciona siempre: se abre con el mensaje listo y tú confirmas el envío.</div>
        </div></div>
      )}
      <div className="card">
        <div className="ch"><h3>Representantes con valores vencidos</h3><input className="fc" style={{ maxWidth: 220 }} placeholder="Buscar…" value={q} onChange={e => setQ(e.target.value)} /></div>
        {filas === null ? <div className="cb muted">Cargando…</div> : vista.length === 0 ? <div className="empty"><span className="ti ti-mood-smile" /><p>No hay valores vencidos por recordar.</p></div> : (
          <table className="data"><thead><tr><th>Estudiante</th><th style={{ textAlign: 'right' }}>Vencido</th><th>Representante</th><th>Enviar recordatorio</th></tr></thead>
            <tbody>{vista.map(f => (
              <tr key={f.estudiante_id}>
                <td>{nombreEst(f)}<div className="muted">{f.curso} {f.paralelo}</div></td>
                <td style={{ textAlign: 'right', fontWeight: 700, color: 'var(--redD)' }}>{dinero(f.deuda_vencida)}<div className="muted">{f.dias_max_mora} días</div></td>
                <td>{f.rep_nombre || <span className="muted">sin representante</span>}<div className="muted">{f.rep_telefono} {f.rep_email}</div></td>
                <td style={{ whiteSpace: 'nowrap' }}>
                  <button className="btn btn-success btn-sm" disabled={!f.rep_telefono || ocupado === f.estudiante_id + 'w'} onClick={() => whatsapp(f)}>WhatsApp</button>{' '}
                  <button className="btn btn-secondary btn-sm" disabled={!f.rep_email || envios.correo === false || ocupado === f.estudiante_id + 'email'} onClick={() => porServidor(f, 'email')}>Correo</button>{' '}
                  <button className="btn btn-secondary btn-sm" disabled={envios.push === false || ocupado === f.estudiante_id + 'push'} onClick={() => porServidor(f, 'push')}>Push</button>
                </td></tr>))}</tbody></table>
        )}
      </div>
      {hist.length > 0 && (
        <div className="card"><div className="ch"><h3>Últimos recordatorios</h3></div>
          <table className="data"><thead><tr><th>Fecha</th><th>Estudiante</th><th>Canal</th><th>Destino</th><th>Estado</th></tr></thead>
            <tbody>{hist.map(h => <tr key={h.id}><td>{fechaCorta(h.fecha_hora?.slice(0, 10))}</td><td>{nombreEst(h.estudiantes)}</td><td>{ICONO[h.canal] || h.canal}</td><td>{h.destinatario || '—'}</td><td><span className={'badge ' + (h.estado === 'enviado' ? 'b-ok' : h.estado === 'fallido' ? 'b-err' : 'b-info')}>{h.estado === 'generado' ? 'Mensaje generado' : h.estado}</span></td></tr>)}</tbody></table>
        </div>
      )}
    </div>
  );
}
