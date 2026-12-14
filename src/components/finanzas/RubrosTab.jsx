import React, { useEffect, useMemo, useState, useCallback } from 'react';
import { fetchRubros, guardarRubro, asignarRubro, fetchEstudiantesConCurso } from '../../lib/finanzas.js';
import { fetchGradosConParalelos } from '../../lib/data.js';
import { dinero, desgloseIva, CATEGORIAS_RUBRO } from '../../lib/finanzasCalc.js';
import { Campo, Modal, hoyISO } from './ui.jsx';
import { coincideBusqueda } from '../../lib/fichaAsistencia.js';

const VACIO = { id: null, nombre: '', categoria: 'util', valor_defecto: '', iva_pct: 0, activo: true };

export default function RubrosTab({ inst, anio, toast, onCambio }) {
  const [rubros, setRubros] = useState([]);
  const [f, setF] = useState(VACIO);
  const [asignar, setAsignar] = useState(null);

  const cargar = useCallback(async () => { try { setRubros(await fetchRubros(inst)); } catch (e) { toast.err(e); } }, [inst]);   // eslint-disable-line
  useEffect(() => { cargar(); }, [cargar]);

  async function guardar() {
    if (f.nombre.trim().length < 3) return toast.err('Escribe el nombre del rubro.');
    if (!(Number(f.valor_defecto) >= 0)) return toast.err('El precio no es válido.');
    try {
      const fila = { nombre: f.nombre.trim(), categoria: f.categoria, valor_defecto: Number(f.valor_defecto) || 0, iva_pct: Number(f.iva_pct) || 0, cuenta_codigo: CATEGORIAS_RUBRO[f.categoria][1], activo: f.activo };
      await guardarRubro(inst, f.id ? { ...fila, id: f.id } : fila);
      toast.ok('Rubro guardado.'); setF(VACIO); await cargar();
    } catch (e) { toast.err(/duplicate|unique/i.test(e.message) ? 'Ya existe un rubro con ese nombre.' : e); }
  }
  const des = desgloseIva(Number(f.valor_defecto) || 0, Number(f.iva_pct) || 0);

  return (
    <div>
      <div className="card">
        <div className="ch"><h3>Catálogo de rubros del colegio</h3><span className="muted">Útiles, uniformes, transporte, alimentación y actividades se cobran aparte de la pensión.</span></div>
        {rubros.length === 0 ? <div className="cb muted">Aún no hay rubros. Crea el primero abajo.</div> : (
          <table className="data"><thead><tr><th>Rubro</th><th>Categoría</th><th style={{ textAlign: 'right' }}>Precio final</th><th>IVA</th><th>Estado</th><th></th></tr></thead>
            <tbody>{rubros.map(r => (
              <tr key={r.id} style={r.activo ? null : { opacity: .55 }}>
                <td>{r.nombre}</td><td>{CATEGORIAS_RUBRO[r.categoria]?.[0]}</td><td style={{ textAlign: 'right' }}>{dinero(r.valor_defecto)}</td><td>{r.iva_pct > 0 ? `${r.iva_pct}%` : '—'}</td>
                <td>{r.activo ? <span className="badge b-ok">Activo</span> : <span className="badge">Inactivo</span>}</td>
                <td style={{ whiteSpace: 'nowrap' }}>
                  <button className="btn btn-ghost btn-sm" onClick={() => setF({ id: r.id, nombre: r.nombre, categoria: r.categoria, valor_defecto: r.valor_defecto, iva_pct: r.iva_pct, activo: r.activo })}>Editar</button>
                  {r.activo && <button className="btn btn-primary btn-sm" onClick={() => setAsignar(r)}>Asignar</button>}
                </td>
              </tr>
            ))}</tbody>
          </table>
        )}
      </div>

      <div className="card">
        <div className="ch"><h3>{f.id ? 'Editar rubro' : 'Nuevo rubro'}</h3></div>
        <div className="cb">
          <div className="grid-3">
            <Campo label="Nombre"><input className="fc" value={f.nombre} onChange={e => setF({ ...f, nombre: e.target.value })} placeholder="Ej. Uniforme diario" /></Campo>
            <Campo label="Categoría"><select className="fc" value={f.categoria} onChange={e => setF({ ...f, categoria: e.target.value })}>{Object.entries(CATEGORIAS_RUBRO).map(([k, [n]]) => <option key={k} value={k}>{n}</option>)}</select></Campo>
            <Campo label="Precio final al padre (USD)"><input className="fc" type="number" min="0" step="0.01" value={f.valor_defecto} onChange={e => setF({ ...f, valor_defecto: e.target.value })} /></Campo>
          </div>
          <div className="grid-3">
            <Campo label="IVA %" ayuda="0 si está exento"><input className="fc" type="number" min="0" max="100" step="0.01" value={f.iva_pct} onChange={e => setF({ ...f, iva_pct: e.target.value })} /></Campo>
            <Campo label="Base imponible"><div className="fc" style={{ background: 'var(--muted)' }}>{dinero(des.base)}</div></Campo>
            <Campo label="IVA calculado"><div className="fc" style={{ background: 'var(--muted)' }}>{dinero(des.iva)}</div></Campo>
          </div>
          <label style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 12 }}><input type="checkbox" checked={f.activo} onChange={e => setF({ ...f, activo: e.target.checked })} /> Activo (se puede asignar a estudiantes)</label>
          <div style={{ display: 'flex', gap: 8 }}>
            <button className="btn btn-primary" onClick={guardar}>{f.id ? 'Actualizar' : 'Crear rubro'}</button>
            {f.id && <button className="btn btn-secondary" onClick={() => setF(VACIO)}>Cancelar</button>}
          </div>
        </div>
      </div>

      {asignar && <AsignarModal rubro={asignar} inst={inst} anio={anio} toast={toast} onClose={() => setAsignar(null)} onOk={() => { setAsignar(null); onCambio?.(); }} />}
    </div>
  );
}

