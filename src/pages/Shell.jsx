import React, { useEffect } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useSession } from '../lib/SessionContext.jsx';
import { NAV_BY_ROL, itemVisibleParaRolDb, RUTAS_LIBRE } from '../lib/nav.js';
import { ROLE_LABELS, supabase } from '../lib/supabase.js';
import { crearAvisosEnVivo } from '../lib/avisosEnVivo.js';
import { fetchNoLeidasNotif } from '../lib/data.js';
import { grupoDeRol, esParaGrupo } from '../lib/notificaciones.js';
import ErrorBoundary from '../components/ErrorBoundary.jsx';

export default function Shell() {
  const { profile, institucion, logout, permisos, esTutor, demo } = useSession();
  const diasDemo = demo?.hasta ? Math.max(1, Math.ceil((new Date(demo.hasta) - new Date()) / 86400000)) : 0;
  const MENU_MINIMO = [
    { cat: 'Principal', items: [{ to: '/', label: 'Dashboard', icon: 'ti ti-layout-dashboard' }] },
    { cat: 'Sistema', items: [{ to: '/configuracion', label: 'Configuración', icon: 'ti ti-settings' }] }
  ];
  // Ítems condicionales: 'Mis estudiantes' solo aparece al docente que es tutor de algún curso.
  const categorias = (NAV_BY_ROL[profile.rol] || MENU_MINIMO)
    .map(g => ({
      ...g,
      items: g.items.filter(it => {
        if (it.children) {
          // Grupo con hijos: visible si al menos un hijo es visible
          const hijosVisibles = it.children.filter(ch => (ch.requiere !== 'tutor' || esTutor) && itemVisibleParaRolDb(ch, profile.rolDb));
          return hijosVisibles.length > 0;
        }
        return (profile.independiente ? RUTAS_LIBRE.includes(it.to) : it.requiere !== 'libre' && (it.requiere !== 'tutor' || esTutor)) && itemVisibleParaRolDb(it, profile.rolDb);
      }).map(it => {
        if (!it.children) return it;
        return {
          ...it,
          children: it.children.filter(ch => (ch.requiere !== 'tutor' || esTutor) && itemVisibleParaRolDb(ch, profile.rolDb))
        };
      })
    }))
    .filter(g => g.items.length);
  const initials = ((profile.nombres?.[0] || '') + (profile.apellidos?.[0] || '')).toUpperCase() || 'U';
  const isGlobal = profile.rol === 'super_admin';
  const [navOpen, setNavOpen] = React.useState(false);
  const location = useLocation();

  // Estado de grupos colapsables (por label). Por defecto expandido si alguna ruta hija está activa.
  const [openGroups, setOpenGroups] = React.useState({});
  const toggleGroup = (label) => {
    setOpenGroups(prev => ({ ...prev, [label]: !prev[label] }));
  };
  const isGroupOpen = (item) => {
    if (openGroups[item.label] !== undefined) return openGroups[item.label];
    // Auto-expandir si la ruta actual es de un hijo
    return (item.children || []).some(ch => location.pathname === ch.to || location.pathname.startsWith(ch.to + '/'));
  };

  // Avisos en vivo
  const [aviso, setAviso] = React.useState(null);
  const [noLeidas, setNoLeidas] = React.useState(0);
  const [demosPend, setDemosPend] = React.useState(0);
  useEffect(() => {
    if (profile?.rolDb !== 'super_admin') return undefined;
    let vivo = true;
    const cargar = async () => { try { const { count } = await supabase.from('demo_alertas').select('id', { count: 'exact', head: true }).eq('leida', false); if (vivo) setDemosPend(count || 0); } catch { /* es un extra */ } };
    cargar(); const id = setInterval(cargar, 60000); window.addEventListener('sigee:demos', cargar);
    return () => { vivo = false; clearInterval(id); window.removeEventListener('sigee:demos', cargar); };
  }, [profile?.rolDb]);
  const navigate = useNavigate();
  const grupoNotif = grupoDeRol(profile.rolDb);
  const rutaNotif = (categorias.flatMap(g => g.items.flatMap(it => it.children || [it])).find(it => ['/notificaciones', '/anuncios', '/comunicados'].includes(it.to)) || {}).to;
  const institucionIdVivo = institucion?.id;
  useEffect(() => {
    if (!institucionIdVivo || !rutaNotif) { setNoLeidas(0); return undefined; }
    let vivo = true;
    const cargar = async () => { try { const n = await fetchNoLeidasNotif(institucionIdVivo); if (vivo) setNoLeidas(n); } catch { /* el contador es un extra */ } };
    cargar();
    window.addEventListener('sigee:avisos', cargar); window.addEventListener('sigee:notif-leidas', cargar);
    const id = setInterval(cargar, 180000);
    return () => { vivo = false; clearInterval(id); window.removeEventListener('sigee:avisos', cargar); window.removeEventListener('sigee:notif-leidas', cargar); };
  }, [institucionIdVivo, rutaNotif]);
  useEffect(() => {
    if (import.meta.env.VITE_REALTIME === 'off' || !institucionIdVivo || !profile?.id) return undefined;
    const vivo = crearAvisosEnVivo(supabase, {
      institucionId: institucionIdVivo, perfilId: profile.id,
      alAviso: a => {
        try { window.dispatchEvent(new CustomEvent('sigee:avisos', { detail: a })); } catch { /* sin efecto */ }
        if (a.tabla === 'notificaciones' && a.registro && !esParaGrupo(a.registro.para_roles, grupoNotif)) return;
        if (a.texto) setAviso({ texto: a.texto, ruta: a.tabla === 'notificaciones' ? rutaNotif : null, urgente: !!(a.registro && a.registro.prioridad === 'urgente') });
      }
    });
    vivo.iniciar();
    return () => vivo.detener();
  }, [institucionIdVivo, profile?.id, grupoNotif, rutaNotif]);
  useEffect(() => { if (!aviso) return undefined; const t = setTimeout(() => setAviso(null), 6000); return () => clearTimeout(t); }, [aviso]);

  useEffect(() => { setNavOpen(false); }, [location.pathname]);

  const renderItem = (item) => {
    if (item.children && item.children.length) {
      const open = isGroupOpen(item);
      const hijoActivo = item.children.some(ch => location.pathname === ch.to || location.pathname.startsWith(ch.to + '/'));
      return (
        <div key={item.label} className="nav-group">
          <button
            type="button"
            className={'ni nav-group-toggle' + (hijoActivo ? ' on' : '')}
            onClick={() => toggleGroup(item.label)}
            aria-expanded={open}
          >
            <span className={'ico ' + item.icon} />
            <span className="nav-group-label">{item.label}</span>
            <span className={'ti ' + (open ? 'ti-chevron-down' : 'ti-chevron-right')} style={{ marginLeft: 'auto', fontSize: 14, opacity: 0.7 }} />
          </button>
          {open && (
            <div className="nav-sub">
              {item.children.map(ch => (
                <NavLink
                  key={ch.to}
                  to={ch.to}
                  end={ch.to === '/'}
                  className={({ isActive }) => 'ni ni-sub' + (isActive ? ' on' : '')}
                >
                  <span className={'ico ' + ch.icon} />
                  {ch.label}
                </NavLink>
              ))}
            </div>
          )}
        </div>
      );
    }

    return (
      <NavLink
        key={item.to}
        to={item.to}
        end={item.to === '/'}
        className={({ isActive }) => 'ni' + (isActive ? ' on' : '')}
      >
        <span className={'ico ' + item.icon} />
        {item.label}
        {['/notificaciones', '/anuncios', '/comunicados'].includes(item.to) && noLeidas > 0 && <span className="nav-count" aria-label={`${noLeidas} sin leer`}>{noLeidas > 99 ? '99+' : noLeidas}</span>}
        {item.to === '/demos' && demosPend > 0 && <span className="nav-count" aria-label={`${demosPend} solicitud${demosPend === 1 ? '' : 'es'} sin atender`}>{demosPend}</span>}
        {item.wip && <span className="nbadge">pronto</span>}
        {item.modulo === 'base_docentes' && !permisos?.baseDocentes && <span className="nbadge" title="Lo activa el administrador global de SIGEE">desactivado</span>}
      </NavLink>
    );
  };

  return (
    <div id="app" style={{ display: 'block' }}>
      {navOpen && <div className="sidebar-backdrop" onClick={() => setNavOpen(false)} />}
      <aside className={'sidebar' + (navOpen ? ' open' : '')}>
        <div className="sblogo">
          <div className="lico"><span className="ti ti-school" /></div>
          <div>
            <div className="ltx">{institucion ? institucion.nombre : 'SIGEE'}</div>
            <div className="lsub">{institucion ? 'Portal ' + (ROLE_LABELS[profile.rol] || profile.rol) : 'Zona 7 · El Oro'}</div>
          </div>
          <button className="sidebar-close" onClick={() => setNavOpen(false)} aria-label="Cerrar menú">
            <span className="ti ti-x" />
          </button>
        </div>
        <div className="sbuser">
          <div className="ava">{initials}</div>
          <div>
            <div className="unm">{`${profile.nombres || ''} ${profile.apellidos || ''}`.trim() || profile.email}</div>
            <div className="url">{ROLE_LABELS[profile.rol] || profile.rol}</div>
          </div>
        </div>
        {isGlobal && (
          <div id="amieCtxBar">
            <span className="ctx-global-badge">Alcance global</span>
          </div>
        )}
        <nav className="sbnav">
          {categorias.map(group => (
            <React.Fragment key={group.cat}>
              <div className="ncat">{group.cat}</div>
              {group.items.map(item => renderItem(item))}
            </React.Fragment>
          ))}
        </nav>
        <div className="sb-foot">
          <button className="btn-logout" onClick={logout}>
            <span className="ti ti-logout" /> Cerrar sesión
          </button>
        </div>
      </aside>
      <main className="main">
        {demo?.esDemo && demo.hasta && (
          <div className="demo-banner" role="status">
            <span className="ti ti-flask" aria-hidden="true" />
            <span><strong>Demostración</strong> · {new Date(demo.hasta).getFullYear() >= 9000 ? 'colegio de pruebas, sin fecha de vencimiento' : new Date(demo.hasta) > new Date() ? `te quedan ${diasDemo} día${diasDemo === 1 ? '' : 's'} (hasta el ${new Date(demo.hasta).toLocaleDateString('es-EC', { day: 'numeric', month: 'long' })})` : 'terminó'}. Los datos son ficticios.</span>
          </div>
        )}
        <header className="topbar">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <button className="menu-btn" onClick={() => setNavOpen(true)} aria-label="Abrir menú">
              <span className="ti ti-menu-2" />
            </button>
            <div className="topbar-title">{institucion ? institucion.nombre : 'SIGEE'}</div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            {rutaNotif && (
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => navigate(rutaNotif)}
                title={noLeidas ? `${noLeidas} notificación${noLeidas === 1 ? '' : 'es'} sin leer` : 'Notificaciones'}
                aria-label="Notificaciones"
                style={{ position: 'relative', padding: '6px 10px' }}
              >
                <span className="ti ti-bell" style={{ fontSize: 18 }} />
                {noLeidas > 0 && (
                  <span
                    style={{
                      position: 'absolute', top: 2, right: 2,
                      minWidth: 16, height: 16, borderRadius: 999,
                      background: '#dc2626', color: '#fff',
                      fontSize: 10, fontWeight: 700, lineHeight: '16px',
                      textAlign: 'center', padding: '0 4px'
                    }}
                  >
                    {noLeidas > 99 ? '99+' : noLeidas}
                  </span>
                )}
              </button>
            )}
            <div className="ava" style={{ width: 32, height: 32 }}>{initials}</div>
          </div>
        </header>
        <div className="content">
          <ErrorBoundary reinicio={location.pathname}><React.Suspense fallback={<div className="splash" style={{ minHeight: 200 }}>Cargando…</div>}><Outlet /></React.Suspense></ErrorBoundary>
        </div>
      </main>
      {aviso && (
        <div role="status" onClick={() => { if (aviso.ruta) navigate(aviso.ruta); setAviso(null); }} style={{ position: 'fixed', right: 16, bottom: 16, zIndex: 60, background: aviso.urgente ? '#b91c1c' : '#0f172a', color: '#fff', padding: '10px 14px', borderRadius: 10, fontSize: 13, maxWidth: 320, boxShadow: '0 6px 20px rgba(0,0,0,.25)', cursor: 'pointer' }}>
          <span className="ti ti-bell" style={{ marginRight: 8 }} />{aviso.texto}
        </div>
      )}
    </div>
  );
}
