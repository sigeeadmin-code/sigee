import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '../lib/supabase.js';
import { useSession } from '../lib/SessionContext.jsx';

const rpc = async (fn, args) => { const { data, error } = await supabase.rpc(fn, args); if (error) throw error; return data; };
const GRADOS = ['8vo EGB', '9no EGB', '10mo EGB', '1ro Bachillerato', '2do Bachillerato', '3ro Bachillerato'];
const Campo = (p) => <input className="fc" style={{ marginBottom: 8, width: '100%' }} {...p} />;

export function RegistroDocente({ usuario }) {
  const [f, setF] = useState({ nombres: usuario.user_metadata?.given_name || '', apellidos: usuario.user_metadata?.family_name || '', cedula: '', amie: '', acepta: false });
  const [msg, setMsg] = useState('');
  const c = (k) => ({ value: f[k], onChange: (e) => setF({ ...f, [k]: e.target.value }) });
  const enviar = async (e) => {
    e.preventDefault();
    try { await rpc('doc_registrar', { p_nombres: f.nombres, p_apellidos: f.apellidos, p_cedula: f.cedula, p_acepta: f.acepta, p_amie: f.amie }); window.location.assign('/'); }
    catch (er) { setMsg(er.message); }
  };
  return (
    <form className="card" style={{ maxWidth: 420, margin: '32px auto', padding: 20 }} onSubmit={enviar}>
      <h3>Registro docente</h3><p>{usuario.email}</p>
      <Campo placeholder="Nombres" required {...c('nombres')} />
      <Campo placeholder="Apellidos" required {...c('apellidos')} />
      <Campo placeholder="Cédula" required inputMode="numeric" pattern="\d{10}" maxLength={10} {...c('cedula')} />
      <Campo placeholder="Código AMIE de tu colegio (opcional)" {...c('amie')} />
      <label><input type="checkbox" required checked={f.acepta} onChange={(e) => setF({ ...f, acepta: e.target.checked })} /> Acepto la política de datos y tengo autorización para registrar a mis estudiantes. Primer mes gratis, luego US$ 5 al mes.</label>
      {msg && <p role="alert">{msg}</p>}
      <button className="btn btn-primary" style={{ marginTop: 12 }}>Empezar</button>{' '}
      <button type="button" className="btn" onClick={() => supabase.auth.signOut({ scope: 'local' })}>Salir</button>
    </form>
  );
}

export function MisCursos() {
  const { data, refrescarDatos, profile } = useSession();
  const [f, setF] = useState({ grado: GRADOS[0], paralelo: 'A', materia: '', carga: '', lista: '' });
  const [msg, setMsg] = useState('');
  const c = (k) => ({ value: f[k], onChange: (e) => setF({ ...f, [k]: e.target.value }) });
  const hacer = async (fn) => { try { setMsg(await fn()); await refrescarDatos(); } catch (er) { setMsg(er.message); } };
  const [cargas, setCargas] = useState([]);
  const leer = () => supabase.from('docente_materia').select('id, materias(nombre), paralelos(nombre, grados(nombre))').then(({ data: d }) => setCargas(d || []));
  useEffect(() => { leer(); }, [data]);
  const crear = () => hacer(async () => { await rpc('doc_crear_curso', { p_grado: f.grado, p_nivel: f.grado.includes('Bach') ? 'BGU' : 'EGB', p_paralelo: f.paralelo, p_materia: f.materia }); return 'Curso creado.'; });
  const cargar = () => hacer(async () => {
    const lista = f.lista.split('\n').filter((l) => l.trim()).map((l) => { const [cedula, apellidos, nombres] = l.split(/[;,\t]/).map((x) => x.trim()); return { cedula, apellidos, nombres }; });
    return `${await rpc('doc_agregar_estudiantes', { p_carga: f.carga, p_lista: lista })} estudiantes guardados.`;
  });
  return (
    <div className="card" style={{ padding: 16 }}>
      <h3>Mis cursos</h3>
      {profile.gratisHasta && <p>Suscripción vigente hasta el {new Date(profile.gratisHasta).toLocaleDateString('es-EC')}</p>}
      <select className="fc" {...c('grado')}>{GRADOS.map((g) => <option key={g}>{g}</option>)}</select>
      <Campo placeholder="Paralelo" {...c('paralelo')} />
      <Campo placeholder="Materia" {...c('materia')} />
      <button className="btn btn-primary" onClick={crear} disabled={!f.materia.trim()}>Crear curso</button>
      <h3 style={{ marginTop: 20 }}>Estudiantes</h3>
      <select className="fc" {...c('carga')}><option value="">Elige el curso</option>{cargas.map((x) => <option key={x.id} value={x.id}>{x.paralelos?.grados?.nombre} {x.paralelos?.nombre} · {x.materias?.nombre}</option>)}</select>
      <textarea className="fc" rows={6} style={{ width: '100%', margin: '8px 0' }} placeholder="Uno por línea: cédula; apellidos; nombres (puedes pegar desde Excel)" {...c('lista')} />
      <button className="btn btn-primary" onClick={cargar} disabled={!f.carga || !f.lista.trim()}>Guardar estudiantes</button>
      {msg && <p role="status">{msg}</p>}
    </div>
  );
}