function AsignarModal({ rubro, inst, anio, toast, onClose, onOk }) {
  const [ests, setEsts] = useState([]);
  const [grados, setGrados] = useState([]);
  const [g, setG] = useState({ grado: '', paralelo: '' });
  const [q, setQ] = useState('');
  const [elegidos, setElegidos] = useState(() => new Set());
  const [d, setD] = useState({ valor: rubro.valor_defecto, venc: hoyISO(), anio: anio || '', concepto: '' });
  const [ocupado, setOcupado] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        setEsts(await fetchEstudiantesConCurso(inst));
        setGrados(await fetchGradosConParalelos(inst).catch(() => []));
      } catch (e) { toast.err(e); }
    })();
  }, [inst]); // eslint-disable-line

  const paralelos = useMemo(() => grados.find(x => x.id === g.grado)?.paralelos || [], [grados, g.grado]);
  const lista = useMemo(() => ests.filter(e => {
    if (g.grado && e.grado_id !== g.grado) return false;
    if (g.paralelo && e.paralelo_id !== g.paralelo) return false;
    if (q.trim() && !coincideBusqueda(`${e.apellidos} ${e.nombres} ${e.cedula}`, q)) return false;
    return true;
  }), [ests, g, q]);

  function alternar(id) {
    setElegidos(prev => { const n = new Set(prev); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  }
  function todos() { setElegidos(new Set(lista.map(e => e.id))); }

  async function ok() {
    if (!elegidos.size) return toast.err('Elige al menos un estudiante.');
    if (!(Number(d.valor) > 0)) return toast.err('El valor debe ser mayor a cero.');
    if (!d.venc) return toast.err('Indica la fecha de vencimiento.');
    setOcupado(true);
    try {
      await asignarRubro(rubro.id, d.anio || null, [...elegidos], d.venc, Number(d.valor), d.concepto || null);
      toast.ok(`Rubro asignado a ${elegidos.size} estudiante(s).`);
      onOk();
    } catch (e) { toast.err(e); }
    finally { setOcupado(false); }
  }

  return (
    <Modal titulo={`Asignar: ${rubro.nombre}`} onClose={onClose} ancho={640}>
      <div className="grid-3">
        <Campo label="Año lectivo"><input className="fc" value={d.anio} onChange={e => setD({ ...d, anio: e.target.value })} /></Campo>
        <Campo label="Vence"><input className="fc" type="date" value={d.venc} onChange={e => setD({ ...d, venc: e.target.value })} /></Campo>
        <Campo label="Valor (USD)"><input className="fc" type="number" min="0" step="0.01" value={d.valor} onChange={e => setD({ ...d, valor: e.target.value })} /></Campo>
      </div>
      <Campo label="Detalle opcional (aparece en el estado de cuenta)"><input className="fc" value={d.concepto} onChange={e => setD({ ...d, concepto: e.target.value })} placeholder={rubro.nombre} /></Campo>
      <div className="grid-3">
        <select className="fc" value={g.grado} onChange={e => setG({ grado: e.target.value, paralelo: '' })}><option value="">Todos los cursos</option>{grados.map(x => <option key={x.id} value={x.id}>{x.nombre}</option>)}</select>
        <select className="fc" value={g.paralelo} disabled={!g.grado} onChange={e => setG({ ...g, paralelo: e.target.value })}><option value="">Todos los paralelos</option>{paralelos.map(x => <option key={x.id} value={x.id}>{x.nombre}</option>)}</select>
        <input className="fc" placeholder="Buscar…" value={q} onChange={e => setQ(e.target.value)} />
      </div>
      <div style={{ margin: '8px 0', display: 'flex', gap: 8, alignItems: 'center' }}>
        <button className="btn btn-secondary btn-sm" onClick={todos}>Elegir los {lista.length} de la lista</button>
        <button className="btn btn-ghost btn-sm" onClick={() => setElegidos(new Set())}>Limpiar</button><span className="muted">{elegidos.size} elegido(s)</span>
      </div>
      <div style={{ border: '1px solid var(--line)', borderRadius: 8, maxHeight: 220, overflow: 'auto' }}>
        {lista.slice(0, 300).map(e => <label key={e.id} style={{ display: 'flex', gap: 8, padding: '6px 10px', borderBottom: '1px solid var(--line)', cursor: 'pointer' }}><input type="checkbox" checked={elegidos.has(e.id)} onChange={() => alternar(e.id)} />{e.apellidos} {e.nombres}<span className="muted">{e.cedula}</span></label>)}
        {lista.length === 0 && <div className="muted" style={{ padding: 12 }}>Nadie coincide.</div>}
      </div>
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 14 }}>
        <button className="btn btn-secondary" onClick={onClose}>Cancelar</button>
        <button className="btn btn-primary" disabled={ocupado} onClick={ok}>{ocupado ? 'Asignando…' : `Asignar a ${elegidos.size}`}</button>
      </div>
    </Modal>
  );
}
