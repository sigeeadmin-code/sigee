import React, { useEffect, useState } from 'react';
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
      <label><input type="checkbox" required checked={f.acepta} onChange={(e) => setF({ ...f, acepta: e.target.checked })} /> Acepto la política de datos y tengo autorización para registrar a mis estudiantes. Gratis por 1 mes.</label>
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
      {profile.gratisHasta && <p>Gratis hasta el {new Date(profile.gratisHasta).toLocaleDateString('es-EC')}</p>}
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

export function RegistrosDocentes() {
  const [filas, setFilas] = useState([]);
  const [q, setQ] = useState('');
  const [msg, setMsg] = useState('');
  const leer = () => rpc('doc_panel').then(setFilas).catch((e) => setMsg(e.message));
  useEffect(() => { leer(); }, []);
  const ver = filas.filter((r) => Object.values(r).join(' ').toLowerCase().includes(q.toLowerCase()));
  const f = (d) => (d ? new Date(d).toLocaleDateString('es-EC') : '—');
  return (
    <div className="card" style={{ padding: 16 }}>
      <h3>Docentes registrados con Google: {filas.length}</h3>
      <Campo placeholder="Buscar por nombre, cédula, correo o AMIE" value={q} onChange={(e) => setQ(e.target.value)} />
      {msg && <p role="alert">{msg}</p>}
      <div style={{ overflowX: 'auto' }}><table className="table"><thead><tr>{['Docente', 'Cédula', 'Correo', 'AMIE', 'Registro', 'Último ingreso', 'Gratis hasta', ''].map((t) => <th key={t}>{t}</th>)}</tr></thead>
        <tbody>{ver.map((r) => <tr key={r.institucion_id}><td>{r.apellidos} {r.nombres}</td><td>{r.cedula}</td><td>{r.email}</td><td>{r.amie}</td><td>{f(r.registro)}</td><td>{f(r.ultimo_ingreso)}</td><td>{f(r.gratis_hasta)}</td>
          <td><button className="btn" onClick={() => rpc('doc_suspender', { p_inst: r.institucion_id, p_valor: !r.suspendido }).then(leer).catch((e) => setMsg(e.message))}>{r.suspendido ? 'Reactivar' : 'Suspender'}</button></td></tr>)}</tbody></table></div>
    </div>
  );
}
