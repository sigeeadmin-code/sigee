import React, { useEffect, useMemo, useState } from 'react';
import { useSession } from '../lib/SessionContext.jsx';
import { manualesVisibles, filtrarManuales } from '../lib/manuales.js';

// Módulo «Manuales»: cada usuario ve los manuales que corresponden a su rol,
// los lee en pantalla y los descarga en PDF. Solo lectura.
export default function Manuales() {
  const { profile } = useSession();
  const lista = useMemo(() => manualesVisibles(profile.rol, profile.rolDb), [profile.rol, profile.rolDb]);
  const [texto, setTexto] = useState('');
  const [tipo, setTipo] = useState('');
  const [abierto, setAbierto] = useState(null);
  const vis = useMemo(() => filtrarManuales(lista, { texto, tipo }), [lista, texto, tipo]);
  const tipos = useMemo(() => [...new Set(lista.map(m => m.tipo))], [lista]);

  useEffect(() => {
    if (!abierto) return undefined;
    const alTeclado = e => { if (e.key === 'Escape') setAbierto(null); };
    window.addEventListener('keydown', alTeclado);
    return () => window.removeEventListener('keydown', alTeclado);
  }, [abierto]);

  function leer(m) {
    // En pantallas angostas (celular) el visor embebido de PDF funciona mal: se abre en pestaña nueva.
    if (typeof window !== 'undefined' && window.innerWidth < 760) window.open(m.archivo, '_blank', 'noopener');
    else setAbierto(m);
  }

  return (
    <div>
      <div style={{ marginBottom: 14 }}>
        <h2 style={{ margin: '0 0 4px' }}>Manuales de usuario</h2>
        <div style={{ fontSize: 12.5, color: 'var(--slate)' }}>
          Guías paso a paso por módulo y por rol. Léalas en pantalla o descárguelas en PDF.
        </div>
      </div>

      {lista.length > 0 && (
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', marginBottom: 14 }}>
          <input className="fc" style={{ width: 260 }} placeholder="Buscar manual…" value={texto} onChange={e => setTexto(e.target.value)} aria-label="Buscar manual" />
          {tipos.length > 1 && (
            <>
              <button className={`btn btn-sm ${!tipo ? 'btn-primary' : 'btn-ghost'}`} onClick={() => setTipo('')}>Todos ({lista.length})</button>
              {tipos.map(t => (
                <button key={t} className={`btn btn-sm ${tipo === t ? 'btn-primary' : 'btn-ghost'}`} onClick={() => setTipo(t)}>
                  {t === 'Módulo' ? 'Por módulo' : 'Por rol'}
                </button>
              ))}
            </>
          )}
        </div>
      )}

      {lista.length === 0 && (
        <div className="card" style={{ padding: 28, textAlign: 'center' }}>
          <div style={{ fontSize: 32, marginBottom: 6 }}>📘</div>
          <h3 style={{ margin: '0 0 6px' }}>Aún no hay manuales para su rol</h3>
          <p style={{ margin: 0, color: 'var(--slate)', fontSize: 13 }}>Cuando se publiquen, aparecerán aquí.</p>
        </div>
      )}

      {lista.length > 0 && vis.length === 0 && (
        <div className="card" style={{ padding: 24, textAlign: 'center', color: 'var(--slate)', fontSize: 13 }}>No hay manuales que coincidan con la búsqueda.</div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(270px, 1fr))', gap: 16 }}>
        {vis.map(m => (
          <div key={m.id} className="card" style={{ margin: 0, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
            <button
              type="button" onClick={() => leer(m)} aria-label={`Leer el manual ${m.titulo}`}
              style={{ border: 0, padding: 14, background: 'var(--bg, #f6f8fc)', cursor: 'pointer', display: 'flex', justifyContent: 'center', borderBottom: '1px solid var(--line)' }}>
              <img src={m.portada} alt={`Portada del manual ${m.titulo}`} loading="lazy"
                style={{ width: '62%', maxWidth: 190, borderRadius: 6, boxShadow: '0 6px 18px rgba(6,17,31,.22)', border: '1px solid var(--line)' }} />
            </button>
            <div style={{ padding: '14px 16px 16px', display: 'flex', flexDirection: 'column', gap: 8, flex: 1 }}>
              <div>
                <span className="badge" style={{ background: m.tipo === 'Módulo' ? 'var(--brandL)' : '#f5f3ff', color: m.tipo === 'Módulo' ? 'var(--brandD)' : '#6d28d9' }}>
                  {m.tipo === 'Módulo' ? 'Manual por módulo' : 'Manual por rol'}
                </span>
              </div>
              <div>
                <div style={{ fontSize: 15.5, fontWeight: 800, lineHeight: 1.25 }}>{m.titulo}</div>
                <div style={{ fontSize: 12, color: 'var(--slate)', marginTop: 2 }}>{m.subtitulo}</div>
              </div>
              <div style={{ fontSize: 12.5, lineHeight: 1.45 }}>{m.descripcion}</div>
              <div style={{ fontSize: 11.5, color: 'var(--slate)' }}>Dirigido a: {m.audiencia}</div>
              <div style={{ fontSize: 11.5, color: 'var(--slate)', marginTop: 'auto' }}>
                {m.paginas} págs. · {m.tamano} · v{m.version} · {m.fecha}
              </div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button className="btn btn-primary btn-sm" onClick={() => leer(m)}>Leer</button>
                <a className="btn btn-ghost btn-sm" href={m.archivo} download={m.descarga} style={{ textDecoration: 'none' }}>⬇ Descargar PDF</a>
              </div>
            </div>
          </div>
        ))}
      </div>

      {abierto && (
        <div className="modal-bg open" onClick={e => { if (e.target === e.currentTarget) setAbierto(null); }}>
          <div className="modal" role="dialog" aria-modal="true" aria-label={`Manual ${abierto.titulo}`} style={{ maxWidth: 1060, height: '92vh' }}>
            <div className="modal-h">
              <h3 style={{ margin: 0 }}>Manual · {abierto.titulo} <span style={{ fontWeight: 500, fontSize: 12, color: 'var(--slate)' }}>v{abierto.version}</span></h3>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <a className="btn btn-primary btn-sm" href={abierto.archivo} download={abierto.descarga} style={{ textDecoration: 'none' }}>⬇ Descargar PDF</a>
                <a className="btn btn-ghost btn-sm" href={abierto.archivo} target="_blank" rel="noopener noreferrer" style={{ textDecoration: 'none' }}>Abrir en pestaña nueva</a>
                <button className="btn btn-ghost btn-sm" onClick={() => setAbierto(null)} aria-label="Cerrar">✕</button>
              </div>
            </div>
            <div style={{ flex: 1, minHeight: 0, background: '#e2e8f0' }}>
              <iframe title={`Manual ${abierto.titulo}`} src={`${abierto.archivo}#view=FitH`} style={{ width: '100%', height: '100%', border: 0 }} />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
