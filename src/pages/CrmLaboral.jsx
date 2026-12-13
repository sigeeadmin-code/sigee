import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useSession } from '../lib/SessionContext.jsx';

/**
 * CRM laboral del plantel: ficha de trabajadores (docentes y personal),
 * cargos y contratos. Alimenta la nómina.
 * SQL: 2026-12-08_crm_laboral_ficha.sql
 */
const ROLES = ['super_admin', 'admin_plantel', 'contador_plantel', 'secretario'];

export default function CrmLaboral() {
  const { profile, institucion } = useSession();
  const inst = institucion?.id;
  const [trabajadores, setTrabajadores] = useState(null);
  const [error, setError] = useState('');
  const [q, setQ] = useState('');

  const cargar = useCallback(async () => {
    if (!inst) return;
    setError('');
    try {
      const { supabase } = await import('../lib/supabase.js');
      const { data, error: err } = await supabase
        .from('trabajadores')
        .select('id, cedula, nombres, apellidos, email, telefono, activo, tipo_vinculacion, banco, cuenta_bancaria')
        .eq('institucion_id', inst)
        .order('apellidos')
        .limit(500);
      if (err) throw err;
      setTrabajadores(data || []);
    } catch (e) {
      setTrabajadores([]);
      setError(e.message || 'No se pudo cargar personal. ¿Aplicaste el SQL de CRM laboral?');
    }
  }, [inst]);

  useEffect(() => { cargar(); }, [cargar]);

  const vista = useMemo(() => {
    const t = (q || '').trim().toLowerCase();
    if (!t) return trabajadores || [];
    return (trabajadores || []).filter(x =>
      `${x.apellidos} ${x.nombres} ${x.cedula} ${x.email || ''}`.toLowerCase().includes(t)
    );
  }, [trabajadores, q]);

  if (!ROLES.includes(profile?.rolDb) || !inst) {
    return (
      <div className="empty">
        <span className="ti ti-lock" />
        <p>Solo Dirección, Secretaría o Colecturía gestionan el personal laboral.</p>
      </div>
    );
  }

  return (
    <div>
      <div style={{ marginBottom: 16, display: 'flex', flexWrap: 'wrap', gap: 12, justifyContent: 'space-between', alignItems: 'end' }}>
        <div>
          <h2 style={{ margin: 0 }}>Personal / CRM laboral</h2>
          <p className="muted" style={{ margin: '4px 0 0' }}>
            Docentes y personal de {institucion?.nombre}. Base para generar la nómina.
          </p>
        </div>
        <Link className="btn btn-primary" to="/nomina">Ir a Nómina</Link>
      </div>

      {error && (
        <div className="card" style={{ marginBottom: 12 }}>
          <div className="cb" style={{ background: 'var(--amberXL)', color: 'var(--amberD)', fontSize: 13 }}>
            <strong>{error}</strong>
            <div style={{ marginTop: 6 }}>Ejecuta en Supabase el script <code>supabase/sql/2026-12-08_crm_laboral_ficha.sql</code>.</div>
          </div>
        </div>
      )}

      <div className="card">
        <div className="ch" style={{ flexWrap: 'wrap', gap: 8 }}>
          <h3>Trabajadores del plantel</h3>
          <input
            className="fc"
            style={{ maxWidth: 260 }}
            placeholder="Buscar por nombre o cédula…"
            value={q}
            onChange={e => setQ(e.target.value)}
          />
          <button type="button" className="btn btn-secondary btn-sm" onClick={cargar}>Actualizar</button>
        </div>
        {trabajadores === null ? (
          <div className="cb muted">Cargando…</div>
        ) : vista.length === 0 ? (
          <div className="empty">
            <span className="ti ti-id-badge" />
            <p>
              {error
                ? 'Sin tabla de trabajadores o sin permiso RLS.'
                : 'Aún no hay personal registrado. Cuando el SQL esté aplicado, podrás dar de alta docentes aquí (ficha, cargo y contrato con sueldo).'}
            </p>
            <p className="muted" style={{ marginTop: 8 }}>
              Mientras tanto, el módulo <strong>Docentes</strong> sigue siendo la ficha académica; el CRM laboral es la ficha de contrato y pago.
            </p>
          </div>
        ) : (
          <table className="data">
            <thead>
              <tr>
                <th>Trabajador</th>
                <th>Cédula</th>
                <th>Contacto</th>
                <th>Cuenta</th>
                <th>Estado</th>
              </tr>
            </thead>
            <tbody>
              {vista.map(t => (
                <tr key={t.id}>
                  <td>{t.apellidos} {t.nombres}</td>
                  <td>{t.cedula}</td>
                  <td>{t.email || '—'}<div className="muted">{t.telefono || ''}</div></td>
                  <td>{t.banco || '—'}{t.cuenta_bancaria ? <div className="muted">{t.cuenta_bancaria}</div> : null}</td>
                  <td>{t.activo ? <span className="badge b-ok">Activo</span> : <span className="badge b-warn">Inactivo</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
