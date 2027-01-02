export const NAV_BY_ROL = {
  super_admin: [
    { cat: 'Modo docente', items: [{ to: '/registros-docentes', label: 'Docentes con Google', icon: 'ti ti-brand-google' }] },
    { cat: 'Principal', items: [
      { to: '/', label: 'Dashboard', icon: 'ti ti-layout-dashboard' },
      { to: '/estadisticas-amie', label: 'AMIE Zona 7', icon: 'ti ti-chart-pie' },
      { to: '/notificaciones', label: 'Notificaciones', icon: 'ti ti-bell' }
    ]},
    { cat: 'Personas', items: [
      { to: '/instituciones', label: 'Instituciones', icon: 'ti ti-building' },
      { to: '/docentes', label: 'Docentes', icon: 'ti ti-chalkboard' },
      { to: '/estudiantes', label: 'Estudiantes', icon: 'ti ti-users' },
      { to: '/encadenamiento', label: 'Encadenamiento', icon: 'ti ti-link' },
      { to: '/docentes-desvinculados', label: 'Docentes desvinculados', icon: 'ti ti-user-off' },
      { to: '/base-docentes', label: 'Base de docentes', icon: 'ti ti-database' },
      { to: '/estudiantes-desvinculados', label: 'Estudiantes desvinculados', icon: 'ti ti-user-minus' },
      { to: '/base-estudiantes', label: 'Base de estudiantes', icon: 'ti ti-database-import' },
      { to: '/usuarios', label: 'Usuarios', icon: 'ti ti-user-cog', soloRolDb: ['super_admin', 'admin_plantel'] }
    ]},
    { cat: 'Académico', items: [
      { to: '/academico', label: 'Materias y Cursos', icon: 'ti ti-books' },
      { to: '/matriculas', label: 'Promoción y traslados', icon: 'ti ti-arrow-up-circle' },
      { to: '/reportes-matriculas', label: 'Reportes de matrícula', icon: 'ti ti-report' },
      { to: '/estadistica-plantel', label: 'Estadísticas AMIE', icon: 'ti ti-chart-bar' },
      { to: '/egresados', label: 'Egresados', icon: 'ti ti-school' },
      { to: '/tareas', label: 'Tareas y avisos', icon: 'ti ti-clipboard-list' },
      { to: '/asistencia', label: 'Asistencia', icon: 'ti ti-calendar-check' },
      { to: '/justificaciones', label: 'Justificaciones', icon: 'ti ti-file-check' },
      { to: '/inasistencias', label: 'Inasistencias', icon: 'ti ti-message-circle' },
      { to: '/oficios', label: 'Oficios / documental', icon: 'ti ti-file-description' },
      { to: '/calendario', label: 'Calendario académico', icon: 'ti ti-calendar' },
      { to: '/aulas', label: 'Aulas', icon: 'ti ti-door' },
      { to: '/horario', label: 'Horario', icon: 'ti ti-clock' },
      { to: '/consulta-horarios', label: 'Consulta de horarios', icon: 'ti ti-calendar-search', soloRolDb: ['super_admin'] }
    ]},
    { cat: 'Finanzas', items: [
      { to: '/financiero', label: 'Financiero', icon: 'ti ti-cash' },
      { to: '/crm-laboral', label: 'Personal / CRM laboral', icon: 'ti ti-id-badge' },
      { to: '/nomina', label: 'Nómina', icon: 'ti ti-report-money' },
      { to: '/licencias', label: 'Licencias y activación', icon: 'ti ti-credit-card' }
    ]},
    { cat: 'Demostraciones', items: [
      { to: '/hub-colegio-lumen', label: 'Hub de Colegio Lumen', icon: 'ti ti-building-community', soloRolDb: ['super_admin'] },
      { to: '/demos', label: 'Solicitudes de demo', icon: 'ti ti-user-plus', soloRolDb: ['super_admin'] }
    ]},
    { cat: 'Sistema', items: [
      { to: '/contenido-sitio', label: 'Contenido del sitio', icon: 'ti ti-edit' },
      { to: '/roles-permisos', label: 'Roles y Permisos', icon: 'ti ti-shield-lock' },
      { to: '/modulos-plantel', label: 'Módulos por plantel', icon: 'ti ti-toggle-right' },
      { to: '/diagnostico', label: 'Diagnóstico del sistema', icon: 'ti ti-activity-heartbeat' },
      { to: '/soporte-tic', label: 'Soporte TIC', icon: 'ti ti-headset' },
      { to: '/manuales', label: 'Manuales', icon: 'ti ti-book-2' },
      { to: '/configuracion', label: 'Configuración', icon: 'ti ti-settings' }
    ]}
  ],
  admin_plantel: [
    { cat: 'Principal', items: [
      { to: '/', label: 'Dashboard', icon: 'ti ti-layout-dashboard' },
      { to: '/mi-plantel', label: 'Mi Plantel', icon: 'ti ti-school' },
      { to: '/estadisticas-amie', label: 'AMIE Zona 7', icon: 'ti ti-chart-pie', soloRolDb: ['supervisor_general'] },
      { to: '/notificaciones', label: 'Notificaciones', icon: 'ti ti-bell' }
    ]},
    { cat: 'Personas', items: [
      { to: '/docentes', label: 'Docentes', icon: 'ti ti-chalkboard' },
      { to: '/estudiantes', label: 'Estudiantes', icon: 'ti ti-users' },
      { to: '/base-docentes', label: 'Base de docentes', icon: 'ti ti-database', modulo: 'base_docentes' },
      { to: '/encadenamiento', label: 'Encadenamiento', icon: 'ti ti-link' },
      { to: '/secretaria', label: 'Competencias de Secretaría', icon: 'ti ti-clipboard-check', soloRolDb: ['admin_plantel'] },
      { to: '/usuarios', label: 'Usuarios', icon: 'ti ti-user-cog', soloRolDb: ['super_admin', 'admin_plantel'] }
    ]},
    { cat: 'Académico', items: [
      { to: '/academico', label: 'Materias y Cursos', icon: 'ti ti-books' },
      { to: '/matriculas', label: 'Promoción y traslados', icon: 'ti ti-arrow-up-circle' },
      { to: '/reportes-matriculas', label: 'Reportes de matrícula', icon: 'ti ti-report' },
      { to: '/egresados', label: 'Egresados', icon: 'ti ti-school' },
      { to: '/tareas', label: 'Tareas y avisos', icon: 'ti ti-clipboard-list' },
      { to: '/asistencia', label: 'Asistencia', icon: 'ti ti-calendar-check' },
      { to: '/analisis-asistencia', label: 'Análisis de asistencia', icon: 'ti ti-chart-dots' },
      { to: '/analisis-calificaciones', label: 'Análisis de calificaciones', icon: 'ti ti-chart-histogram', soloRolDb: ['admin_plantel', 'supervisor_plantel', 'supervisor_general'] },
      { to: '/boletas', label: 'Boletas', icon: 'ti ti-report-analytics' },
      { to: '/estadistica-plantel', label: 'Estadísticas AMIE', icon: 'ti ti-chart-bar' },
      { to: '/justificaciones', label: 'Justificaciones', icon: 'ti ti-file-check' },
      { to: '/inasistencias', label: 'Inasistencias', icon: 'ti ti-message-circle' },
      { to: '/oficios', label: 'Oficios / documental', icon: 'ti ti-file-description' },
      { to: '/calendario', label: 'Calendario académico', icon: 'ti ti-calendar' },
      { to: '/aulas', label: 'Aulas', icon: 'ti ti-door' },
      { to: '/horario', label: 'Horario', icon: 'ti ti-clock' },
      { to: '/consulta-horarios', label: 'Consulta de horarios', icon: 'ti ti-calendar-search', soloRolDb: ['admin_plantel', 'supervisor_plantel', 'supervisor_general'] }
    ]},
    { cat: 'Finanzas', items: [
      { to: '/financiero', label: 'Finanzas del plantel', icon: 'ti ti-cash', soloRolDb: ['admin_plantel', 'contador_plantel'] },
      { to: '/crm-laboral', label: 'Personal / CRM laboral', icon: 'ti ti-id-badge', soloRolDb: ['admin_plantel', 'contador_plantel'] },
      { to: '/nomina', label: 'Nómina', icon: 'ti ti-report-money', soloRolDb: ['admin_plantel', 'contador_plantel'] },
      { to: '/licencias', label: 'Licencias y activación', icon: 'ti ti-credit-card' }
    ]},
    { cat: 'Sistema', items: [
      { to: '/manuales', label: 'Manuales', icon: 'ti ti-book-2' },
      { to: '/configuracion', label: 'Configuración', icon: 'ti ti-settings' }
    ]}
  ],
  secretario: [
    { cat: 'Principal', items: [
      { to: '/', label: 'Dashboard', icon: 'ti ti-layout-dashboard' },
      { to: '/notificaciones', label: 'Notificaciones', icon: 'ti ti-bell' }
    ]},
    { cat: 'Académico', items: [
      { to: '/secretaria', label: 'Competencias de Secretaría', icon: 'ti ti-clipboard-check', soloRolDb: ['secretario', 'administrativo'] },
      { to: '/docentes', label: 'Docentes', icon: 'ti ti-chalkboard', soloRolDb: ['secretario', 'administrativo'] },
      { to: '/estudiantes', label: 'Estudiantes', icon: 'ti ti-users' },
      { to: '/encadenamiento', label: 'Encadenamiento', icon: 'ti ti-link' },
      { to: '/matriculas', label: 'Promoción y traslados', icon: 'ti ti-arrow-up-circle' },
      { to: '/reportes-matriculas', label: 'Reportes de matrícula', icon: 'ti ti-report' },
      { to: '/egresados', label: 'Egresados', icon: 'ti ti-school' },
      { to: '/tareas', label: 'Tareas y avisos', icon: 'ti ti-clipboard-list' },
      { to: '/asistencia', label: 'Asistencia', icon: 'ti ti-calendar-check' },
      { to: '/analisis-asistencia', label: 'Análisis de asistencia', icon: 'ti ti-chart-dots' },
      { to: '/boletas', label: 'Boletas', icon: 'ti ti-report-analytics' },
      { to: '/estadistica-plantel', label: 'Estadísticas AMIE', icon: 'ti ti-chart-bar' },
      { to: '/justificaciones', label: 'Justificaciones', icon: 'ti ti-file-check' },
      { to: '/oficios', label: 'Oficios / documental', icon: 'ti ti-file-description', soloRolDb: ['secretario', 'administrativo'] },
      { to: '/calendario', label: 'Calendario académico', icon: 'ti ti-calendar' },
      { to: '/aulas', label: 'Aulas', icon: 'ti ti-door' },
      { to: '/horario', label: 'Horario', icon: 'ti ti-clock' }
    ]},
    { cat: 'Finanzas', items: [
      { to: '/financiero', label: 'Finanzas del plantel', icon: 'ti ti-cash', soloRolDb: ['contador_plantel'] },
      { to: '/crm-laboral', label: 'Personal / CRM laboral', icon: 'ti ti-id-badge', soloRolDb: ['secretario', 'contador_plantel'] },
      { to: '/nomina', label: 'Nómina', icon: 'ti ti-report-money', soloRolDb: ['secretario', 'contador_plantel'] },
      { to: '/licencias', label: 'Licencias y activación', icon: 'ti ti-credit-card', soloRolDb: ['contador_plantel', 'administrativo'] }
    ]},
    { cat: 'Sistema', items: [
      { to: '/manuales', label: 'Manuales', icon: 'ti ti-book-2' },
      { to: '/configuracion', label: 'Configuración', icon: 'ti ti-settings' }
    ]}
  ],
  dece: [
    { cat: 'Principal', items: [
      { to: '/', label: 'Dashboard', icon: 'ti ti-layout-dashboard' },
      { to: '/notificaciones', label: 'Notificaciones', icon: 'ti ti-bell' }
    ]},
    { cat: 'Consejería estudiantil', items: [
      { to: '/estudiantes', label: 'Estudiantes', icon: 'ti ti-users' },
      { to: '/informes-dece', label: 'Informes Individuales', icon: 'ti ti-file-analytics' },
      { to: '/oficios', label: 'Oficios / documental', icon: 'ti ti-file-description' }
    ]},
    { cat: 'Sistema', items: [
      { to: '/configuracion', label: 'Configuración', icon: 'ti ti-settings' }
    ]}
  ],
  inspector: [
    { cat: 'Principal', items: [
      { to: '/', label: 'Dashboard', icon: 'ti ti-layout-dashboard' },
      { to: '/notificaciones', label: 'Notificaciones', icon: 'ti ti-bell' }
    ]},
    { cat: 'Convivencia y asistencia', items: [
      { to: '/docentes', label: 'Docentes', icon: 'ti ti-chalkboard' },
      { to: '/estudiantes', label: 'Estudiantes', icon: 'ti ti-users' },
      { to: '/estadistica-plantel', label: 'Estadísticas AMIE', icon: 'ti ti-chart-bar' },
      { to: '/encadenamiento', label: 'Encadenamiento', icon: 'ti ti-link' },
      // Fase 2: un solo punto de entrada unificado
      {
        label: 'Asistencia',
        icon: 'ti ti-calendar-check',
        children: [
          { to: '/consultas-reportes-asistencia', label: 'Consultas y Reportes', icon: 'ti ti-chart-bar' },
          { to: '/justificaciones', label: 'Justificaciones', icon: 'ti ti-file-check' },
          { to: '/inasistencias', label: 'Avisos / WhatsApp', icon: 'ti ti-message-circle' }
        ]
      },
      { to: '/analisis-calificaciones', label: 'Análisis de calificaciones', icon: 'ti ti-chart-histogram' },
      { to: '/boletas', label: 'Boletas', icon: 'ti ti-report-analytics' },
      { to: '/oficios', label: 'Oficios / documental', icon: 'ti ti-file-description' },
      { to: '/calendario', label: 'Calendario académico', icon: 'ti ti-calendar' },
      { to: '/consulta-horarios', label: 'Consulta de horarios', icon: 'ti ti-calendar-search' }
    ]},
    { cat: 'Sistema', items: [
      { to: '/manuales', label: 'Manuales', icon: 'ti ti-book-2' },
      { to: '/configuracion', label: 'Configuración', icon: 'ti ti-settings' }
    ]}
  ],
  docente: [
    { cat: 'Mi aula', items: [{ to: '/mis-cursos', label: 'Mis cursos', icon: 'ti ti-school', requiere: 'libre' }, { to: '/representantes', label: 'Representantes y avisos', icon: 'ti ti-users', requiere: 'libre' }] },
    { cat: 'Principal', items: [
      { to: '/', label: 'Dashboard', icon: 'ti ti-layout-dashboard' },
      { to: '/anuncios', label: 'Anuncios', icon: 'ti ti-bell' },
      { to: '/mi-perfil', label: 'Mi perfil', icon: 'ti ti-user-circle' }
    ]},
    { cat: 'Académico', items: [
      { to: '/horario', label: 'Mi horario', icon: 'ti ti-clock' },
      { to: '/calificaciones', label: 'Calificaciones', icon: 'ti ti-report' },
      { to: '/analisis-calificaciones', label: 'Alertas de rendimiento', icon: 'ti ti-alert-triangle' },
      { to: '/curso-tutor', label: 'Mi curso como tutor', icon: 'ti ti-user-star', requiere: 'tutor' },
      { to: '/boletas', label: 'Boletas del curso', icon: 'ti ti-report-analytics', requiere: 'tutor' },
      { to: '/asistencia', label: 'Asistencia', icon: 'ti ti-calendar-check' },
      { to: '/justificaciones', label: 'Justificaciones', icon: 'ti ti-file-check', requiere: 'tutor' },
      { to: '/oficios', label: 'Oficios / documental', icon: 'ti ti-file-description', requiere: 'tutor' },
      { to: '/mis-estudiantes', label: 'Mis estudiantes', icon: 'ti ti-users', requiere: 'tutor' },
      { to: '/tareas', label: 'Tareas y avisos', icon: 'ti ti-clipboard-list' }
    ]},
    { cat: 'Sistema', items: [
      { to: '/manuales', label: 'Manuales', icon: 'ti ti-book-2' },
      { to: '/configuracion', label: 'Configuración', icon: 'ti ti-settings' }
    ]}
  ],
  alumno: [
    { cat: 'Principal', items: [
      { to: '/', label: 'Inicio', icon: 'ti ti-layout-dashboard' },
      { to: '/comunicados', label: 'Comunicados', icon: 'ti ti-speakerphone' },
      { to: '/mi-ficha', label: 'Mi perfil', icon: 'ti ti-user-circle' }
    ]},
    { cat: 'Académico', items: [
      { to: '/horario', label: 'Horario', icon: 'ti ti-clock' },
      { to: '/calificaciones', label: 'Calificaciones', icon: 'ti ti-report' },
      { to: '/mi-asistencia', label: 'Asistencia y faltas', icon: 'ti ti-calendar-check' },
      { to: '/justificaciones', label: 'Justificaciones', icon: 'ti ti-file-check' },
      { to: '/tareas', label: 'Tareas', icon: 'ti ti-clipboard-list' }
    ]},
    { cat: 'Sistema', items: [
      { to: '/manuales', label: 'Manuales', icon: 'ti ti-book-2' },
      { to: '/configuracion', label: 'Configuración', icon: 'ti ti-settings' }
    ]}
  ],
  padre: [
    { cat: 'Principal', items: [
      { to: '/', label: 'Inicio', icon: 'ti ti-layout-dashboard' },
      { to: '/comunicados', label: 'Comunicados', icon: 'ti ti-speakerphone' },
      { to: '/mi-ficha', label: 'Mi perfil', icon: 'ti ti-user-circle' }
    ]},
    { cat: 'Académico', items: [
      { to: '/horario', label: 'Horario', icon: 'ti ti-clock' },
      { to: '/calificaciones', label: 'Calificaciones', icon: 'ti ti-report' },
      { to: '/mi-asistencia', label: 'Asistencia y faltas', icon: 'ti ti-calendar-check' },
      { to: '/justificaciones', label: 'Justificaciones', icon: 'ti ti-file-check' }
    ]},
    { cat: 'Sistema', items: [
      { to: '/manuales', label: 'Manuales', icon: 'ti ti-book-2' },
      { to: '/configuracion', label: 'Configuración', icon: 'ti ti-settings' }
    ]}
  ]
};

