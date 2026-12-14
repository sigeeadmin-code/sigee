import React, { useEffect, useState, useCallback } from 'react';
import { fetchEmisor, guardarEmisor, fetchCuentasCobro, guardarCuentaCobro, inicializarPlanCuentas, fetchPlanCuentas } from '../../lib/finanzas.js';
import { rucValido } from '../../lib/finanzasCalc.js';
import { Campo } from './ui.jsx';
import PasarelaConfig from './PasarelaConfig.jsx';

const EMISOR_VACIO = { ruc: '', razon_social: '', nombre_comercial: '', direccion_matriz: '', telefono: '', email: '', obligado_contabilidad: false, regimen: 'general', contribuyente_especial: '', agente_retencion: '', ambiente: 1, proveedor_facturacion: '', proveedor_ruc: '' };
const CUENTA_VACIA = { banco: '', tipo_cuenta: 'ahorros', numero: '', titular: '', identificacion_titular: '', instrucciones: '', activa: true };

export default function ConfigTab({ inst, profile, toast, onPlan }) {
  const [e, setE] = useState(EMISOR_VACIO);
  const [cuentas, setCuentas] = useState([]);
  const [c, setC] = useState(CUENTA_VACIA);
  const [plan, setPlan] = useState(null);

  const cargar = useCallback(async () => {
    try {
      const [em, cu, pl] = await Promise.all([fetchEmisor(inst), fetchCuentasCobro(inst), fetchPlanCuentas(inst)]);
      setE(em ? { ...EMISOR_VACIO, ...Object.fromEntries(Object.entries(em).map(([k, v]) => [k, v ?? EMISOR_VACIO[k] ?? ''])) } : EMISOR_VACIO);
      setCuentas(cu); setPlan(pl.length > 0);
    } catch (er) { toast.err(er); }
  }, [inst]);   // eslint-disable-line
  useEffect(() => { cargar(); }, [cargar]);

  async function guardarE() {
    if (e.ruc && !rucValido(e.ruc)) return toast.err('El RUC debe tener 13 dígitos, provincia válida y terminar en un establecimiento (001, 002…).');
    try {
      const { institucion_id, updated_at, updated_by, ...campos } = e;   // eslint-disable-line
      await guardarEmisor(inst, { ...campos, ambiente: Number(campos.ambiente) || 1 }, profile.id);
      toast.ok('Datos tributarios del colegio guardados.');
    } catch (er) { toast.err(er); }
  }
  async function guardarC() {
    if (c.banco.trim().length < 3 || c.numero.trim().length < 4 || c.titular.trim().length < 3) return toast.err('Completa banco, número de cuenta y titular.');
    try { await guardarCuentaCobro(inst, c); toast.ok('Cuenta de cobro guardada.'); setC(CUENTA_VACIA); await cargar(); } catch (er) { toast.err(er); }
  }
  async function iniciarPlan() {
    try { const n = await inicializarPlanCuentas(inst); toast.ok(`Plan de cuentas listo (${n} cuentas creadas).`); setPlan(true); onPlan?.(); } catch (er) { toast.err(er); }
  }
  const campo = (k, extra = {}) => ({ className: 'fc', value: e[k] ?? '', onChange: ev => setE({ ...e, [k]: ev.target.value }), ...extra });

  return (
    <div>
      <div className="card">
        <div className="ch"><h3>Plan de cuentas contable</h3></div>
        <div className="cb">
          {plan ? <p className="muted">Plan de cuentas inicializado para este plantel.</p> : (
            <>
              <p className="muted">Crea el plan de cuentas base (caja, bancos, ingresos por matrícula/pensión, IVA, etc.) antes de cobrar.</p>
              <button type="button" className="btn btn-primary" onClick={iniciarPlan}>Inicializar plan de cuentas</button>
            </>
          )}
        </div>
      </div>

      <div className="card">
        <div className="ch"><h3>Datos tributarios del emisor (colegio)</h3><span className="muted">Para recibos y, si aplica, facturación electrónica.</span></div>
        <div className="cb">
          <div className="grid-3">
            <Campo label="RUC"><input {...campo('ruc', { maxLength: 13 })} /></Campo>
            <Campo label="Razón social"><input {...campo('razon_social')} /></Campo>
            <Campo label="Nombre comercial"><input {...campo('nombre_comercial')} /></Campo>
            <Campo label="Dirección matriz"><input {...campo('direccion_matriz')} /></Campo>
            <Campo label="Teléfono"><input {...campo('telefono')} /></Campo>
            <Campo label="Email"><input {...campo('email', { type: 'email' })} /></Campo>
            <Campo label="Régimen">
              <select className="fc" value={e.regimen} onChange={ev => setE({ ...e, regimen: ev.target.value })}>
                <option value="general">General</option>
                <option value="rimpe">RIMPE</option>
              </select>
            </Campo>
            <Campo label="Ambiente SRI">
              <select className="fc" value={e.ambiente} onChange={ev => setE({ ...e, ambiente: Number(ev.target.value) })}>
                <option value={1}>Pruebas</option>
                <option value={2}>Producción</option>
              </select>
            </Campo>
            <Campo label="Obligado a llevar contabilidad">
              <label style={{ display: 'flex', gap: 8, alignItems: 'center', marginTop: 8 }}>
                <input type="checkbox" checked={!!e.obligado_contabilidad} onChange={ev => setE({ ...e, obligado_contabilidad: ev.target.checked })} /> Sí
              </label>
            </Campo>
            <Campo label="Contribuyente especial (N.º de resolución)"><input {...campo('contribuyente_especial')} /></Campo>
            <Campo label="Agente de retención (N.º de resolución)"><input {...campo('agente_retencion')} /></Campo>
            <Campo label="Proveedor de facturación electrónica" ayuda="Si el colegio ya factura con un sistema autorizado, anótalo."><input {...campo('proveedor_facturacion')} /></Campo>
            <Campo label="RUC del proveedor"><input {...campo('proveedor_ruc', { maxLength: 13 })} /></Campo>
          </div>
          <button type="button" className="btn btn-primary" onClick={guardarE}>Guardar datos tributarios</button>
        </div>
      </div>

      <div className="card">
        <div className="ch"><h3>Cuentas bancarias de cobro del colegio</h3><span className="muted">Los representantes las ven en «Mis pagos» para hacer transferencias o depósitos.</span></div>
        {cuentas.length > 0 && (
          <table className="data"><thead><tr><th>Banco</th><th>Tipo</th><th>Número</th><th>Titular</th><th>Estado</th><th></th></tr></thead>
            <tbody>{cuentas.map(x => (
              <tr key={x.id} style={x.activa ? null : { opacity: .55 }}><td>{x.banco}</td><td>{x.tipo_cuenta}</td><td>{x.numero}</td><td>{x.titular}{x.identificacion_titular ? <div className="muted">{x.identificacion_titular}</div> : null}</td>
                <td>{x.activa ? <span className="badge b-ok">Visible para padres</span> : <span className="badge b-warn">Oculta</span>}</td>
                <td><button type="button" className="btn btn-ghost btn-sm" onClick={async () => { try { await guardarCuentaCobro(inst, { ...x, activa: !x.activa }); await cargar(); } catch (er) { toast.err(er); } }}>{x.activa ? 'Ocultar' : 'Mostrar'}</button></td></tr>))}</tbody></table>
        )}
        <div className="cb">
          <div className="grid-3">
            <Campo label="Banco"><input className="fc" value={c.banco} onChange={ev => setC({ ...c, banco: ev.target.value })} placeholder="Ej.: Banco Pichincha" /></Campo>
            <Campo label="Tipo de cuenta"><select className="fc" value={c.tipo_cuenta} onChange={ev => setC({ ...c, tipo_cuenta: ev.target.value })}><option value="ahorros">Ahorros</option><option value="corriente">Corriente</option></select></Campo>
            <Campo label="Número de cuenta"><input className="fc" value={c.numero} onChange={ev => setC({ ...c, numero: ev.target.value })} /></Campo>
            <Campo label="Titular"><input className="fc" value={c.titular} onChange={ev => setC({ ...c, titular: ev.target.value })} /></Campo>
            <Campo label="RUC / cédula del titular"><input className="fc" value={c.identificacion_titular} onChange={ev => setC({ ...c, identificacion_titular: ev.target.value })} /></Campo>
            <Campo label="Instrucciones (opcional)"><input className="fc" value={c.instrucciones} onChange={ev => setC({ ...c, instrucciones: ev.target.value })} placeholder="Ej.: Indicar el nombre del estudiante en el detalle" /></Campo>
          </div>
          <button type="button" className="btn btn-primary" onClick={guardarC}>Agregar cuenta</button>
        </div>
      </div>

      <PasarelaConfig inst={inst} toast={toast} />
    </div>
  );
}
