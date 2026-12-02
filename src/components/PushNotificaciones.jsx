import React, { useCallback, useEffect, useState } from 'react';
import { useSession } from '../lib/SessionContext.jsx';
import {
  pushSoportado,
  permisoActual,
  requiereInstalarEnIOS,
  activarPushWeb,
  endpointActual,
  listarMisSuscripciones,
  revocarSuscripcion,
  guardarPreferenciasPush,
  enviarPruebaPush
} from '../lib/push.js';

// Solo los avisos que el servidor envía hoy. Se irán agregando a medida que existan.
const PREFS = [
  { key: 'faltas_atrasos', label: 'Faltas y atrasos de mis estudiantes', desc: 'Un aviso cuando se registra una falta o un atraso' }
];

function iconoPlataforma(p) {
  if (p === 'android') return 'ti ti-brand-android';
  if (p === 'ios') return 'ti ti-brand-apple';
  return 'ti ti-world';
}

function tiempoRelativo(iso) {
  if (!iso) return '—';
  const diff = Date.now() - new Date(iso).getTime();
  const min = Math.floor(diff / 60000);
  if (min < 1) return 'ahora';
  if (min < 60) return `hace ${min} min`;
  const h = Math.floor(min / 60);
  if (h < 24) return `hace ${h} h`;
  const d = Math.floor(h / 24);
  return `hace ${d} día${d === 1 ? '' : 's'}`;
}

