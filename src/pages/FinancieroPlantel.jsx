import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useSession } from '../lib/SessionContext.jsx';
import { supabase } from '../lib/supabase.js';

/**
 * Financiero del plantel (pensiones / cobros internos).
 * Distinto del Financiero Super Admin (licencias SIGEE por colegio).
 */
export default function FinancieroPlantel() {
  const { institucion, profile, demo } = useSession();
  const institucionId = institucion?.id;
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [tablasOk, setTablasOk] = useState(null);
  const [rubros, setRubros] = useState([]);
  const [resumen, setResumen] = useState({ pendientes: 0, cobradoMes: 0, estudiantesConDeuda: 0 });

  const cargar = useCallback(async () => {
    if (!institucionId) return;
    setLoading(true);
    setError('');
    try {
      // Detecta si ya existen tablas de cobro plantel (migración finanzas plantel)
      const { error: eRub } = await supabase.from('rubros_cobro').select('id').eq('institucion_id', institucionId).limit(1);
      if (eRub && /relation|does not exist|schema cache/i.test(eRub.message)) {
        setTablasOk(false);
        setRubros([]);
        setLoading(false);
        return;
      }
      if (eRub) throw new Error(eRub.message);
      setTablasOk(true);

      const { data: lista, error: e2 } = await supabase
        .from('rubros_cobro')
        .select('id, nombre, monto, activo, periodicidad')
        .eq('institucion_id', institucionId)
        .order('nombre');
      if (e2) throw new Error(e2.message);
      setRubros(lista || []);

      // Resumen opcional si existe cartera_cobros
      const { data: cartera, error: e3 } = await supabase
        .from('cartera_cobros')
        .select('id, estado, monto, pagado')
        .eq('institucion_id', institucionId)
        .limit(500);
      if (!e3 && cartera) {
        const pendientes = cartera.filter(c => c.estado === 'pendiente' || c.estado === 'vencido').length;
        const cobradoMes = cartera.filter(c => c.estado === 'pagado').reduce((s, c) => s + Number(c.pagado || c.monto || 0), 0);
        setResumen({
          pendientes,
          cobradoMes,
          estudiantesConDeuda: pendientes
        });
      }
    } catch (e) {
      setError(e.message || 'No se pudo cargar el financiero del plantel');
      setTablasOk(false);
    }
    setLoading(false);
  }, [institucionId]);

  useEffect(() => { cargar(); }, [cargar]);

  if (!institucionId) {
    return <p className="muted">Selecciona un plantel para ver el módulo financiero.</p>;
  }

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, marginBottom: 14 }}>
        <div>
          <h2 style={{ margin: '0 0 4px' }}><span className="ti ti-cash" /> Financiero del plantel</h2>
          <p className="muted" style={{ margin: 0, fontSize: 13 }}>
            {institucion?.nombre} · Pensiones, rubros y cobranza interna
            {demo?.esDemo ? ' · entorno de demostración' : ''}
          </p>
        </div>
        <button type="button" className="btn btn-secondary" onClick={cargar} disabled={loading}>↻ Actualizar</button>
      </div>

      {error && <div className="lerr" style={{ marginBottom: 12 }}>{error}</div>}

      {loading && <p className="muted">Cargando…</p>}

      {!loading && tablasOk === false && (
        <div className="card">
          <div className="cb">
            <h3 style={{ marginTop: 0 }}>Módulo habilitado en el menú</h3>
            <p style={{ fontSize: 14, lineHeight: 1.5 }}>
              La pantalla de <strong>Financiero del plantel</strong> ya no está bloqueada para el administrador
              (antes solo Super Admin veía el cobro de <em>licencias SIGEE</em>).
            </p>
            <p style={{ fontSize: 14, lineHeight: 1.5 }} className="muted">
              Aún no están en esta base las tablas de pensiones/rubros del colegio
              (<code>rubros_cobro</code>, <code>cartera_cobros</code>). Cuando Claude aplique la migración de
              finanzas plantel, aquí aparecerán rubros, cartera y pagos.
            </p>
            <ul style={{ fontSize: 13, color: 'var(--slate)' }}>
              <li>Licencias y activación del sistema: menú <Link to="/licencias">Licencias y activación</Link></li>
              <li>Nómina del personal: módulo Nómina / CRM laboral (rama correspondiente)</li>
            </ul>
            <p style={{ fontSize: 13, marginBottom: 0 }}>
              Rol actual: <strong>{profile?.rolDb || profile?.rol}</strong>
            </p>
          </div>
        </div>
      )}

      {!loading && tablasOk && (
        <>
          <div className="grid-3" style={{ marginBottom: 14 }}>
            <div className="metric m-amber">
              <div className="m-lbl">Pendientes / vencidos</div>
              <div className="m-val">{resumen.pendientes}</div>
            </div>
            <div className="metric m-green">
              <div className="m-lbl">Cobrado (registros pagados)</div>
              <div className="m-val">{Number(resumen.cobradoMes).toLocaleString('es-EC', { style: 'currency', currency: 'USD' })}</div>
            </div>
            <div className="metric m-red">
              <div className="m-lbl">Rubros activos</div>
              <div className="m-val">{rubros.filter(r => r.activo !== false).length}</div>
            </div>
          </div>

          <div className="card">
            <div className="ch"><h3>Rubros de cobro</h3></div>
            <div className="cb" style={{ padding: 0 }}>
              {rubros.length === 0 ? (
                <p className="muted" style={{ padding: 16 }}>No hay rubros configurados aún.</p>
              ) : (
                <table className="data" style={{ width: '100%' }}>
                  <thead>
                    <tr><th>Nombre</th><th>Monto</th><th>Periodicidad</th><th>Estado</th></tr>
                  </thead>
                  <tbody>
                    {rubros.map(r => (
                      <tr key={r.id}>
                        <td>{r.nombre}</td>
                        <td>{Number(r.monto || 0).toLocaleString('es-EC', { style: 'currency', currency: 'USD' })}</td>
                        <td>{r.periodicidad || '—'}</td>
                        <td>{r.activo === false ? <span className="badge b-muted">Inactivo</span> : <span className="badge b-ok">Activo</span>}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
