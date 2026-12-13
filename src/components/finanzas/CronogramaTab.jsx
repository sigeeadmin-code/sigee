import React, { useEffect, useState, useCallback } from 'react';
import { fetchConfigCobros, guardarConfigCobros, borrarConfigCobros, cronogramaMasivo } from '../../lib/finanzas.js';
import { fetchGradosConParalelos } from '../../lib/data.js';
import { dinero } from '../../lib/finanzasCalc.js';
import { Campo, hoyISO } from './ui.jsx';

const VACIO = { nivel: '', valor_matricula: '', valor_pension: '', num_pensiones: 10, pct_recargo: 0, dia_venc: 5 };

export default function CronogramaTab({ inst, anio, setAnio, toast, onCambio }) {
  const [cfgs, setCfgs] = useState([]);
  const [grados, setGrados] = useState([]);
  const [f, setF] = useState(VACIO);
  const [g, setG] = useState({ inicio: hoyISO(), grado: '', paralelo: '' });
  const [res, setRes] = useState(null);
  const [ocupado, setOcupado] = useState(false);

  const cargar = useCallback(async () => {
    try { const [c, gr] = await Promise.all([fetchConfigCobros(inst, anio), fetchGradosConParalelos(inst)]); setCfgs(c); setGrados(gr); } catch (e) { toast.err(e); }
  }, [inst, anio]);   // eslint-disable-line
  useEffect(() => { cargar(); }, [cargar]);

  async function guardar() {
    if (!(Number(f.valor_pension) > 0)) return toast.err('Ingresa el valor de la pensión.');
    try {
      await guardarConfigCobros(inst, { anio_lectivo: anio, nivel: f.nivel || null, valor_matricula: Number(f.valor_matricula) || 0, valor_pension: Number(f.valor_pension), num_pensiones: Number(f.num_pensiones) || 10, pct_recargo: Number(f.pct_recargo) || 0, dia_venc: Number(f.dia_venc) || 5 });
      toast.ok('Valores guardados.'); setF(VACIO); await cargar();
    } catch (e) { toast.err(e); }
  }
  async function generar() {
    const cual = g.paralelo ? 'el paralelo elegido' : g.grado ? 'el curso elegido' : 'TODOS los estudiantes matriculados del colegio';
    if (!window.confirm(`Se generarán las cuotas de ${anio} para ${cual}. A quienes ya tienen cronograma no se les cambia nada. ¿Continuar?`)) return;
    setOcupado(true); setRes(null);
    try { setRes(await cronogramaMasivo(inst, anio, g.inicio, g.grado || null, g.paralelo || null)); toast.ok('Cronograma generado.'); onCambio?.(); } catch (e) { toast.err(e); }
    setOcupado(false);
  }
  const paralelos = grados.find(x => x.id === g.grado)?.paralelos || [];

  return (
    <div>
      <div className="card"><div className="cb" style={{ display: 'flex', gap: 12, alignItems: 'end', flexWrap: 'wrap' }}>
        <Campo label="Año lectivo"><input className="fc" value={anio} onChange={e => setAnio(e.target.value)} placeholder="2026-2027" style={{ maxWidth: 160 }} /></Campo>
        <p className="muted" style={{ margin: '0 0 12px' }}>Define cuánto cobra el colegio por matrícula y pensión en este año, y luego genera las cuotas de todos los estudiantes a la vez.</p>
      </div></div>

      <div className="card">
        <div className="ch"><h3>1. Valores de cobro de {anio}</h3></div>
        {cfgs.length > 0 && (
          <table className="data"><thead><tr><th>Curso</th><th style={{ textAlign: 'right' }}>Matrícula</th><th style={{ textAlign: 'right' }}>Pensión</th><th>N.º pensiones</th><th>Recargo mora</th><th>Vence el día</th><th></th></tr></thead>
            <tbody>{cfgs.map(c => (
              <tr key={c.id}><td>{c.nivel || 'Todos los cursos'}</td><td style={{ textAlign: 'right' }}>{dinero(c.valor_matricula)}</td><td style={{ textAlign: 'right' }}>{dinero(c.valor_pension)}</td><td>{c.num_pensiones}</td><td>{c.pct_recargo}%</td><td>{c.dia_venc}</td>
                <td><button className="btn btn-ghost btn-sm" onClick={async () => { if (window.confirm('¿Quitar estos valores? Las cuotas ya generadas no se tocan.')) { try { await borrarConfigCobros(c.id); await cargar(); } catch (e) { toast.err(e); } } }}>Quitar</button></td></tr>))}</tbody></table>
        )}
        <div className="cb">
          <div className="grid-3">
            <Campo label="Aplica a" ayuda="«Todos» sirve de valor general; un curso específico tiene prioridad."><select className="fc" value={f.nivel} onChange={e => setF({ ...f, nivel: e.target.value })}><option value="">Todos los cursos</option>{grados.map(x => <option key={x.id} value={x.nombre}>{x.nombre}</option>)}</select></Campo>
            <Campo label="Valor de matrícula"><input className="fc" type="number" min="0" step="0.01" value={f.valor_matricula} onChange={e => setF({ ...f, valor_matricula: e.target.value })} /></Campo>
            <Campo label="Valor de la pensión"><input className="fc" type="number" min="0" step="0.01" value={f.valor_pension} onChange={e => setF({ ...f, valor_pension: e.target.value })} /></Campo>
            <Campo label="N.º de pensiones"><input className="fc" type="number" min="1" max="12" value={f.num_pensiones} onChange={e => setF({ ...f, num_pensiones: e.target.value })} /></Campo>
            <Campo label="Recargo por mora (%)" ayuda="Confirma que el valor esté permitido por la normativa del Ministerio de Educación y la resolución de costos de tu distrito."><input className="fc" type="number" min="0" step="0.01" value={f.pct_recargo} onChange={e => setF({ ...f, pct_recargo: e.target.value })} /></Campo>
            <Campo label="Día de vencimiento (1-28)"><input className="fc" type="number" min="1" max="28" value={f.dia_venc} onChange={e => setF({ ...f, dia_venc: e.target.value })} /></Campo>
          </div>
          <button className="btn btn-primary" onClick={guardar}>Guardar valores</button>
        </div>
      </div>

      <div className="card">
        <div className="ch"><h3>2. Generar cronograma de cuotas</h3></div>
        <div className="cb">
          <div className="grid-3">
            <Campo label="Primera cuota vence en"><input className="fc" type="date" value={g.inicio} onChange={e => setG({ ...g, inicio: e.target.value })} /></Campo>
            <Campo label="Curso (opcional)"><select className="fc" value={g.grado} onChange={e => setG({ ...g, grado: e.target.value, paralelo: '' })}><option value="">Todos</option>{grados.map(x => <option key={x.id} value={x.id}>{x.nombre}</option>)}</select></Campo>
            <Campo label="Paralelo (opcional)"><select className="fc" value={g.paralelo} onChange={e => setG({ ...g, paralelo: e.target.value })} disabled={!g.grado}><option value="">Todos</option>{paralelos.map(x => <option key={x.id} value={x.id}>{x.nombre}</option>)}</select></Campo>
          </div>
          <button className="btn btn-primary" disabled={ocupado || cfgs.length === 0} onClick={generar}>{ocupado ? 'Generando…' : '📅 Generar cuotas'}</button>
          {cfgs.length === 0 && <span className="muted" style={{ marginLeft: 10 }}>Primero guarda los valores de cobro.</span>}
          {res && (
            <div style={{ marginTop: 14, background: 'var(--page)', borderRadius: 8, padding: 12, fontSize: 13 }}>
              <strong>{res.creados}</strong> estudiante(s) con cuotas nuevas · <strong>{res.omitidos}</strong> ya tenían cronograma · <strong>{res.errores.length}</strong> con error.
              {res.errores.length > 0 && <ul style={{ margin: '6px 0 0 18px' }}>{res.errores.slice(0, 20).map((e, i) => <li key={i}>{e.estudiante}: {e.error}</li>)}</ul>}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
