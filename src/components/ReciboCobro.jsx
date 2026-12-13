import React, { useEffect } from 'react';
import { dinero, RECIBO_AVISO, r2 } from '../lib/finanzasCalc.js';
import { usarMargenesA4 } from '../lib/impresion.js';
import { fechaCorta } from './finanzas/ui.jsx';

const METODOS = { efectivo: 'Efectivo', transferencia: 'Transferencia', deposito: 'Depósito', tarjeta: 'Tarjeta', cheque: 'Cheque' };

/**
 * Recibo de cobro IMPRIMIBLE del colegio. Lleva la identidad (RUC, razón social) del propio colegio, no la de SIGEE.
 * No es una factura: mientras el colegio no active su facturación electrónica ante el SRI, el documento es interno.
 * props: recibo = { comprobante, fecha, metodo, referencia, banco, estudiante, lineas:[{concepto, monto, ivaPct}], cobradoPor }
 */
export default function ReciboCobro({ recibo, colegio, emisor, onClose }) {
  useEffect(() => usarMargenesA4(), []);
  const total = r2(recibo.lineas.reduce((s, l) => s + l.monto, 0));
  const razon = emisor?.razon_social || colegio?.nombre || '';
  return (
    <div className="modal-bg" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal wide print-area" style={{ maxWidth: 720, width: '100%', background: '#fff', padding: 28, borderRadius: 12, maxHeight: '92vh', overflow: 'auto' }}>
        <div className="print-hide" style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginBottom: 14 }}>
          <button className="btn btn-secondary" onClick={onClose}>Cerrar</button>
          <button className="btn btn-primary" onClick={() => window.print()}>🖨️ Imprimir / Guardar PDF</button>
        </div>
        <div style={{ borderBottom: '2px solid #1a1a1a', paddingBottom: 10, marginBottom: 14, display: 'flex', justifyContent: 'space-between', gap: 12 }}>
          <div>
            <div style={{ fontWeight: 800, fontSize: 16 }}>{razon}</div>
            {emisor?.nombre_comercial && emisor.nombre_comercial !== razon && <div style={{ fontSize: 12 }}>{emisor.nombre_comercial}</div>}
            <div style={{ fontSize: 12, color: '#475569' }}>
              {emisor?.ruc ? `RUC ${emisor.ruc}` : ''}{emisor?.ruc && colegio?.amie ? ' · ' : ''}{colegio?.amie ? `AMIE ${colegio.amie}` : ''}
            </div>
            <div style={{ fontSize: 12, color: '#475569' }}>{emisor?.direccion_matriz || colegio?.direccion || ''}{colegio?.telefono ? ` · Tel. ${colegio.telefono}` : ''}</div>
          </div>
          <div style={{ textAlign: 'right' }}>
            <div style={{ fontWeight: 800, fontSize: 15 }}>RECIBO DE COBRO</div>
            <div style={{ fontSize: 13 }}>N.º {recibo.comprobante}</div>
            <div style={{ fontSize: 12, color: '#475569' }}>Fecha: {fechaCorta(recibo.fecha)}</div>
          </div>
        </div>
        <div style={{ fontSize: 13, marginBottom: 12, lineHeight: 1.6 }}>
          <div><strong>Estudiante:</strong> {recibo.estudiante?.nombre}{recibo.estudiante?.cedula ? ` · C.I. ${recibo.estudiante.cedula}` : ''}</div>
          <div><strong>Forma de pago:</strong> {METODOS[recibo.metodo] || recibo.metodo}{recibo.banco ? ` · ${recibo.banco}` : ''}{recibo.referencia ? ` · Ref. ${recibo.referencia}` : ''}</div>
        </div>
        <table className="data" style={{ marginBottom: 12 }}>
          <thead><tr><th>Concepto</th><th style={{ textAlign: 'right' }}>Valor</th></tr></thead>
          <tbody>
            {recibo.lineas.map((l, i) => <tr key={i}><td>{l.concepto}{l.ivaPct > 0 ? <span className="muted"> (incluye IVA {l.ivaPct}%)</span> : ''}</td><td style={{ textAlign: 'right' }}>{dinero(l.monto)}</td></tr>)}
            <tr><td style={{ textAlign: 'right', fontWeight: 800 }}>TOTAL COBRADO</td><td style={{ textAlign: 'right', fontWeight: 800 }}>{dinero(total)}</td></tr>
          </tbody>
        </table>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 36, fontSize: 12 }}>
          <div style={{ borderTop: '1px solid #1a1a1a', width: 220, paddingTop: 4 }}>Recibí conforme (Colecturía){recibo.cobradoPor ? <div className="muted">{recibo.cobradoPor}</div> : null}</div>
          <div style={{ borderTop: '1px solid #1a1a1a', width: 220, paddingTop: 4, textAlign: 'center' }}>Firma del representante</div>
        </div>
        <div style={{ marginTop: 18, fontSize: 11, color: '#64748b' }}>{RECIBO_AVISO}</div>
      </div>
    </div>
  );
}
