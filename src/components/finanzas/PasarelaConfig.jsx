import React, { useEffect, useState, useCallback } from 'react';
import { crearClienteBackend } from '../../lib/backend.js';
import { API_URL } from '../../lib/data.js';
import { supabase } from '../../lib/supabase.js';
import { Campo } from './ui.jsx';

const llamar = crearClienteBackend({
  apiUrl: API_URL,
  getSession: () => supabase.auth.getSession(),
  refreshSession: () => supabase.auth.refreshSession()
});

/**
 * Configuración de pasarela de pagos del plantel (PayPhone por defecto).
 * Las credenciales viajan al backend; no se muestran en claro tras guardar.
 */
export default function PasarelaConfig({ inst, toast }) {
  const [f, setF] = useState({
    proveedor: 'payphone',
    activo: false,
    modo: 'pruebas',
    store_id: '',
    token: '',
    response_url: '',
    cancel_url: ''
  });
  const [estado, setEstado] = useState(null);
  const [ocupado, setOcupado] = useState(false);

  const cargar = useCallback(async () => {
    try {
      const st = await llamar('GET', `/pasarela/config?inst=${encodeURIComponent(inst)}`);
      setEstado(st);
      setF(x => ({
        ...x,
        proveedor: st.proveedor || 'payphone',
        activo: !!st.activo,
        modo: st.modo || 'pruebas'
      }));
    } catch (e) {
      // Si el backend aún no tiene la ruta o el SQL no está, no bloquear el resto de Config
      setEstado({ error: e.message });
    }
  }, [inst]);

  useEffect(() => { cargar(); }, [cargar]);

  async function guardar() {
    setOcupado(true);
    try {
      const origin = typeof window !== 'undefined' ? window.location.origin : '';
      await llamar('POST', '/pasarela/config', {
        institucion_id: inst,
        proveedor: f.proveedor,
        activo: f.activo,
        modo: f.modo,
        store_id: f.store_id || undefined,
        token: f.token || undefined,
        response_url: f.response_url || `${origin}/financiero?pasarela=retorno`,
        cancel_url: f.cancel_url || `${origin}/financiero?pasarela=cancelado`
      });
      toast.ok('Pasarela guardada. ' + (f.activo ? 'Pagos en línea activos.' : 'Pasarela desactivada.'));
      setF(x => ({ ...x, store_id: '', token: '' }));
      await cargar();
    } catch (e) {
      toast.err(e);
    } finally {
      setOcupado(false);
    }
  }

  return (
    <div className="card">
      <div className="ch">
        <h3>Pasarela de pagos en línea</h3>
        <span className="muted">Permite a las familias pagar pensiones y rubros con tarjeta (PayPhone). El cobro se registra en la cartera al confirmarse.</span>
      </div>
      <div className="cb">
        {estado?.error && (
          <p className="muted" style={{ marginBottom: 12 }}>
            No se pudo leer la config del servidor: {estado.error}. ¿Desplegaste Railway con las rutas /pasarela y aplicaste el SQL?
          </p>
        )}
        {estado && !estado.error && (
          <p style={{ marginBottom: 12, fontSize: 13 }}>
            Estado: {estado.activo ? <span className="badge b-ok">Activa</span> : <span className="badge b-warn">Inactiva</span>}{' '}
            · Proveedor: <strong>{estado.proveedor}</strong> · Modo: {estado.modo}{' '}
            · Credenciales: {estado.configurado ? 'configuradas' : 'pendientes'}
          </p>
        )}
        <div className="grid-3">
          <Campo label="Proveedor">
            <select className="fc" value={f.proveedor} onChange={e => setF({ ...f, proveedor: e.target.value })}>
              <option value="ninguno">Ninguno</option>
              <option value="payphone">PayPhone (Ecuador)</option>
              <option value="placetopay" disabled>PlaceToPay (próximo)</option>
              <option value="kushki" disabled>Kushki (próximo)</option>
            </select>
          </Campo>
          <Campo label="Modo">
            <select className="fc" value={f.modo} onChange={e => setF({ ...f, modo: e.target.value })}>
              <option value="pruebas">Pruebas</option>
              <option value="produccion">Producción</option>
            </select>
          </Campo>
          <Campo label="Activa">
            <label style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 8 }}>
              <input type="checkbox" checked={f.activo} onChange={e => setF({ ...f, activo: e.target.checked })} />
              Habilitar cobros en línea
            </label>
          </Campo>
        </div>
        <div className="grid-2">
          <Campo label="Store ID (PayPhone)" ayuda="Solo se envía si lo escribes; déjalo vacío para no cambiar el guardado.">
            <input className="fc" value={f.store_id} onChange={e => setF({ ...f, store_id: e.target.value })} placeholder={estado?.store_id || 'Store ID'} autoComplete="off" />
          </Campo>
          <Campo label="Bearer Token (PayPhone)" ayuda="Token de la aplicación WEB en PayPhone Developers.">
            <input className="fc" type="password" value={f.token} onChange={e => setF({ ...f, token: e.target.value })} placeholder={estado?.tiene_token ? '•••• (ya configurado)' : 'Token'} autoComplete="new-password" />
          </Campo>
        </div>
        <div className="grid-2">
          <Campo label="URL de retorno (opcional)">
            <input className="fc" value={f.response_url} onChange={e => setF({ ...f, response_url: e.target.value })} placeholder="https://tu-dominio/financiero?pasarela=retorno" />
          </Campo>
          <Campo label="URL de cancelación (opcional)">
            <input className="fc" value={f.cancel_url} onChange={e => setF({ ...f, cancel_url: e.target.value })} placeholder="https://tu-dominio/financiero?pasarela=cancelado" />
          </Campo>
        </div>
        <ol className="muted" style={{ fontSize: 12.5, margin: '0 0 12px 18px', lineHeight: 1.5 }}>
          <li>Crea cuenta en <strong>PayPhone Business</strong> y una aplicación WEB en Developers.</li>
          <li>Copia Store ID y Token aquí. Empieza en modo <strong>Pruebas</strong>.</li>
          <li>Aplica el SQL <code>2026-12-14_pasarela_pagos.sql</code> en Supabase.</li>
          <li>Redeploy del backend en Railway para montar <code>/pasarela</code>.</li>
          <li>En Cobrar → «Pagar en línea» genera el link y, al volver, confirma el cobro en cartera.</li>
        </ol>
        <button type="button" className="btn btn-primary" disabled={ocupado} onClick={guardar}>
          {ocupado ? 'Guardando…' : 'Guardar pasarela'}
        </button>
      </div>
    </div>
  );
}
