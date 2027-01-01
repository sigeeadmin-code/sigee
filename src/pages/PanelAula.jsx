import React, { useEffect, useMemo, useState } from 'react';
import { supabase } from '../lib/supabase.js';

const todo = async (tabla, cols) => {
  let out = [];
  for (let i = 0; ; i += 1000) {
    const { data, error } = await supabase.from(tabla).select(cols).order('id').range(i, i + 999);
    if (error) throw error;
    out = out.concat(data);
    if (data.length < 1000) return out;
  }
};
const norm = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const prom = (a) => (a.length ? a.reduce((s, x) => s + Number(x), 0) / a.length : null);
const Barra = ({ v, color }) => <div style={{ background: 'rgba(128,128,128,.2)', borderRadius: 6, height: 8 }}><div style={{ width: `${v}%`, background: color, height: 8, borderRadius: 6 }} /></div>;

export default function PanelAula() {
  const [d, setD] = useState(null);
  const [error, setError] = useState('');
  const [curso, setCurso] = useState('');
  const [q, setQ] = useState('');
  useEffect(() => {
    Promise.all([
      todo('matriculas', 'id, estudiante_id, paralelo_id, estado, estudiantes(nombres, apellidos, cedula), paralelos(nombre, grados(nombre))'),
      todo('asistencia', 'id, estudiante_id, estado'),
      todo('calificaciones', 'id, estudiante_id, nota'),
      todo('calificaciones_aportes', 'id, estudiante_id, valor'),
    ]).then(([m, a, n, p]) => setD({ m, a, n, p })).catch((e) => setError(e.message));
  }, []);

  const filas = useMemo(() => !d ? [] : d.m.filter((m) => m.estado === 'activa').map((m) => {
    const de = (l) => l.filter((x) => x.estudiante_id === m.estudiante_id);
    const as = de(d.a);
    const cuenta = (e) => as.filter((x) => x.estado === e).length;
    const base = as.length - cuenta('justificado');
    const notas = de(d.n).filter((x) => x.nota != null).map((x) => x.nota);
    const parciales = de(d.p).filter((x) => x.valor != null).map((x) => x.valor);
    return {
      id: m.estudiante_id, nombre: `${m.estudiantes.apellidos} ${m.estudiantes.nombres}`, cedula: m.estudiantes.cedula,
      curso: `${m.paralelos.grados.nombre} ${m.paralelos.nombre}`,
      faltas: cuenta('ausente'), atrasos: cuenta('atraso'), just: cuenta('justificado'),
      asistencia: base ? Math.round((100 * (base - cuenta('ausente'))) / base) : null,
      nota: prom(notas) ?? prom(parciales), parcial: !notas.length && parciales.length > 0,
    };
  }), [d]);

  if (error) return <div className="card" style={{ padding: 16 }} role="alert">{error}</div>;
  if (!d) return <div className="splash">Cargando panel…</div>;

  const cursos = [...new Set(filas.map((f) => f.curso))].sort();
  const enCurso = filas.filter((f) => !curso || f.curso === curso);
  const ver = enCurso.filter((f) => norm(`${f.nombre} ${f.cedula}`).includes(norm(q.trim())));
  const faltan = ver.filter((f) => f.faltas > 0).sort((a, b) => b.faltas - a.faltas);
  const bajas = ver.filter((f) => f.nota != null).sort((a, b) => a.nota - b.nota);
  const media = (l, k) => prom(l.map((f) => f[k]).filter((v) => v != null));
  const fmt = (v, s = '') => (v == null ? '—' : `${Number(v.toFixed(2))}${s}`);
  const kpis = [
    ['Estudiantes', enCurso.length],
    ['Asistencia media', fmt(media(enCurso, 'asistencia'), '%')],
    ['Promedio', fmt(media(enCurso, 'nota'))],
    ['En riesgo (menos de 7)', enCurso.filter((f) => f.nota != null && f.nota < 7).length],
  ];
  const Tarjeta = ({ titulo, children }) => <div className="card" style={{ padding: 16, minWidth: 0 }}><h3 style={{ marginTop: 0 }}>{titulo}</h3>{children}</div>;
  const rejilla = (min) => ({ display: 'grid', gridTemplateColumns: `repeat(auto-fit, minmax(min(${min}px, 100%), 1fr))`, gap: 12, marginBottom: 12 });
  const Lista = ({ datos, valor, color, vacio }) => datos.length ? datos.slice(0, q ? 50 : 10).map((f) => (
    <div key={f.id} style={{ display: 'flex', justifyContent: 'space-between', gap: 8, padding: '8px 0', borderBottom: '1px solid rgba(128,128,128,.2)' }}>
      <span><b>{f.nombre}</b><br /><small>{f.curso} · asistencia {fmt(f.asistencia, '%')} · {f.atrasos} atrasos · {f.just} justificadas</small></span>
      <b style={{ color: color(f), whiteSpace: 'nowrap' }}>{valor(f)}</b>
    </div>
  )) : <p>{vacio}</p>;

  return (
    <div>
      <div style={rejilla(240)}>
        <input className="fc" aria-label="Buscar estudiante" placeholder="Buscar estudiante por nombre o cédula" value={q} onChange={(e) => setQ(e.target.value)} />
        <select className="fc" aria-label="Curso" value={curso} onChange={(e) => setCurso(e.target.value)}><option value="">Todos los cursos</option>{cursos.map((c) => <option key={c}>{c}</option>)}</select>
      </div>
      <div style={rejilla(150)}>{kpis.map(([t, v]) => <div key={t} className="card" style={{ padding: 16 }}><small>{t}</small><div style={{ fontSize: 28, fontWeight: 700 }}>{v}</div></div>)}</div>
      <div style={rejilla(340)}>
        <Tarjeta titulo="Los que más faltan"><Lista datos={faltan} valor={(f) => `${f.faltas} faltas`} color={() => '#dc2626'} vacio="Sin faltas registradas." /></Tarjeta>
        <Tarjeta titulo="Alerta temprana: notas más bajas"><Lista datos={bajas} valor={(f) => `${fmt(f.nota)}${f.parcial ? ' (parcial)' : ''}`} color={(f) => (f.nota < 7 ? '#dc2626' : '#16a34a')} vacio="Aún no hay notas." /></Tarjeta>
      </div>
      <Tarjeta titulo="Estadísticas por curso">
        {cursos.length ? cursos.map((c) => { const l = filas.filter((f) => f.curso === c); const a = media(l, 'asistencia'); const n = media(l, 'nota'); return (
          <div key={c} style={{ marginBottom: 14 }}>
            <b>{c}</b> · {l.length} estudiantes · {l.reduce((s, f) => s + f.faltas, 0)} faltas
            <small style={{ display: 'block' }}>Asistencia {fmt(a, '%')}</small><Barra v={a || 0} color="#2563eb" />
            <small style={{ display: 'block' }}>Promedio {fmt(n)}</small><Barra v={(n || 0) * 10} color={n != null && n < 7 ? '#dc2626' : '#16a34a'} />
          </div>); }) : <p>Crea tu primer curso en «Mis cursos».</p>}
      </Tarjeta>
    </div>
  );
}
