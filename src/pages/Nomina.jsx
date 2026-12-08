import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useSession } from '../lib/SessionContext.jsx';
import {
  periodoActual,
  fetchOAbrirPeriodo,
  fetchParametrosAnio,
  fetchTrabajadoresNomina,
  fetchNovedades,
  upsertNovedad,
  fetchRolesPeriodo,
  generarRolesPeriodo,
  marcarRolesPagados,
  construirAsientoDesdeRoles,
  guardarAsientoSiCuadrado,
  descargarCsvBancario,
  round2
} from '../lib/nomina/dataNomina.js';

function money(n) {
  return Number(n || 0).toLocaleString('es-EC', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export default function Nomina() {
  const { profile, institucion } = useSession();
  const institucionId = institucion?.id;
  const puedeEditar = ['super_admin', 'admin_plantel', 'secretario', 'contador_plantel'].includes(profile?.rolDb);

  const [periodo, setPeriodo] = useState(periodoActual());
  const [periodoRow, setPeriodoRow] = useState(null);
  const [parametros, setParametros] = useState(null);
  const [trabajadores, setTrabajadores] = useState([]);
  const [novedades, setNovedades] = useState([]);
  const [roles, setRoles] = useState([]);
  const [asiento, setAsiento] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [toast, setToast] = useState(null);
  const [tab, setTab] = useState('roles'); // novedades | roles | asiento
  const [editNov, setEditNov] = useState(null); // trabajador_id en edición

  const cargar = useCallback(async () => {
    if (!institucionId) return;
    setLoading(true); setError('');
    try {
      const anio = Number(periodo.slice(0, 4));
      const [pr, params, trabs, novs, rols] = await Promise.all([
        fetchOAbrirPeriodo(institucionId, periodo),
        fetchParametrosAnio(anio),
        fetchTrabajadoresNomina(institucionId),
        fetchNovedades(institucionId, periodo),
        fetchRolesPeriodo(institucionId, periodo)
      ]);
      setPeriodoRow(pr);
      setParametros(params);
      setTrabajadores(trabs);
      setNovedades(novs);
      setRoles(rols);
      setAsiento(construirAsientoDesdeRoles(periodo, rols));
    } catch (e) {
      setError(e.message || 'Error al cargar nómina. ¿Migraciones B2 + N1 aplicadas?');
    }
    setLoading(false);
  }, [institucionId, periodo]);

  useEffect(() => { cargar(); }, [cargar]);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(t);
  }, [toast]);

  const novMap = useMemo(() => new Map(novedades.map(n => [n.trabajador_id, n])), [novedades]);

  const totales = useMemo(() => {
    const liq = roles.reduce((s, r) => s + Number(r.liquido_a_pagar || 0), 0);
    const iess = roles.reduce((s, r) => s + Number(r.aporte_iess_personal || 0) + Number(r.aporte_iess_patronal || 0), 0);
    const pend = roles.filter(r => r.estado_pago === 'pendiente').length;
    return { liquido: round2(liq), iess: round2(iess), roles: roles.length, pend };
  }, [roles]);

  async function onGenerar() {
    if (!puedeEditar) return;
    if (periodoRow?.estado === 'cerrado') {
      setError('El periodo está cerrado.');
      return;
    }
    setBusy(true); setError('');
    try {
      await generarRolesPeriodo(institucionId, periodo);
      setToast({ tipo: 'ok', msg: 'Roles generados.' });
      await cargar();
      setTab('roles');
    } catch (e) {
      setError(e.message);
    }
    setBusy(false);
  }

  async function onGuardarNovedad(trabajadorId, form) {
    setBusy(true); setError('');
    try {
      await upsertNovedad(institucionId, trabajadorId, periodo, form);
      setEditNov(null);
      setToast({ tipo: 'ok', msg: 'Novedad guardada.' });
      await cargar();
    } catch (e) {
      setError(e.message);
    }
    setBusy(false);
  }

  async function onMarcarPagado() {
    if (!puedeEditar || !roles.length) return;
    if (!window.confirm('¿Marcar todos los roles pendientes de este periodo como pagados?')) return;
    setBusy(true);
    try {
      await marcarRolesPagados(institucionId, periodo);
      setToast({ tipo: 'ok', msg: 'Roles marcados como pagados.' });
      await cargar();
    } catch (e) {
      setError(e.message);
    }
    setBusy(false);
  }

  function onCsv() {
    try {
      const n = descargarCsvBancario(roles, periodo);
      setToast({ tipo: 'ok', msg: n ? `CSV con ${n} fila(s).` : 'Nadie tiene banco/cuenta; CSV vacío de pagos.' });
    } catch (e) {
      setError(e.message);
    }
  }

  async function onGuardarAsiento() {
    if (!puedeEditar || !asiento) return;
    setBusy(true); setError('');
    try {
      await guardarAsientoSiCuadrado(institucionId, asiento);
      setToast({ tipo: 'ok', msg: 'Asiento guardado (cuadrado).' });
    } catch (e) {
      setError(e.message);
    }
    setBusy(false);
  }

  if (!institucionId) {
    return <p className="muted">Selecciona un plantel para gestionar la nómina.</p>;
  }

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, marginBottom: 14 }}>
        <div>
          <h2 style={{ margin: '0 0 4px' }}>Nómina</h2>
          <p className="muted" style={{ margin: 0, fontSize: 13 }}>
            {institucion?.nombre} · Rol digital, IESS en cálculo, CSV banco y asiento interno
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          <input
            className="fc"
            type="month"
            value={periodo}
            onChange={e => setPeriodo(e.target.value)}
            style={{ width: 160 }}
          />
          {periodoRow && (
            <span className={'badge ' + (periodoRow.estado === 'cerrado' ? 'b-muted' : 'b-ok')}>
              {periodoRow.estado}
            </span>
          )}
        </div>
      </div>

      {toast && <div className={'toast ' + (toast.tipo === 'ok' ? 'ok' : 'err')} style={{ marginBottom: 10 }}>{toast.msg}</div>}
      {error && <div className="lerr" style={{ marginBottom: 10 }}>{error}</div>}

      {parametros && (
        <p className="muted" style={{ fontSize: 12, marginBottom: 12 }}>
          Parámetros {parametros.anio}: SBU ${money(parametros.sbu)} · IESS personal {(Number(parametros.pct_iess_personal) * 100).toFixed(2)}% ·
          patronal {(Number(parametros.pct_iess_patronal) * 100).toFixed(2)}%
        </p>
      )}

      <div className="grid-3" style={{ marginBottom: 14 }}>
        <div className="metric m-green"><div className="m-lbl">Líquido total</div><div className="m-val">{loading ? '…' : money(totales.liquido)}</div></div>
        <div className="metric m-amber"><div className="m-lbl">IESS (per+pat)</div><div className="m-val">{loading ? '…' : money(totales.iess)}</div></div>
        <div className="metric m-red"><div className="m-lbl">Roles / pendientes</div><div className="m-val">{loading ? '…' : `${totales.roles} / ${totales.pend}`}</div></div>
      </div>

      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 14 }}>
        {[['novedades', 'Novedades'], ['roles', 'Roles'], ['asiento', 'Asiento']].map(([id, label]) => (
          <button key={id} type="button" className={'btn btn-sm ' + (tab === id ? 'btn-primary' : 'btn-secondary')} onClick={() => setTab(id)}>
            {label}
          </button>
        ))}
        <div style={{ flex: 1 }} />
        {puedeEditar && (
          <>
            <button type="button" className="btn btn-primary" disabled={busy || loading} onClick={onGenerar}>
              {busy ? '…' : 'Generar / recalcular roles'}
            </button>
            <button type="button" className="btn btn-secondary" disabled={!roles.length} onClick={onCsv}>CSV banco</button>
            <button type="button" className="btn btn-secondary" disabled={!roles.length || busy} onClick={onMarcarPagado}>Marcar pagados</button>
          </>
        )}
      </div>

      {loading ? (
        <p className="muted">Cargando…</p>
      ) : tab === 'novedades' ? (
        <div className="card"><div className="cb" style={{ padding: 0, overflowX: 'auto' }}>
          <table className="data" style={{ width: '100%' }}>
            <thead>
              <tr>
                <th>Trabajador</th>
                <th>Días</th>
                <th>Horas</th>
                <th>Bonos</th>
                <th>Anticipos</th>
                <th>Otros desc.</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {trabajadores.length === 0 && (
                <tr><td colSpan={7} className="muted">No hay trabajadores activos. Carga personal en CRM laboral primero.</td></tr>
              )}
              {trabajadores.map(t => {
                const n = novMap.get(t.id) || {};
                const editing = editNov === t.id;
                return (
                  <tr key={t.id}>
                    <td>
                      <strong>{t.nombre}</strong>
                      <div className="muted" style={{ fontSize: 11 }}>{t.modelo?.codigo || 'FIJO'} · sueldo {money(t.contrato?.sueldo_base)}</div>
                    </td>
                    {editing ? (
                      <NovedadEditor
                        inicial={n}
                        onCancel={() => setEditNov(null)}
                        onSave={form => onGuardarNovedad(t.id, form)}
                        busy={busy}
                      />
                    ) : (
                      <>
                        <td>{n.dias_trabajados ?? 30}</td>
                        <td>{n.horas_dictadas ?? t.contrato?.horas_mensuales ?? 0}</td>
                        <td>{money(n.bonos)}</td>
                        <td>{money(n.anticipos)}</td>
                        <td>{money(n.otros_descuentos)}</td>
                        <td style={{ textAlign: 'right' }}>
                          {puedeEditar && (
                            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setEditNov(t.id)}>Editar</button>
                          )}
                        </td>
                      </>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div></div>
      ) : tab === 'roles' ? (
        <div className="card"><div className="cb" style={{ padding: 0, overflowX: 'auto' }}>
          <table className="data" style={{ width: '100%' }}>
            <thead>
              <tr>
                <th>Trabajador</th>
                <th>Modelo</th>
                <th>Ingresos</th>
                <th>IESS per.</th>
                <th>IESS pat.</th>
                <th>Descuentos</th>
                <th>Líquido</th>
                <th>Estado</th>
              </tr>
            </thead>
            <tbody>
              {roles.length === 0 && (
                <tr><td colSpan={8} className="muted">Sin roles. Pulsa «Generar / recalcular roles».</td></tr>
              )}
              {roles.map(r => {
                const nom = r.trabajadores
                  ? `${r.trabajadores.apellidos || ''} ${r.trabajadores.nombres || ''}`.trim()
                  : r.trabajador_id;
                return (
                  <tr key={r.id}>
                    <td><strong>{nom}</strong><div className="mono" style={{ fontSize: 11 }}>{r.trabajadores?.cedula}</div></td>
                    <td>{r.modelo_codigo || '—'}</td>
                    <td>{money(r.ingresos_gravables)}</td>
                    <td>{money(r.aporte_iess_personal)}</td>
                    <td>{money(r.aporte_iess_patronal)}</td>
                    <td>{money(r.total_descuentos)}</td>
                    <td><strong>{money(r.liquido_a_pagar)}</strong></td>
                    <td>{r.estado_pago === 'pagado' ? <span className="badge b-ok">Pagado</span> : <span className="badge b-warn">Pendiente</span>}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div></div>
      ) : (
        <div className="card">
          <div className="ch" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h3 style={{ margin: 0 }}>Asiento contable interno</h3>
            {asiento && (
              <span className={'badge ' + (asiento.cuadrado ? 'b-ok' : 'b-warn')}>
                {asiento.cuadrado ? 'Cuadrado' : 'No cuadrado'}
              </span>
            )}
          </div>
          <div className="cb">
            {!asiento || !asiento.lineas?.length ? (
              <p className="muted">Genera roles para armar el asiento.</p>
            ) : (
              <>
                <p className="muted" style={{ fontSize: 13 }}>{asiento.glosa} · Debe {money(asiento.total_debe)} · Haber {money(asiento.total_haber)}</p>
                <table className="data" style={{ width: '100%' }}>
                  <thead><tr><th>Cuenta</th><th>Nombre</th><th>Debe</th><th>Haber</th></tr></thead>
                  <tbody>
                    {asiento.lineas.map((l, i) => (
                      <tr key={i}>
                        <td className="mono">{l.cuenta_codigo}</td>
                        <td>{l.cuenta_nombre}</td>
                        <td>{money(l.debe)}</td>
                        <td>{money(l.haber)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {puedeEditar && (
                  <div style={{ marginTop: 12 }}>
                    <button type="button" className="btn btn-primary" disabled={!asiento.cuadrado || busy} onClick={onGuardarAsiento}>
                      Guardar asiento (solo si cuadrado)
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function NovedadEditor({ inicial, onSave, onCancel, busy }) {
  const [form, setForm] = useState({
    dias_trabajados: inicial.dias_trabajados ?? 30,
    horas_dictadas: inicial.horas_dictadas ?? 0,
    horas_suplementarias: inicial.horas_suplementarias ?? 0,
    horas_extraordinarias: inicial.horas_extraordinarias ?? 0,
    bonos: inicial.bonos ?? 0,
    anticipos: inicial.anticipos ?? 0,
    prestamos_iess: inicial.prestamos_iess ?? 0,
    retencion_ir: inicial.retencion_ir ?? 0,
    otros_descuentos: inicial.otros_descuentos ?? 0
  });
  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));
  return (
    <>
      <td colSpan={5}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 6 }}>
          {["dias_trabajados", "horas_dictadas", "bonos", "anticipos", "otros_descuentos"].map(k => (
            <div key={k}>
              <label className="fl" style={{ fontSize: 10 }}>{k}</label>
              <input className="fc" type="number" step="0.01" value={form[k]} onChange={e => set(k, e.target.value)} />
            </div>
          ))}
        </div>
      </td>
      <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
        <button type="button" className="btn btn-ghost btn-sm" onClick={onCancel}>Cancelar</button>
        <button type="button" className="btn btn-primary btn-sm" disabled={busy} onClick={() => onSave(form)}>Guardar</button>
      </td>
    </>
  );
}
