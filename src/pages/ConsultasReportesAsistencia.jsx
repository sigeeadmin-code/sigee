import React, { useMemo } from 'react';
import { useSearchParams, Navigate } from 'react-router-dom';

// Reutilizamos las pantallas existentes sin reescribir su lógica
const ReportesAsistencia = React.lazy(() => import('./ReportesAsistencia.jsx'));
const Asistencia = React.lazy(() => import('./Asistencia.jsx'));
const AnalisisAsistencia = React.lazy(() => import('./AnalisisAsistencia.jsx'));

const PESTANAS = [
  { id: 'resumen', label: 'Resumen / Alertas', icon: 'ti ti-chart-bar' },
  { id: 'consultas', label: 'Detalle por estudiante', icon: 'ti ti-calendar-check' },
  { id: 'analisis', label: 'Análisis y Riesgo', icon: 'ti ti-chart-dots' }
];

export default function ConsultasReportesAsistencia() {
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') || 'resumen';
  const tabValida = PESTANAS.some(p => p.id === tab) ? tab : 'resumen';

  const setTab = (id) => {
    const next = new URLSearchParams(params);
    next.set('tab', id);
    setParams(next, { replace: true });
  };

  const Contenido = useMemo(() => {
    if (tabValida === 'consultas') return Asistencia;
    if (tabValida === 'analisis') return AnalisisAsistencia;
    return ReportesAsistencia;
  }, [tabValida]);

  return (
    <div>
      {/* Cabecera + pestañas */}
      <div style={{ marginBottom: 16 }}>
        <h2 style={{ margin: '0 0 4px', fontSize: 20 }}>Consultas y Reportes de Asistencia</h2>
        <p style={{ margin: '0 0 14px', fontSize: 13, color: 'var(--slate)' }}>
          Resumen de alertas, detalle por estudiante y análisis de riesgo en un solo lugar
        </p>

        <div
          role="tablist"
          style={{
            display: 'flex',
            gap: 4,
            flexWrap: 'wrap',
            borderBottom: '1px solid var(--line, #e2e8f0)',
            paddingBottom: 0
          }}
        >
          {PESTANAS.map(p => {
            const activa = tabValida === p.id;
            return (
              <button
                key={p.id}
                role="tab"
                aria-selected={activa}
                type="button"
                onClick={() => setTab(p.id)}
                className={'btn btn-sm ' + (activa ? 'btn-primary' : 'btn-ghost')}
                style={{
                  borderRadius: '8px 8px 0 0',
                  borderBottom: activa ? '2px solid var(--brand, #0891b2)' : '2px solid transparent',
                  marginBottom: -1,
                  fontWeight: activa ? 700 : 500
                }}
              >
                <span className={p.icon} style={{ marginRight: 6 }} />
                {p.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Contenido de la pestaña activa */}
      <React.Suspense fallback={<div className="splash" style={{ minHeight: 200 }}>Cargando…</div>}>
        <Contenido />
      </React.Suspense>
    </div>
  );
}

/** Redirecciones de compatibilidad desde las rutas antiguas */
export function RedirectReportes() {
  return <Navigate to="/consultas-reportes-asistencia?tab=resumen" replace />;
}
export function RedirectConsultas() {
  return <Navigate to="/consultas-reportes-asistencia?tab=consultas" replace />;
}
export function RedirectAnalisis() {
  return <Navigate to="/consultas-reportes-asistencia?tab=analisis" replace />;
}