export default function PushNotificaciones() {
  const { profile } = useSession();
  const aplica = profile?.rol === 'padre' || profile?.rolDb === 'super_admin';   // por ahora los avisos push son para representantes
  const [miEndpoint, setMiEndpoint] = useState(null);
  const [probando, setProbando] = useState(false);
  const [cargando, setCargando] = useState(true);
  const [lista, setLista] = useState([]);
  const [error, setError] = useState('');
  const [toast, setToast] = useState(null);
  const [activando, setActivando] = useState(false);
  const [revocando, setRevocando] = useState(null);
  const [prefsLocal, setPrefsLocal] = useState({});
  const [guardandoPrefs, setGuardandoPrefs] = useState(false);

  const soportado = pushSoportado();
  const permiso = permisoActual();

  const cargar = useCallback(async () => {
    setError('');
    try {
      const [data, ep] = await Promise.all([listarMisSuscripciones(), endpointActual()]);
      setLista(data);
      setMiEndpoint(ep);
      // Preferencias del dispositivo más reciente como base
      if (data[0]?.preferencias) setPrefsLocal(data[0].preferencias);
    } catch (e) {
      setError(e.message || 'No se pudieron cargar las suscripciones.');
    }
    setCargando(false);
  }, []);

  useEffect(() => { cargar(); }, [cargar]);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(t);
  }, [toast]);

  const activar = async () => {
    setActivando(true);
    setError('');
    const r = await activarPushWeb();
    setActivando(false);
    if (r.ok) {
      setToast({ ok: true, msg: r.mensaje });
      cargar();
    } else {
      setError(r.mensaje);
    }
  };

  const probar = async () => {
    setProbando(true);
    setError('');
    try {
      await enviarPruebaPush();
      setToast({ ok: true, msg: 'Prueba enviada: debería llegarte en unos segundos.' });
    } catch (e) {
      setError(e.message);
    }
    setProbando(false);
  };

  const revocar = async (id, endpoint) => {
    setRevocando(id);
    try {
      await revocarSuscripcion(id, endpoint);
      setToast({ ok: true, msg: 'Dispositivo desactivado.' });
      setLista(prev => prev.filter(x => x.id !== id));
      if (endpoint && endpoint === miEndpoint) setMiEndpoint(null);
    } catch (e) {
      setError(e.message);
    }
    setRevocando(null);
  };

  const togglePref = (key) => {
    setPrefsLocal(p => ({ ...p, [key]: p[key] === false }));   // por defecto todo está activado
  };

  const guardarPrefs = async () => {
    if (!lista.length) return;
    setGuardandoPrefs(true);
    try {
      // Aplicar a todas las suscripciones activas del usuario
      await Promise.all(lista.map(s => guardarPreferenciasPush(s.id, prefsLocal)));
      setToast({ ok: true, msg: 'Preferencias guardadas.' });
    } catch (e) {
      setError(e.message);
    }
    setGuardandoPrefs(false);
  };

  const esteDispositivo = miEndpoint ? lista.find(s => s.endpoint === miEndpoint) : null;   // la fila de ESTE navegador, no cualquiera

  if (!aplica) {
    return (
      <div className="push-panel">
        <div className="push-estado neutro">
          <span className="ti ti-bell push-estado-icon" />
          <div>
            <strong>Notificaciones en el celular</strong>
            <p>Por ahora este servicio avisa a los representantes de las faltas y atrasos de sus estudiantes. Más avisos llegarán pronto.</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="push-panel">
      <div className="push-header">
        <div>
          <h3 className="push-title">Notificaciones push</h3>
          <p className="push-sub">
            Recibe avisos importantes aunque no tengas SIGEE abierto.
          </p>
        </div>
      </div>

      {toast && (
        <div className={`push-toast ${toast.ok ? 'ok' : 'err'}`}>
          <span className={toast.ok ? 'ti ti-check' : 'ti ti-alert-circle'} />
          {toast.msg}
        </div>
      )}
      {error && (
        <div className="push-alert err">
          <span className="ti ti-alert-circle" /> {error}
        </div>
      )}

      {/* Estado / Activación */}
      <div className="push-card">
        {requiereInstalarEnIOS() ? (
          <div className="push-estado warn">
            <span className="ti ti-device-mobile push-estado-icon" />
            <div>
              <strong>Instala SIGEE para recibir notificaciones</strong>
              <p>En iPhone o iPad: toca Compartir y luego «Añadir a pantalla de inicio». Después abre SIGEE desde ese ícono y activa las notificaciones aquí.</p>
            </div>
          </div>
        ) : !soportado ? (
          <div className="push-estado neutro">
            <span className="ti ti-device-desktop-off push-estado-icon" />
            <div>
              <strong>No disponible en este navegador</strong>
              <p>Usa Chrome, Edge o Firefox actualizado para recibir notificaciones push.</p>
            </div>
          </div>
        ) : permiso === 'denied' ? (
          <div className="push-estado warn">
            <span className="ti ti-bell-off push-estado-icon" />
            <div>
              <strong>Notificaciones bloqueadas</strong>
              <p>
                Las has desactivado en el navegador. Ábrelas en la configuración del sitio
                (icono de candado o información en la barra de dirección) y recarga la página.
              </p>
            </div>
          </div>
        ) : esteDispositivo ? (
          <div className="push-estado ok">
            <span className="ti ti-bell-ringing push-estado-icon" />
            <div style={{ flex: 1 }}>
              <strong>Activas en este dispositivo</strong>
              <p>{esteDispositivo.dispositivo || 'Navegador'} · Última actividad {tiempoRelativo(esteDispositivo.ultimo_uso)}</p>
            </div>
            <button className="btn btn-primary btn-sm" disabled={probando} onClick={probar}>
              {probando ? 'Enviando…' : 'Enviar prueba'}
            </button>
            <button
              className="btn btn-secondary btn-sm"
              disabled={revocando === esteDispositivo.id}
              onClick={() => revocar(esteDispositivo.id, esteDispositivo.endpoint)}
            >
              {revocando === esteDispositivo.id ? 'Desactivando…' : 'Desactivar aquí'}
            </button>
          </div>
        ) : (
          <div className="push-estado neutro">
            <span className="ti ti-bell push-estado-icon" />
            <div style={{ flex: 1 }}>
              <strong>Aún no activadas en este dispositivo</strong>
              <p>Te avisaremos cuando se registre una falta o un atraso de tus estudiantes.</p>
            </div>
            <button className="btn btn-primary" disabled={activando} onClick={activar}>
              {activando ? 'Activando…' : 'Activar notificaciones'}
            </button>
          </div>
        )}
      </div>

      {/* Dispositivos */}
      <div className="push-section">
        <h4 className="push-section-title">Dispositivos registrados</h4>
        {cargando ? (
          <p className="push-muted">Cargando…</p>
        ) : lista.length === 0 ? (
          <div className="push-empty">
            <span className="ti ti-devices-off" />
            <p>Ningún dispositivo activo. Activa las notificaciones arriba o instala la app.</p>
          </div>
        ) : (
          <ul className="push-devices">
            {lista.map(s => (
              <li key={s.id} className="push-device">
                <span className={`push-device-icon ${iconoPlataforma(s.plataforma)}`} />
                <div className="push-device-info">
                  <div className="push-device-name">
                    {s.dispositivo || s.plataforma}
                    {s.plataforma === 'web' && s.id === esteDispositivo?.id && (
                      <span className="push-badge">Este equipo</span>
                    )}
                    {s.plataforma === 'android' && <span className="push-badge app">App Android</span>}
                    {s.plataforma === 'ios' && <span className="push-badge app">App iOS</span>}
                  </div>
                  <div className="push-device-meta">
                    Activado · {tiempoRelativo(s.ultimo_uso)}
                  </div>
                </div>
                <button
                  className="btn btn-ghost btn-sm"
                  disabled={revocando === s.id}
                  onClick={() => revocar(s.id, s.endpoint)}
                  title="Revocar este dispositivo"
                >
                  {revocando === s.id ? '…' : 'Revocar'}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Preferencias */}
      <div className="push-section">
        <h4 className="push-section-title">Qué quiero recibir</h4>
        <div className="push-prefs">
          {PREFS.map(p => (
            <label key={p.key} className="push-pref">
              <input
                type="checkbox"
                checked={prefsLocal[p.key] !== false}
                onChange={() => togglePref(p.key)}
              />
              <div>
                <div className="push-pref-label">{p.label}</div>
                <div className="push-pref-desc">{p.desc}</div>
              </div>
            </label>
          ))}
        </div>
        <div className="push-prefs-actions">
          <button
            className="btn btn-primary btn-sm"
            disabled={guardandoPrefs || !lista.length}
            onClick={guardarPrefs}
          >
            {guardandoPrefs ? 'Guardando…' : 'Guardar preferencias'}
          </button>
          {!lista.length && (
            <span className="push-muted">Activa al menos un dispositivo para guardar preferencias.</span>
          )}
        </div>
      </div>

      <p className="push-foot">
        Las notificaciones push complementan la bandeja interna de SIGEE. Si compartes este equipo con otras personas,
        se desactivan solas al cerrar sesión.
      </p>
    </div>
  );
}