const horas = (m) => (m < 60 ? `${m} min` : `${(m / 60).toFixed(1)} h`);
const fecha = (d, o) => (d ? new Date(d).toLocaleString('es-EC', o || { dateStyle: 'short' }) : '—');
const useDocentes = () => {
  const [filas, setFilas] = useState(null);
  const [error, setError] = useState('');
  const leer = () => rpc('doc_resumen').then((r) => setFilas(r || [])).catch((e) => setError(e.message));
  useEffect(() => { leer(); }, []);
  return { filas, error, leer };
};
const Indicadores = ({ filas }) => (
  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 10, marginBottom: 12 }}>
    {[['Docentes solo módulo', filas.length],
      ['Activos últimos 7 días', filas.filter((r) => r.ultimo && Date.now() - new Date(r.ultimo) < 7 * 864e5).length],
      ['Cursos en uso', filas.reduce((s, r) => s + r.cursos.length, 0)],
      ['Estudiantes', filas.reduce((s, r) => s + r.estudiantes, 0)],
      ['Tiempo en plataforma', horas(filas.reduce((s, r) => s + Number(r.minutos), 0))],
    ].map(([t, v]) => <div key={t} className="card" style={{ padding: 14 }}><small>{t}</small><div style={{ fontSize: 24, fontWeight: 700 }}>{v}</div></div>)}
  </div>
);

