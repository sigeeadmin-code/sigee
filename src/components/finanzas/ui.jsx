import React, { useEffect, useState, useCallback } from 'react';
import { estadoCuota } from '../../lib/finanzasCalc.js';

export function useToast() {
  const [toast, setToast] = useState(null);
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(null), 4500); return () => clearTimeout(t); }, [toast]);
  const ok = useCallback(msg => setToast({ tipo: 'ok', msg }), []);
  const err = useCallback(e => setToast({ tipo: 'err', msg: typeof e === 'string' ? e : (e?.message || 'Ocurrió un error.') }), []);
  const nodo = toast ? <div className={'toast ' + toast.tipo}>{toast.msg}</div> : null;
  return { ok, err, nodo };
}

export const Metric = ({ color = 'teal', label, value, sub }) => (
  <div className={'metric m-' + color}><div className="m-lbl">{label}</div><div className="m-val" style={{ fontSize: 24 }}>{value}</div>{sub && <div className="muted" style={{ marginTop: 4 }}>{sub}</div>}</div>
);

const BADGE = { pagada: ['b-ok', 'Pagada'], vencida: ['b-err', 'Vencida'], parcial: ['b-warn', 'Parcial'], pendiente: ['b-info', 'Pendiente'], condonada: ['b-ok', 'Condonada'], convenio: ['b-warn', 'En convenio'] };
export const BadgeCuota = ({ cuota }) => { const [c, t] = BADGE[estadoCuota(cuota)] || ['b-info', cuota.estado]; return <span className={'badge ' + c}>{t}</span>; };
const BADGE_REP = { pendiente: ['b-warn', 'En revisión'], aprobado: ['b-ok', 'Aprobado'], rechazado: ['b-err', 'Rechazado'] };
export const BadgeReporte = ({ estado }) => { const [c, t] = BADGE_REP[estado] || ['b-info', estado]; return <span className={'badge ' + c}>{t}</span>; };

export const hoyISO = () => new Date().toISOString().slice(0, 10);
export const fechaCorta = f => (f ? `${f.slice(8, 10)}/${f.slice(5, 7)}/${f.slice(0, 4)}` : '—');
export const nombreEst = e => `${e?.apellidos || ''} ${e?.nombres || ''}`.trim();

export function Modal({ titulo, onClose, children, ancho = 520 }) {
  return (
    <div className="modal-bg print-hide" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal" style={{ maxWidth: ancho, width: '100%', background: '#fff', borderRadius: 12, padding: 22, maxHeight: '90vh', overflow: 'auto' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
          <h3 style={{ margin: 0, fontSize: 16 }}>{titulo}</h3>
          <button className="btn btn-ghost btn-sm" onClick={onClose} aria-label="Cerrar">✕</button>
        </div>
        {children}
      </div>
    </div>
  );
}

export const Campo = ({ label, children, ayuda }) => (
  <div style={{ marginBottom: 12 }}><label className="fl">{label}</label>{children}{ayuda && <div className="muted" style={{ marginTop: 4, fontSize: 11.5 }}>{ayuda}</div>}</div>
);
