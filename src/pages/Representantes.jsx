import React, { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase.js';
import { useSession } from '../lib/SessionContext.jsx';

const rpc = async (fn, args) => { const { data, error } = await supabase.rpc(fn, args); if (error) throw error; return data; };
const hoy = () => new Date().toLocaleDateString('en-CA');
const celular = (t) => { const n = (t || '').replace(/\D/g, ''); return n.startsWith('0') ? `593${n.slice(1)}` : n; };
const CAMPOS = [['cedula', 'Cédula'], ['nombres', 'Nombres'], ['apellidos', 'Apellidos'], ['telefono', 'Celular (WhatsApp)'], ['email', 'Correo']];

export default function Representantes() {
  const { profile } = useSession();
  const [fecha, setFecha] = useState(hoy);
  const [filas, setFilas] = useState([]);
  const [soloFaltas, setSoloFaltas] = useState(false);
  const [q, setQ] = useState('');
  const [edit, setEdit] = useState(null);
  const [msg, setMsg] = useState('');
  const leer = () => rpc('doc_contactos', { p_fecha: fecha }).then(setFilas).catch((e) => setMsg(e.message));
  useEffect(() => { leer(); }, [fecha]);
  const ver = filas.filter((f) => (!soloFaltas || f.faltas.length) && f.alumno.toLowerCase().includes(q.toLowerCase()));
  const texto = (f) => `Estimado/a ${f.rep.nombres} ${f.rep.apellidos}: le informo que ${f.alumno} registra falta el ${fecha.split('-').reverse().join('/')} en ${f.faltas.join(', ')}. Por favor, comuníquese para justificarla. Atentamente, ${profile.nombres} ${profile.apellidos}, docente.`;
  const guardar = async (e) => {
    e.preventDefault();
    try {
      await rpc('doc_guardar_representante', { p_estudiante: edit.id, p_cedula: edit.cedula, p_nombres: edit.nombres, p_apellidos: edit.apellidos, p_rol: edit.rol, p_telefono: edit.telefono, p_email: edit.email });
      setEdit(null); setMsg('Representante guardado.'); leer();
    } catch (er) { setMsg(er.message); }
  };
  return (
    <div className="card" style={{ padding: 16 }}>
      <h3>Representantes y avisos de faltas</h3>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 10 }}>
        <input type="date" className="fc" aria-label="Fecha de las faltas" value={fecha} max={hoy()} onChange={(e) => setFecha(e.target.value)} />
        <input className="fc" placeholder="Buscar estudiante" aria-label="Buscar estudiante" value={q} onChange={(e) => setQ(e.target.value)} />
        <label><input type="checkbox" checked={soloFaltas} onChange={(e) => setSoloFaltas(e.target.checked)} /> Solo quienes faltaron ({filas.filter((f) => f.faltas.length).length})</label>
      </div>
      {msg && <p role="status">{msg}</p>}
      {ver.map((f) => (
        <div key={f.id} style={{ borderBottom: '1px solid rgba(128,128,128,.25)', padding: '10px 0' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
            <span><b>{f.alumno}</b>{f.faltas.length > 0 && <span style={{ color: '#dc2626' }}> · Faltó: {f.faltas.join(', ')}</span>}<br />
              <small>{f.rep ? `${f.rep.nombres} ${f.rep.apellidos} · ${f.rep.telefono || 'sin celular'} · ${f.rep.email || 'sin correo'}` : 'Sin representante'}</small></span>
            <span style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {f.rep?.telefono && f.faltas.length > 0 && <a className="btn btn-primary" target="_blank" rel="noreferrer" href={`https://wa.me/${celular(f.rep.telefono)}?text=${encodeURIComponent(texto(f))}`}>WhatsApp</a>}
              {f.rep?.email && f.faltas.length > 0 && <a className="btn" href={`mailto:${f.rep.email}?subject=${encodeURIComponent(`Aviso de inasistencia: ${f.alumno}`)}&body=${encodeURIComponent(texto(f))}`}>Correo</a>}
              <button className="btn" onClick={() => setEdit({ id: f.id, alumno: f.alumno, rol: f.rep?.rol_representante || 'madre', ...Object.fromEntries(CAMPOS.map(([k]) => [k, f.rep?.[k] || ''])) })}>{f.rep ? 'Editar' : 'Agregar representante'}</button>
            </span>
          </div>
          {edit?.id === f.id && (
            <form onSubmit={guardar} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 8, marginTop: 8 }}>
              <select className="fc" aria-label="Parentesco" value={edit.rol} onChange={(e) => setEdit({ ...edit, rol: e.target.value })}><option value="madre">Madre</option><option value="padre">Padre</option><option value="tutor">Tutor legal</option></select>
              {CAMPOS.map(([k, t]) => <input key={k} className="fc" placeholder={t} aria-label={t} type={k === 'email' ? 'email' : 'text'} required={['cedula', 'nombres', 'apellidos'].includes(k)} value={edit[k]} onChange={(e) => setEdit({ ...edit, [k]: e.target.value })} />)}
              <button className="btn btn-primary">Guardar</button>
              <button type="button" className="btn" onClick={() => setEdit(null)}>Cancelar</button>
            </form>
          )}
        </div>
      ))}
      {!ver.length && <p>No hay estudiantes para mostrar.</p>}
    </div>
  );
}