export function ResumenModoDocente() {
  const { filas } = useDocentes();
  if (!filas) return null;
  return (
    <section style={{ marginBottom: 16 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap' }}><h3>Modo Docente (solo asistencia y calificaciones)</h3><Link className="btn" to="/registros-docentes">Ver docentes</Link></div>
      <Indicadores filas={filas} />
    </section>
  );
}

export function RegistrosDocentes() {
  const { filas, error, leer } = useDocentes();
  const [q, setQ] = useState('');
  const [abierto, setAbierto] = useState('');
  const vacio = { email: '', nombres: '', apellidos: '', cedula: '', clave: '' };
  const [n, setN] = useState(vacio);
  const [msg, setMsg] = useState('');
  if (!filas) return <div className="card" style={{ padding: 16 }}>{error || 'Cargando…'}</div>;
  const ver = filas.filter((r) => `${r.nombres} ${r.apellidos} ${r.cedula} ${r.email} ${r.amie || ''}`.toLowerCase().includes(q.toLowerCase()));
  const crear = async (e) => {
    e.preventDefault();
    try { await rpc('doc_crear_manual', { p_email: n.email, p_nombres: n.nombres, p_apellidos: n.apellidos, p_cedula: n.cedula, p_clave: n.clave }); setN(vacio); setMsg('Docente creado.'); leer(); }
    catch (er) { setMsg(er.message); }
  };
  return (
    <div>
      <Indicadores filas={filas} />
      <details className="card" style={{ padding: 16, marginBottom: 12 }}><summary style={{ fontWeight: 700 }}>Crear docente manualmente</summary>
        <form onSubmit={crear} style={{ maxWidth: 420, marginTop: 10 }}>
          {[['nombres', 'Nombres'], ['apellidos', 'Apellidos'], ['cedula', 'Cédula'], ['email', 'Correo'], ['clave', 'Clave temporal (mínimo 8)']].map(([k, t]) => <Campo key={k} required placeholder={t} aria-label={t} value={n[k]} onChange={(e) => setN({ ...n, [k]: e.target.value })} />)}
          <button className="btn btn-primary">Crear</button>
        </form>
        {msg && <p role="status">{msg}</p>}
      </details>
      <div className="card" style={{ padding: 16 }}>
        <Campo placeholder="Buscar por nombre, cédula, correo o AMIE" value={q} onChange={(e) => setQ(e.target.value)} />
        {ver.map((r) => (
          <div key={r.id} style={{ borderBottom: '1px solid rgba(128,128,128,.25)', padding: '10px 0' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
              <span><b>{r.apellidos} {r.nombres}</b>{r.suspendido && ' · Suspendido'}<br /><small>{r.cedula} · {r.email} · {r.origen === 'manual' ? 'Creado por admin' : 'Google'} · {r.cursos.length} cursos · {r.estudiantes} estudiantes · {horas(Number(r.minutos))}</small></span>
              <span><button className="btn" onClick={() => setAbierto(abierto === r.id ? '' : r.id)}>Historial</button>{' '}<button className="btn" onClick={() => rpc('doc_suspender', { p_inst: r.id, p_valor: !r.suspendido }).then(leer).catch((e) => setMsg(e.message))}>{r.suspendido ? 'Reactivar' : 'Suspender'}</button></span>
            </div>
            {abierto === r.id && (
              <div style={{ marginTop: 8 }}>
                <p>Registro: {fecha(r.registro)} · Último ingreso: {fecha(r.ultimo)} · Vigente hasta: {fecha(r.gratis_hasta)} · {r.sesiones} sesiones{r.amie && ` · AMIE ${r.amie}`}</p>
                <b>Cursos y paralelos</b><ul>{r.cursos.map((c) => <li key={c}>{c}</li>)}</ul>
                <b>Últimas sesiones</b>
                {r.historial.length ? <ul>{r.historial.map((h) => <li key={h.inicio}>{fecha(h.inicio, { dateStyle: 'short', timeStyle: 'short' })} · {horas(h.min)}</li>)}</ul> : <p>Sin sesiones registradas.</p>}
              </div>
            )}
          </div>
        ))}
        {!ver.length && <p>Sin resultados.</p>}
      </div>
    </div>
  );
}

export function PortalDocente() {
  const [abierto, setAbierto] = useState(() => new URLSearchParams(window.location.search).has('docente'));
  const [google, setGoogle] = useState(null);
  const [msg, setMsg] = useState('');
  useEffect(() => {
    if (!abierto) return;
    fetch(`${supabase.supabaseUrl}/auth/v1/settings`, { headers: { apikey: supabase.supabaseKey } })
      .then((r) => r.json()).then((s) => setGoogle(!!s.external?.google)).catch(() => setGoogle(false));
  }, [abierto]);
  const entrar = async () => {
    const { error } = await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: window.location.origin } });
    if (error) setMsg(error.message);
  };
  if (!abierto) return <button type="button" className="lg-btn lg-btn-sec" style={{ marginTop: 16 }} onClick={() => setAbierto(true)}>Registro solo docente</button>;
  return (
    <div role="dialog" aria-modal="true" aria-label="Portal docente" style={{ position: 'fixed', inset: 0, zIndex: 100, overflowY: 'auto', background: '#f4f7fc', color: '#10294a', padding: 20 }}>
      <div style={{ maxWidth: 440, margin: '0 auto' }}>
        <small style={{ fontWeight: 700, letterSpacing: 1 }}>SIGEE · PLAN DOCENTE</small>
        <h2 style={{ margin: '8px 0' }}>Solo Asistencia y Calificaciones</h2>
        <p>Para docentes que trabajan de forma independiente, con sus propios cursos y estudiantes.</p>
        {[['Asistencia', 'Registro diario, justificaciones y alerta de quienes más faltan.'], ['Calificaciones', 'Notas por trimestre, boletas y detección temprana de notas bajas.']].map(([t, d]) => (
          <div key={t} style={{ background: '#fff', border: '1px solid #cdd8ea', borderRadius: 12, padding: 14, marginBottom: 10 }}><b>{t}</b><div>{d}</div></div>
        ))}
        <p style={{ fontWeight: 700 }}>Primer mes gratis. Luego US$ 5 al mes por docente.</p>
        <button type="button" disabled={!google} onClick={entrar} style={{ width: '100%', padding: 14, border: 0, borderRadius: 10, background: google ? '#1f5fbf' : '#9aa9c0', color: '#fff', fontWeight: 700, fontSize: 16 }}>Suscribirme con Google</button>
        {google === false && <p role="status">El registro con Google estará disponible pronto.</p>}
        {msg && <p role="alert">{msg}</p>}
        <button type="button" onClick={() => setAbierto(false)} style={{ width: '100%', padding: 14, marginTop: 8, background: 'none', border: 0, color: '#1f5fbf' }}>Ya tengo cuenta · Iniciar sesión</button>
      </div>
    </div>
  );
}
