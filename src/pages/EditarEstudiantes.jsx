import React, { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase.js';
import { useSession } from '../lib/SessionContext.jsx';

export default function EditarEstudiantes() {
  const { refrescarDatos } = useSession();
  const [filas, setFilas] = useState([]);
  const [curso, setCurso] = useState('');
  const [q, setQ] = useState('');
  const [edit, setEdit] = useState(null);
  const [msg, setMsg] = useState('');
  const leer = () => supabase.from('matriculas').select('estado, estudiantes(id, cedula, apellidos, nombres), paralelos(nombre, grados(nombre))').then(({ data, error }) => {
    if (error) { setMsg(error.message); return; }
    setFilas(data.map((m) => ({ ...m.estudiantes, activo: m.estado === 'activa', grado: m.paralelos.grados.nombre, paralelo: m.paralelos.nombre, curso: `${m.paralelos.grados.nombre} ${m.paralelos.nombre}` })).sort((a, b) => a.apellidos.localeCompare(b.apellidos)));
  });
  useEffect(() => { leer(); }, []);
  const guardar = async (x) => {
    const { error } = await supabase.rpc('doc_editar_estudiante', { p_id: x.id, p_cedula: x.cedula, p_apellidos: x.apellidos, p_nombres: x.nombres, p_activo: x.activo });
    if (error) { setMsg(error.message); return; }
    setEdit(null); setMsg('Cambios guardados.'); await leer(); await refrescarDatos();
  };
  const cursos = [...new Set(filas.map((f) => f.curso))].sort();
  const ver = filas.filter((f) => (!curso || f.curso === curso) && `${f.apellidos} ${f.nombres} ${f.cedula}`.toLowerCase().includes(q.toLowerCase()));
  const descargar = async () => {
    const XLSX = await import('xlsx');
    const datos = [...ver].sort((a, b) => a.curso.localeCompare(b.curso) || a.apellidos.localeCompare(b.apellidos));
    const hoja = XLSX.utils.json_to_sheet(datos.map((f, i) => ({ 'N.º': i + 1, Curso: f.grado, Paralelo: f.paralelo, Cédula: f.cedula, Apellidos: f.apellidos, Nombres: f.nombres, Estado: f.activo ? 'Activo' : 'Retirado' })));
    hoja['!cols'] = [6, 20, 10, 13, 28, 28, 10].map((wch) => ({ wch }));
    const libro = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(libro, hoja, 'Estudiantes');
    XLSX.writeFile(libro, `listado_estudiantes${curso ? `_${curso.replace(/\s+/g, '_')}` : ''}.xlsx`);
  };
  return (
    <div className="card" style={{ padding: 16, marginTop: 16 }}>
      <h3>Editar estudiantes</h3>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 8 }}>
        <select className="fc" aria-label="Curso" value={curso} onChange={(e) => setCurso(e.target.value)}><option value="">Todos los cursos</option>{cursos.map((c) => <option key={c}>{c}</option>)}</select>
        <input className="fc" placeholder="Buscar por nombre o cédula" aria-label="Buscar estudiante" value={q} onChange={(e) => setQ(e.target.value)} />
        <button className="btn" onClick={leer}>Actualizar lista</button>
        <button className="btn btn-primary" onClick={descargar} disabled={!ver.length}>Descargar listado (Excel)</button>
      </div>
      {msg && <p role="status">{msg}</p>}
      {ver.map((f) => (
        <div key={f.id} style={{ borderBottom: '1px solid rgba(128,128,128,.25)', padding: '8px 0' }}>
          {edit?.id === f.id ? (
            <form onSubmit={(e) => { e.preventDefault(); guardar(edit); }} style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {[['cedula', 'Cédula'], ['apellidos', 'Apellidos'], ['nombres', 'Nombres']].map(([k, t]) => <input key={k} className="fc" required aria-label={t} placeholder={t} value={edit[k]} onChange={(e) => setEdit({ ...edit, [k]: e.target.value })} />)}
              <button className="btn btn-primary">Guardar</button>
              <button type="button" className="btn" onClick={() => setEdit(null)}>Cancelar</button>
            </form>
          ) : (
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
              <span><b>{f.apellidos} {f.nombres}</b>{!f.activo && ' · Retirado'}<br /><small>{f.cedula} · {f.curso}</small></span>
              <span>
                <button className="btn" onClick={() => { setMsg(''); setEdit(f); }}>Editar</button>{' '}
                <button className="btn" onClick={() => { if (!f.activo || window.confirm(`¿Retirar a ${f.apellidos} ${f.nombres}? Su asistencia y notas se conservan.`)) guardar({ ...f, activo: !f.activo }); }}>{f.activo ? 'Retirar' : 'Reactivar'}</button>
              </span>
            </div>
          )}
        </div>
      ))}
      {!ver.length && <p>No hay estudiantes para mostrar.</p>}
    </div>
  );
}