/** Aplana items + children para búsquedas de ruta */
function aplanarItems(items) {
  return (items || []).flatMap(it => (it.children ? [it, ...it.children] : [it]));
}

export function rolesConAcceso(path) {
  return Object.entries(NAV_BY_ROL)
    .filter(([, categorias]) => categorias.some(cat => aplanarItems(cat.items).some(it => it.to === path)))
    .map(([rol]) => rol);
}

export function itemVisibleParaRolDb(item, rolDb) {
  return !item.soloRolDb || item.soloRolDb.includes(rolDb);
}

export function rutaPermitidaParaRolDb(path, rolGrupo, rolDb) {
  const items = (NAV_BY_ROL[rolGrupo] || []).flatMap(c => aplanarItems(c.items)).filter(it => it.to === path);
  // También permitir rutas unificadas y las antiguas de asistencia para inspector
  if (path === '/consultas-reportes-asistencia' || path === '/reportes-asistencia' || path === '/analisis-asistencia' || path === '/asistencia') {
    if (rolGrupo === 'inspector') return true;
  }
  return items.length > 0 && items.some(it => itemVisibleParaRolDb(it, rolDb));
}

export const RUTAS_LIBRE = ['/', '/mis-cursos', '/representantes', '/asistencia', '/calificaciones', '/justificaciones', '/boletas', '/configuracion'];
