import React, { useEffect, useMemo, useState, useCallback } from 'react';
import { fetchCartera, fetchEstudiantesConCurso } from '../../lib/finanzas.js';
import { descargarLibro } from '../../lib/exportLibro.js';
import { coincideBusqueda } from '../../lib/fichaAsistencia.js';
import { dinero } from '../../lib/finanzasCalc.js';
import { Metric, nombreEst } from './ui.jsx';

/**
 * Cartera del plantel: siempre parte de los estudiantes con matrícula activa.
 * Si aún no hay cuotas (cronograma), se listan igual con saldo $0 y aviso para generarlas.
 * La RPC financiero_cartera aporta saldos/mora cuando existen cuotas.
 */
export default function CarteraTab({ inst, anio, toast, onCobrar, refresco, onIrCronograma }) {
  const [filas, setFilas] = useState(null);
  const [matriculados, setMatriculados] = useState(0);
  const [sinCronograma, setSinCronograma] = useState(0);
  const [q, setQ] = useState('');
  const [solo, setSolo] = useState('todos');

  const cargar = useCallback(async () => {
    setFilas(null);
    try {
      const [cartera, ests] = await Promise.all([
        fetchCartera(inst, anio).catch(() => []),
        fetchEstudiantesConCurso(inst).catch(() => []),
      ]);
      setMatriculados(ests.length);

      const porId = new Map();
      for (const c of cartera || []) {
        porId.set(c.estudiante_id, {
          ...c,
          sin_cronograma: false,
        });
      }

      // Enlazar matrículas activas: si no tienen fila de cartera, aparecen como sin cronograma.
      for (const e of ests) {
        if (!porId.has(e.id)) {
          porId.set(e.id, {
            estudiante_id: e.id,
            nombres: e.nombres,
            apellidos: e.apellidos,
            cedula: e.cedula,
            curso: e.curso || '',
            paralelo: e.paralelo || '',
            cuotas_pendientes: 0,
            cuotas_vencidas: 0,
            deuda_total: 0,
            deuda_vencida: 0,
            dias_max_mora: 0,
            rep_nombre: e.rep_nombre || null,
            rep_telefono: e.rep_telefono || null,
            rep_email: e.rep_email || null,
            sin_cronograma: true,
          });
        }
      }

      const lista = [...porId.values()];
      setSinCronograma(lista.filter(x => x.sin_cronograma).length);
      setFilas(lista);

      // Si nadie tiene deuda, conviene ver a todos (incl. sin cronograma).
      const hayDeuda = lista.some(x => Number(x.deuda_total) > 0 || Number(x.deuda_vencida) > 0);
      if (!hayDeuda) setSolo('todos');
    } catch (e) {
      toast.err(e);
      setFilas([]);
      setMatriculados(0);
      setSinCronograma(0);
    }
  }, [inst, anio]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { cargar(); }, [cargar, refresco]);

  const vista = useMemo(() => {
    return (filas || []).filter(f => {
      if (solo === 'vencida' && !(Number(f.deuda_vencida) > 0)) return false;
      if (solo === 'saldo' && !(Number(f.deuda_total) > 0)) return false;
      if (solo === 'sin_cronograma' && !f.sin_cronograma) return false;
      if (q.trim() && !coincideBusqueda(`${f.apellidos} ${f.nombres} ${f.cedula} ${f.curso} ${f.paralelo}`, q)) return false;
      return true;
    });
  }, [filas, q, solo]);

  const tot = useMemo(() => (filas || []).reduce((a, f) => ({
    deuda: a.deuda + Number(f.deuda_total || 0),
    venc: a.venc + Number(f.deuda_vencida || 0),
    mora: a.mora + (Number(f.deuda_vencida) > 0 ? 1 : 0),
  }), { deuda: 0, venc: 0, mora: 0 }), [filas]);

  function exportar() {
    descargarLibro(`cartera_${new Date().toISOString().slice(0, 10)}.xlsx`, [{
      nombre: 'Cartera',
      cols: ['Estudiante', 'Cédula', 'Curso', 'Paralelo', 'Cuotas pendientes', 'Cuotas vencidas', 'Deuda total', 'Deuda vencida', 'Días de mora', 'Estado financiero', 'Representante', 'Teléfono', 'Correo'],
      filas: vista.map(f => ({
        Estudiante: nombreEst(f),
        'Cédula': f.cedula || '',
        Curso: f.curso || '',
        Paralelo: f.paralelo || '',
        'Cuotas pendientes': f.cuotas_pendientes,
        'Cuotas vencidas': f.cuotas_vencidas,
        'Deuda total': Number(f.deuda_total),
        'Deuda vencida': Number(f.deuda_vencida),
        'Días de mora': f.dias_max_mora,
        'Estado financiero': f.sin_cronograma ? 'Sin cronograma' : (Number(f.deuda_vencida) > 0 ? 'En mora' : (Number(f.deuda_total) > 0 ? 'Con saldo' : 'Al día')),
        Representante: f.rep_nombre || '',
        'Teléfono': f.rep_telefono || '',
        'Correo': f.rep_email || '',
      })),
    }]);
  }

  return (
    <div>
      <div className="grid-3" style={{ marginBottom: 12 }}>
        <Metric color="teal" label="Matriculados activos" value={matriculados} sub={sinCronograma > 0 ? `${sinCronograma} sin cronograma de cuotas` : 'Enlazados a finanzas'} />
        <Metric color="amber" label="Cartera total" value={dinero(tot.deuda)} />
        <Metric color="red" label="Cartera vencida" value={dinero(tot.venc)} sub={tot.mora ? `${tot.mora} en mora` : undefined} />
      </div>

      {filas && sinCronograma > 0 && (
        <div className="card" style={{ marginBottom: 12 }}>
          <div className="cb" style={{ background: 'var(--amberXL)', color: 'var(--amberD)', fontSize: 13 }}>
            <strong>{sinCronograma} estudiante(s)</strong> con matrícula activa aún no tienen cuotas de {anio || 'este año'}.
            {' '}Los saldos aparecen en $0 hasta que generes el cronograma (matrícula + pensiones) en la pestaña <strong>Cronograma</strong>.
            {typeof onIrCronograma === 'function' && (
              <div style={{ marginTop: 8 }}>
                <button type="button" className="btn btn-primary btn-sm" onClick={onIrCronograma}>Ir a Cronograma</button>
              </div>
            )}
          </div>
        </div>
      )}

      <div className="card">
        <div className="ch" style={{ flexWrap: 'wrap', gap: 8 }}>
          <h3>Cartera por estudiante</h3>
          <div className="search-bar" style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <input className="fc" placeholder="Buscar por nombre o cédula…" value={q} onChange={e => setQ(e.target.value)} />
            <select className="fc" style={{ maxWidth: 220 }} value={solo} onChange={e => setSolo(e.target.value)}>
              <option value="todos">Todos los matriculados</option>
              <option value="saldo">Con saldo</option>
              <option value="vencida">Solo con mora</option>
              <option value="sin_cronograma">Sin cronograma</option>
            </select>
            <button type="button" className="btn btn-secondary btn-sm" onClick={exportar} disabled={!vista.length}>⬇ Excel</button>
          </div>
        </div>

        {filas === null ? (
          <div className="cb muted">Cargando estudiantes y cartera…</div>
        ) : vista.length === 0 ? (
          <div className="empty">
            <span className="ti ti-users" />
            <p>
              {matriculados === 0
                ? 'No hay estudiantes con matrícula activa en este plantel. Cárgalos en el módulo Estudiantes.'
                : filas.length
                  ? 'Nadie coincide con el filtro actual.'
                  : 'No se pudieron cargar estudiantes ni cartera. Revisa la conexión o los permisos RLS.'}
            </p>
          </div>
        ) : (
          <table className="data">
            <thead>
              <tr>
                <th>Estudiante</th>
                <th>Curso</th>
                <th style={{ textAlign: 'right' }}>Vencido</th>
                <th style={{ textAlign: 'right' }}>Deuda total</th>
                <th>Estado</th>
                <th>Representante</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {vista.map(f => (
                <tr key={f.estudiante_id}>
                  <td>
                    {nombreEst(f)}
                    <div className="muted">{f.cedula}</div>
                  </td>
                  <td>{f.curso || '—'} {f.paralelo || ''}</td>
                  <td style={{ textAlign: 'right', color: Number(f.deuda_vencida) > 0 ? 'var(--redD)' : undefined, fontWeight: 700 }}>
                    {dinero(f.deuda_vencida)}
                  </td>
                  <td style={{ textAlign: 'right' }}>{dinero(f.deuda_total)}</td>
                  <td>
                    {f.sin_cronograma ? (
                      <span className="badge b-warn">Sin cronograma</span>
                    ) : Number(f.deuda_vencida) > 0 ? (
                      <span className="badge b-err">{f.dias_max_mora > 0 ? `${f.dias_max_mora} d mora` : 'En mora'}</span>
                    ) : Number(f.deuda_total) > 0 ? (
                      <span className="badge b-info">Con saldo</span>
                    ) : (
                      <span className="badge b-ok">Al día</span>
                    )}
                  </td>
                  <td>
                    {f.rep_nombre || <span className="muted">sin representante</span>}
                    <div className="muted">{f.rep_telefono || ''}</div>
                  </td>
                  <td>
                    {f.sin_cronograma ? (
                      <button type="button" className="btn btn-secondary btn-sm" onClick={onIrCronograma}>
                        Generar cuotas
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        onClick={() => onCobrar({ id: f.estudiante_id, nombres: f.nombres, apellidos: f.apellidos, cedula: f.cedula })}
                      >
                        Cobrar
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
