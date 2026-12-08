import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSession } from '../lib/SessionContext.jsx';
import {
  fetchColaPendientesCrm,
  fetchTimelineEstudiante,
  crearSeguimientoCrm,
  cerrarSeguimientoCrm
} from '../lib/crmFamilia.js';

const TONO = {
  ok: { bg: '#ecfdf5', color: '#065f46' },
  warn: { bg: '#fffbeb', color: '#92400e' },
  info: { bg: '#eff6ff', color: '#1e40af' },
  err: { bg: '#fef2f2', color: '#991b1b' }
};

function fmtFecha(f) {
  if (!f) return '—';
  const s = String(f);
  if (s.length >= 10) return s.slice(0, 10).split('-').reverse().join('/');
  return s;
}

export default function CrmFamilia() {
  const { profile, institucion } = useSession();
  const navigate = useNavigate();
  const institucionId = institucion?.id;
  const [dias, setDias] = useState(15);
  const [cola, setCola] = useState({ inasistencias: [], seguimientos: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [sel, setSel] = useState(null); // { estudiante_id, nombre }
  const [timeline, setTimeline] = useState([]);
  const [cargandoTl, setCargandoTl] = useState(false);
  const [toast, setToast] = useState(null);
  const [modalSeg, setModalSeg] = useState(false);
  const [segForm, setSegForm] = useState({ titulo: '', notas: '', prioridad: 'media', vencimiento: '' });

  const cargarCola = useCallback(async () => {
    if (!institucionId) return;
    setLoading(true); setError('');
    try {
      const data = await fetchColaPendientesCrm(institucionId, { dias });
      setCola(data);
    } catch (e) {
      setError(e.message || 'No se pudo cargar la cola');
    }
    setLoading(false);
  }, [institucionId, dias]);

  useEffect(() => { cargarCola(); }, [cargarCola]);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(t);
  }, [toast]);

  async function abrirEstudiante(est) {
    setSel(est);
    setCargandoTl(true);
    try {
      setTimeline(await fetchTimelineEstudiante(est.estudiante_id));
    } catch (e) {
      setToast({ tipo: 'err', msg: e.message });
      setTimeline([]);
    }
    setCargandoTl(false);
  }

  async function guardarSeguimiento() {
    if (!sel?.estudiante_id || !segForm.titulo.trim()) return;
    try {
      await crearSeguimientoCrm({
        institucionId,
        estudianteId: sel.estudiante_id,
        titulo: segForm.titulo,
        notas: segForm.notas,
        prioridad: segForm.prioridad,
        vencimiento: segForm.vencimiento || null,
        userId: profile?.id
      });
      setModalSeg(false);
      setSegForm({ titulo: '', notas: '', prioridad: 'media', vencimiento: '' });
      setToast({ tipo: 'ok', msg: 'Seguimiento creado.' });
      abrirEstudiante(sel);
      cargarCola();
    } catch (e) {
      setToast({ tipo: 'err', msg: e.message || 'No se pudo crear (¿migración CRM aplicada?)' });
    }
  }

  async function cerrarSeg(id) {
    try {
      await cerrarSeguimientoCrm(id);
      setToast({ tipo: 'ok', msg: 'Seguimiento cerrado.' });
      cargarCola();
      if (sel) abrirEstudiante(sel);
    } catch (e) {
      setToast({ tipo: 'err', msg: e.message });
    }
  }

  const pendientesInas = cola.inasistencias || [];
  const pendientesSeg = cola.seguimientos || [];

  return (
    <div className="crm-page">
      <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, marginBottom: 14 }}>
        <div>
          <h2 style={{ margin: '0 0 4px' }}>CRM Familia</h2>
          <p className="muted" style={{ margin: 0, fontSize: 13 }}>
            {institucion?.nombre || ''} · Cola de pendientes y timeline por estudiante
          </p>
        </div>
        <select className="fc" style={{ width: 160 }} value={dias} onChange={e => setDias(Number(e.target.value))}>
          <option value={7}>Últimos 7 días</option>
          <option value={15}>Últimos 15 días</option>
          <option value={30}>Últimos 30 días</option>
        </select>
      </div>

      {toast && (
        <div className={'toast ' + (toast.tipo === 'ok' ? 'ok' : 'err')} style={{ marginBottom: 10 }}>{toast.msg}</div>
      )}
      {error && <div className="lerr" style={{ marginBottom: 10 }}>{error}</div>}

      <div className="grid-3" style={{ marginBottom: 14 }}>
        <div className="metric m-amber">
          <div className="m-lbl">Inasistencias sin aviso</div>
          <div className="m-val">{loading ? '…' : pendientesInas.length}</div>
        </div>
        <div className="metric m-red">
          <div className="m-lbl">Seguimientos abiertos</div>
          <div className="m-val">{loading ? '…' : pendientesSeg.length}</div>
        </div>
        <div className="metric m-green">
          <div className="m-lbl">Total pendientes</div>
          <div className="m-val">{loading ? '…' : pendientesInas.length + pendientesSeg.length}</div>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(280px, 1fr) minmax(320px, 1.2fr)', gap: 14 }}>
        {/* Cola */}
        <div className="card">
          <div className="ch"><h3>Cola de pendientes</h3></div>
          <div className="cb" style={{ padding: 0 }}>
            {loading && <p className="muted" style={{ padding: 12 }}>Cargando…</p>}
            {!loading && pendientesInas.length === 0 && pendientesSeg.length === 0 && (
              <div className="empty" style={{ padding: 24 }}>
                <span className="ti ti-checks" />
                <p>Sin pendientes en el rango. Buen trabajo.</p>
              </div>
            )}

            {pendientesSeg.length > 0 && (
              <div style={{ padding: '8px 12px', fontSize: 11, fontWeight: 700, color: 'var(--slate)', textTransform: 'uppercase' }}>
                Seguimientos
              </div>
            )}
            {pendientesSeg.map(s => (
              <button
                key={s.id}
                type="button"
                onClick={() => abrirEstudiante({ estudiante_id: s.estudiante_id, nombre: s.nombre })}
                style={{
                  display: 'block', width: '100%', textAlign: 'left', border: 0, borderBottom: '1px solid var(--line)',
                  background: sel?.estudiante_id === s.estudiante_id ? 'var(--page)' : '#fff', padding: '10px 12px', cursor: 'pointer'
                }}
              >
                <div style={{ fontWeight: 600, fontSize: 13.5 }}>{s.nombre}</div>
                <div className="muted" style={{ fontSize: 12 }}>{s.titulo}{s.vencimiento ? ` · vence ${fmtFecha(s.vencimiento)}` : ''}</div>
                <div style={{ marginTop: 4, display: 'flex', gap: 6 }}>
                  <span className="badge b-warn">{s.prioridad}</span>
                  <button type="button" className="btn btn-ghost btn-sm" onClick={e => { e.stopPropagation(); cerrarSeg(s.id); }}>Cerrar</button>
                </div>
              </button>
            ))}

            {pendientesInas.length > 0 && (
              <div style={{ padding: '8px 12px', fontSize: 11, fontWeight: 700, color: 'var(--slate)', textTransform: 'uppercase' }}>
                Inasistencias sin avisar
              </div>
            )}
            {pendientesInas.map(i => (
              <button
                key={i.id}
                type="button"
                onClick={() => abrirEstudiante({ estudiante_id: i.estudiante_id, nombre: i.nombre })}
                style={{
                  display: 'block', width: '100%', textAlign: 'left', border: 0, borderBottom: '1px solid var(--line)',
                  background: sel?.estudiante_id === i.estudiante_id ? 'var(--page)' : '#fff', padding: '10px 12px', cursor: 'pointer'
                }}
              >
                <div style={{ fontWeight: 600, fontSize: 13.5 }}>{i.nombre}</div>
                <div className="muted" style={{ fontSize: 12 }}>
                  {fmtFecha(i.fecha)} · {i.estado_asist === 'atraso' ? 'Atraso' : 'Falta'}
                </div>
                <div style={{ marginTop: 6, display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={e => { e.stopPropagation(); navigate('/inasistencias'); }}
                  >
                    Ir a Inasistencias
                  </button>
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Timeline */}
        <div className="card">
          <div className="ch" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <h3 style={{ margin: 0 }}>{sel ? `Timeline · ${sel.nombre}` : 'Timeline del estudiante'}</h3>
            {sel && (
              <div style={{ display: 'flex', gap: 6 }}>
                <button className="btn btn-secondary btn-sm" onClick={() => setModalSeg(true)}>+ Seguimiento</button>
                <button className="btn btn-ghost btn-sm" onClick={() => navigate(`/expediente/${sel.estudiante_id}`)}>Expediente</button>
              </div>
            )}
          </div>
          <div className="cb">
            {!sel && <p className="muted">Selecciona un pendiente a la izquierda para ver el historial de contacto y novedades.</p>}
            {sel && cargandoTl && <p className="muted">Cargando timeline…</p>}
            {sel && !cargandoTl && timeline.length === 0 && (
              <p className="muted">Sin eventos registrados aún para este estudiante.</p>
            )}
            {sel && !cargandoTl && timeline.map(ev => {
              const t = TONO[ev.tono] || TONO.info;
              return (
                <div key={ev.id} style={{
                  display: 'flex', gap: 10, padding: '10px 0', borderBottom: '1px solid var(--line)'
                }}>
                  <span className={`ti ${ev.icono}`} style={{ fontSize: 18, color: t.color, marginTop: 2 }} />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontWeight: 600, fontSize: 13.5 }}>{ev.titulo}</div>
                    <div className="muted" style={{ fontSize: 12 }}>{ev.detalle}</div>
                    <div style={{ fontSize: 11, color: 'var(--slate)', marginTop: 2 }}>{fmtFecha(ev.fecha)} · {ev.fuente}</div>
                  </div>
                  <span style={{
                    fontSize: 10, fontWeight: 700, textTransform: 'uppercase', padding: '2px 7px', borderRadius: 12,
                    background: t.bg, color: t.color, alignSelf: 'flex-start'
                  }}>{ev.fuente}</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {modalSeg && (
        <div className="modal-bg" onClick={() => setModalSeg(false)}>
          <div className="modal" onClick={e => e.stopPropagation()} style={{ maxWidth: 420 }}>
            <div className="modal-h">
              <h3>Nuevo seguimiento</h3>
              <button className="btn btn-ghost btn-sm" onClick={() => setModalSeg(false)}><span className="ti ti-x" /></button>
            </div>
            <div className="modal-b">
              <p className="muted" style={{ fontSize: 12, marginTop: 0 }}>{sel?.nombre}</p>
              <label className="fl">Título</label>
              <input className="fc" value={segForm.titulo} onChange={e => setSegForm(f => ({ ...f, titulo: e.target.value }))} placeholder="Ej. Citación por reiteradas faltas" />
              <label className="fl" style={{ marginTop: 8 }}>Notas</label>
              <textarea className="fc" rows={3} value={segForm.notas} onChange={e => setSegForm(f => ({ ...f, notas: e.target.value }))} />
              <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
                <div style={{ flex: 1 }}>
                  <label className="fl">Prioridad</label>
                  <select className="fc" value={segForm.prioridad} onChange={e => setSegForm(f => ({ ...f, prioridad: e.target.value }))}>
                    <option value="alta">Alta</option>
                    <option value="media">Media</option>
                    <option value="baja">Baja</option>
                  </select>
                </div>
                <div style={{ flex: 1 }}>
                  <label className="fl">Vencimiento</label>
                  <input className="fc" type="date" value={segForm.vencimiento} onChange={e => setSegForm(f => ({ ...f, vencimiento: e.target.value }))} />
                </div>
              </div>
            </div>
            <div className="modal-f">
              <button className="btn btn-secondary" onClick={() => setModalSeg(false)}>Cancelar</button>
              <button className="btn btn-primary" disabled={!segForm.titulo.trim()} onClick={guardarSeguimiento}>Guardar</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
