import React, { useEffect, useMemo, useState } from 'react';
import { useSession } from '../lib/SessionContext.jsx';
import {
  fetchHistorialEstudiante,
  agruparPorPeriodo,
  resumenPeriodo
} from '../lib/expediente.js';
import { escalaDAAPA } from '../lib/calificaciones.js';

const fmt = n => (n === null || n === undefined || Number.isNaN(Number(n)) ? '—' : Number(n).toFixed(2));

const ESTADO_CLS = {
  aprobado: 'b-ok',
  supletorio: 'b-warn',
  reprobado: 'b-err',
  pendiente: 'b-muted'
};
const ESTADO_LABEL = {
  aprobado: 'Aprobado',
  supletorio: 'Supletorio',
  reprobado: 'Reprobado',
  pendiente: 'En curso'
};

/**
 * Expediente académico multi-periodo.
 * Props opcionales: estudianteId, nombreEstudiante (si se embebe desde Estudiantes).
 * Si no hay estudianteId, muestra selector mínimo / mensaje.
 */
export default function ExpedienteEstudiante({ estudianteId: estudianteIdProp, nombreEstudiante }) {
  const { profile } = useSession();
  const [estudianteId, setEstudianteId] = useState(estudianteIdProp || '');
  const [filas, setFilas] = useState([]);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (estudianteIdProp) setEstudianteId(estudianteIdProp);
  }, [estudianteIdProp]);

  useEffect(() => {
    if (!estudianteId) { setFilas([]); return; }
    let vivo = true;
    setCargando(true); setError('');
    fetchHistorialEstudiante(estudianteId)
      .then(d => { if (vivo) setFilas(d); })
      .catch(e => { if (vivo) setError(e.message || 'No se pudo cargar el expediente'); })
      .finally(() => { if (vivo) setCargando(false); });
    return () => { vivo = false; };
  }, [estudianteId]);

  const periodos = useMemo(() => agruparPorPeriodo(filas), [filas]);

  return (
    <div className="exp-page">
      <div className="exp-head">
        <div>
          <h2 style={{ margin: '0 0 4px' }}>Expediente académico</h2>
          <p className="muted" style={{ margin: 0, fontSize: 13 }}>
            {nombreEstudiante || 'Historial de calificaciones por periodo lectivo'}
            {profile?.rolDb === 'padre' ? ' · Vista familia' : ''}
          </p>
        </div>
      </div>

      {!estudianteId && (
        <div className="card"><div className="cb muted">
          Selecciona un estudiante desde Estudiantes → Expediente, o pasa el id del estudiante.
        </div></div>
      )}

      {error && <div className="lerr" style={{ marginBottom: 12 }}>{error}</div>}
      {cargando && <p className="muted">Cargando historial…</p>}

      {!cargando && estudianteId && periodos.length === 0 && (
        <div className="card"><div className="cb muted">
          Aún no hay historial cerrado para este estudiante. Las notas aparecen aquí cuando secretaría
          o administración ejecuta el <strong>cierre de periodo</strong> (trimestre o anual).
        </div></div>
      )}

      {periodos.map(p => {
        const r = resumenPeriodo(p.materias);
        const tituloPeriodo = p.periodo?.nombre || 'Periodo';
        const curso = [p.grado_nombre, p.paralelo_nombre].filter(Boolean).join(' ');
        return (
          <div key={p.periodo_id || tituloPeriodo} className="card exp-periodo" style={{ marginBottom: 14 }}>
            <div className="ch" style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
              <div>
                <h3 style={{ margin: 0 }}>{tituloPeriodo}</h3>
                {curso && <span className="muted" style={{ fontSize: 12 }}>{curso}</span>}
              </div>
              <div className="exp-resumen">
                <span className="exp-kpi">Promedio <b>{fmt(r.promedio)}</b></span>
                {r.escala && <span className={`badge ${r.escala.cls}`}>{r.escala.c}</span>}
                <span className="muted" style={{ fontSize: 12 }}>
                  {r.aprobadas} apr. · {r.reprobadas} rep. · {r.supletorio} supl.
                </span>
              </div>
            </div>
            <div className="cb" style={{ overflowX: 'auto' }}>
              <table className="data" style={{ width: '100%' }}>
                <thead>
                  <tr>
                    <th>Materia</th>
                    <th>Docente</th>
                    <th>T1</th><th>T2</th><th>T3</th>
                    <th>Prom.</th>
                    <th>Supl.</th>
                    <th>Final</th>
                    <th>Escala</th>
                    <th>Estado</th>
                  </tr>
                </thead>
                <tbody>
                  {p.materias.map(m => {
                    const esc = m.escala || (m.final != null ? escalaDAAPA(Number(m.final)).c : '—');
                    return (
                      <tr key={m.id}>
                        <td><strong>{m.materia_nombre}</strong></td>
                        <td className="muted" style={{ fontSize: 12 }}>{m.docente_nombre || '—'}</td>
                        <td>{fmt(m.t1)}</td>
                        <td>{fmt(m.t2)}</td>
                        <td>{fmt(m.t3)}</td>
                        <td>{fmt(m.promedio)}</td>
                        <td>{fmt(m.supletorio)}</td>
                        <td><strong>{fmt(m.final)}</strong></td>
                        <td>{esc}</td>
                        <td>
                          <span className={`badge ${ESTADO_CLS[m.estado] || 'b-muted'}`}>
                            {ESTADO_LABEL[m.estado] || m.estado}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        );
      })}

      <p className="muted" style={{ fontSize: 12, marginTop: 8 }}>
        Las notas del expediente son snapshots al cierre de periodo. El registro vivo sigue en Calificaciones.
      </p>
    </div>
  );
}
