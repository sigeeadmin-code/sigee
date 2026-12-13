import React, { useEffect, useMemo, useState, useCallback } from 'react';
import { fetchCartera } from '../../lib/finanzas.js';
import { descargarLibro } from '../../lib/exportLibro.js';
import { coincideBusqueda } from '../../lib/fichaAsistencia.js';
import { dinero } from '../../lib/finanzasCalc.js';
import { Metric, nombreEst } from './ui.jsx';

export default function CarteraTab({ inst, anio, toast, onCobrar, refresco }) {
  const [filas, setFilas] = useState(null);
  const [q, setQ] = useState('');
  const [solo, setSolo] = useState('vencida');

  const cargar = useCallback(async () => {
    setFilas(null);
    try { setFilas(await fetchCartera(inst, anio)); } catch (e) { toast.err(e); setFilas([]); }
  }, [inst, anio]);   // eslint-disable-line
  useEffect(() => { cargar(); }, [cargar, refresco]);

  const vista = useMemo(() => (filas || []).filter(f => (solo === 'todos' || Number(f.deuda_vencida) > 0) && (!q.trim() || coincideBusqueda(`${f.apellidos} ${f.nombres} ${f.cedula} ${f.curso} ${f.paralelo}`, q))), [filas, q, solo]);
  const tot = useMemo(() => (filas || []).reduce((a, f) => ({ deuda: a.deuda + Number(f.deuda_total), venc: a.venc + Number(f.deuda_vencida), mora: a.mora + (Number(f.deuda_vencida) > 0 ? 1 : 0) }), { deuda: 0, venc: 0, mora: 0 }), [filas]);

  function exportar() {
    descargarLibro(`cartera_${new Date().toISOString().slice(0, 10)}.xlsx`, [{
      nombre: 'Cartera', cols: ['Estudiante', 'Cédula', 'Curso', 'Paralelo', 'Cuotas pendientes', 'Cuotas vencidas', 'Deuda total', 'Deuda vencida', 'Días de mora', 'Representante', 'Teléfono', 'Correo'],
      filas: vista.map(f => ({ Estudiante: nombreEst(f), 'Cédula': f.cedula || '', Curso: f.curso || '', Paralelo: f.paralelo || '', 'Cuotas pendientes': f.cuotas_pendientes, 'Cuotas vencidas': f.cuotas_vencidas, 'Deuda total': Number(f.deuda_total), 'Deuda vencida': Number(f.deuda_vencida), 'Días de mora': f.dias_max_mora, Representante: f.rep_nombre || '', 'Teléfono': f.rep_telefono || '', 'Correo': f.rep_email || '' }))
    }]);
  }

  return (
    <div>
      <div className="grid-3">
        <Metric color="amber" label="Cartera total" value={dinero(tot.deuda)} />
        <Metric color="red" label="Cartera vencida" value={dinero(tot.venc)} />
        <Metric color="purple" label="Estudiantes en mora" value={tot.mora} />
      </div>
      <div className="card">
        <div className="ch" style={{ flexWrap: 'wrap', gap: 8 }}>
          <h3>Cartera por estudiante</h3>
          <div className="search-bar" style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <input className="fc" placeholder="Buscar…" value={q} onChange={e => setQ(e.target.value)} />
            <select className="fc" style={{ maxWidth: 190 }} value={solo} onChange={e => setSolo(e.target.value)}><option value="vencida">Solo con mora</option><option value="todos">Todos con saldo</option></select>
            <button className="btn btn-secondary btn-sm" onClick={exportar} disabled={!vista.length}>⬇ Excel</button>
          </div>
        </div>
        {filas === null ? <div className="cb muted">Calculando cartera…</div> : vista.length === 0 ? (
          <div className="empty"><span className="ti ti-circle-check" /><p>{filas.length ? 'Nadie coincide con el filtro.' : 'No hay valores pendientes. Si aún no generaste las cuotas, usa la pestaña «Cronograma».'}</p></div>
        ) : (
          <table className="data">
            <thead><tr><th>Estudiante</th><th>Curso</th><th style={{ textAlign: 'right' }}>Vencido</th><th style={{ textAlign: 'right' }}>Deuda total</th><th>Mora</th><th>Representante</th><th></th></tr></thead>
            <tbody>{vista.map(f => (
              <tr key={f.estudiante_id}>
                <td>{nombreEst(f)}<div className="muted">{f.cedula}</div></td>
                <td>{f.curso || '—'} {f.paralelo || ''}</td>
                <td style={{ textAlign: 'right', color: Number(f.deuda_vencida) > 0 ? 'var(--redD)' : undefined, fontWeight: 700 }}>{dinero(f.deuda_vencida)}</td>
                <td style={{ textAlign: 'right' }}>{dinero(f.deuda_total)}</td>
                <td>{f.dias_max_mora > 0 ? `${f.dias_max_mora} días` : '—'}</td>
                <td>{f.rep_nombre || <span className="muted">sin representante</span>}<div className="muted">{f.rep_telefono || ''}</div></td>
                <td><button className="btn btn-primary btn-sm" onClick={() => onCobrar({ id: f.estudiante_id, nombres: f.nombres, apellidos: f.apellidos, cedula: f.cedula })}>Cobrar</button></td>
              </tr>))}</tbody>
          </table>
        )}
      </div>
    </div>
  );
}
