import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useSession } from '../lib/SessionContext.jsx';

/**
 * Nómina del plantel (N1).
 * Requiere SQL en Supabase: 2026-12-08_crm_laboral_ficha.sql + 2026-12-08_nomina_aditiva.sql
 * Flujo: Personal (CRM laboral) → contratos → novedades → generar roles → asiento → CSV banco → marcar pagados.
 */
const ROLES = ['super_admin', 'admin_plantel', 'contador_plantel', 'secretario'];

export default function Nomina() {
  const { profile, institucion } = useSession();
  const inst = institucion?.id;
  const [listo, setListo] = useState(null);

  useEffect(() => {
    // Comprueba si existen tablas de nómina (sin romper si aún no se aplicó el SQL).
    let cancel = false;
    (async () => {
      try {
        const { supabase } = await import('../lib/supabase.js');
        const { error } = await supabase.from('periodos_nomina').select('id').limit(1);
        if (!cancel) setListo(!error);
      } catch {
        if (!cancel) setListo(false);
      }
    })();
    return () => { cancel = true; };
  }, []);

  if (!ROLES.includes(profile?.rolDb) || !inst) {
    return (
      <div className="empty">
        <span className="ti ti-lock" />
        <p>La nómina es para Dirección, Secretaría o Colecturía del plantel.</p>
      </div>
    );
  }

  return (
    <div>
      <div style={{ marginBottom: 16 }}>
        <h2 style={{ margin: 0 }}>Nómina docente y personal</h2>
        <p className="muted" style={{ margin: '4px 0 0' }}>
          {institucion?.nombre} · Periodos, novedades, roles de pago, asiento contable y archivo bancario.
        </p>
      </div>

      {listo === false && (
        <div className="card" style={{ marginBottom: 12 }}>
          <div className="cb" style={{ background: 'var(--amberXL)', color: 'var(--amberD)', fontSize: 13 }}>
            <strong>Falta aplicar el SQL de nómina en Supabase.</strong>
            <ol style={{ margin: '8px 0 0 18px' }}>
              <li>Ejecuta <code>supabase/sql/2026-12-08_crm_laboral_ficha.sql</code> (trabajadores, cargos, contratos).</li>
              <li>Ejecuta <code>supabase/sql/2026-12-08_nomina_aditiva.sql</code> (periodos, novedades, roles, asientos, RLS).</li>
              <li>Recarga esta página.</li>
            </ol>
          </div>
        </div>
      )}

      <div className="grid-3" style={{ marginBottom: 12 }}>
        <div className="card" style={{ margin: 0, padding: 16 }}>
          <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--slate)', textTransform: 'uppercase' }}>1. Personal</div>
          <p style={{ margin: '8px 0', fontSize: 14 }}>Alta de docentes/trabajadores, cargos del plantel y contratos (sueldo, modelo IESS).</p>
          <Link className="btn btn-primary btn-sm" to="/crm-laboral">Abrir CRM laboral</Link>
        </div>
        <div className="card" style={{ margin: 0, padding: 16 }}>
          <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--slate)', textTransform: 'uppercase' }}>2. Periodo y novedades</div>
          <p style={{ margin: '8px 0', fontSize: 14 }}>Abre el mes (YYYY-MM), carga días/horas, bonos, anticipos y descuentos por persona.</p>
          <span className="badge b-info">{listo ? 'Listo cuando SQL esté aplicado' : 'Requiere SQL'}</span>
        </div>
        <div className="card" style={{ margin: 0, padding: 16 }}>
          <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--slate)', textTransform: 'uppercase' }}>3. Roles y pago</div>
          <p style={{ margin: '8px 0', fontSize: 14 }}>Generar roles, asiento Debe=Haber, CSV bancario y marcar pagados.</p>
          <span className="badge b-info">Cálculo en servidor</span>
        </div>
      </div>

      <div className="card">
        <div className="ch"><h3>Configuración recomendada</h3></div>
        <div className="cb" style={{ fontSize: 14, lineHeight: 1.55 }}>
          <ol style={{ margin: '0 0 0 18px' }}>
            <li>En <strong>CRM laboral</strong>: registra a cada docente (cédula, cuenta bancaria) y su <strong>contrato</strong> (sueldo base, modelo de contratación).</li>
            <li>Define o revisa <strong>modelos de contratación</strong> (fijo, ocasional, etc.) y parámetros anuales IESS si aplica.</li>
            <li>Cada mes: elige periodo → carga novedades → <strong>Generar roles</strong> → revisa líquidos → cierra con asiento cuadrado → descarga CSV → marca pagados.</li>
          </ol>
          <p className="muted" style={{ marginTop: 12 }}>
            La UI completa de novedades/roles (N1 del paquete de integración) se activa cuando el SQL y los servicios de servidor están desplegados.
            Mientras tanto usa este panel y el CRM laboral para dejar el personal listo.
          </p>
        </div>
      </div>
    </div>
  );
}
