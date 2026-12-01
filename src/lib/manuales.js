// Catálogo de manuales de usuario de SIGEE.
// Cada manual indica a qué GRUPOS de menú (profile.rol) corresponde y, si hace falta,
// a qué roles crudos de la BD (profile.rolDb). El Super Admin ve todos.
// Los archivos viven en /public/manuales (se publican con el frontend).
// Para publicar una versión nueva: reemplazar el PDF (mismo nombre), su portada y actualizar
// versión, fecha, páginas y tamaño aquí.
export const MANUALES = [
  {
    id: 'asistencia', tipo: 'Módulo', orden: 1,
    titulo: 'Asistencia', subtitulo: 'Registro diario, justificaciones, seguimiento y reportes',
    descripcion: 'Cómo tomar la asistencia, justificar faltas, avisar a los representantes y analizar la asistencia por estudiante, curso y docente.',
    audiencia: 'Docentes, tutores, inspección, administración, estudiantes y representantes',
    archivo: '/manuales/sigee-manual-asistencia.pdf', portada: '/manuales/portadas/asistencia.webp',
    descarga: 'SIGEE_Manual_Asistencia.pdf', paginas: 13, tamano: '0,6 MB', version: '1.0', fecha: '29 nov 2026',
    grupos: ['admin_plantel', 'secretario', 'inspector', 'docente', 'alumno', 'padre']
  },
  {
    id: 'calificaciones', tipo: 'Módulo', orden: 2,
    titulo: 'Calificaciones', subtitulo: 'Registro de notas, boletas, alertas y seguimiento',
    descripcion: 'Registro de notas por casilleros, cálculo del trimestre, mejoras, supletorio, boletas, alertas de rendimiento y consulta de las familias.',
    audiencia: 'Docentes, tutores, inspección, administración, estudiantes y representantes',
    archivo: '/manuales/sigee-manual-calificaciones.pdf', portada: '/manuales/portadas/calificaciones.webp',
    descarga: 'SIGEE_Manual_Calificaciones.pdf', paginas: 12, tamano: '1,0 MB', version: '1.0', fecha: '29 nov 2026',
    grupos: ['admin_plantel', 'inspector', 'docente', 'alumno', 'padre']
  },
  {
    id: 'horarios', tipo: 'Módulo', orden: 3,
    titulo: 'Horarios', subtitulo: 'Carga docente, jornada, armado, generación automática y consulta',
    descripcion: 'Preparación de la carga docente, jornada y recreos, armado manual y automático del horario, consulta por docente, curso o día, y horario de las familias.',
    audiencia: 'Administración, inspección, docentes, estudiantes y representantes',
    archivo: '/manuales/sigee-manual-horarios.pdf', portada: '/manuales/portadas/horarios.webp',
    descarga: 'SIGEE_Manual_Horarios.pdf', paginas: 11, tamano: '1,2 MB', version: '1.0', fecha: '30 nov 2026',
    grupos: ['admin_plantel', 'secretario', 'inspector', 'docente', 'alumno', 'padre']
  },
  {
    id: 'docente-tutor', tipo: 'Rol', orden: 4,
    titulo: 'Docente y Docente Tutor', subtitulo: 'Asistencia, calificaciones, tareas y acompañamiento del curso',
    descripcion: 'Guía completa del docente (Parte A) y del docente tutor (Parte B): mi curso, justificaciones, fichas y oficios, boletas y estudiantes.',
    audiencia: 'Docentes y docentes tutores',
    archivo: '/manuales/sigee-manual-docente-tutor.pdf', portada: '/manuales/portadas/docente-tutor.webp',
    descarga: 'SIGEE_Manual_Docente_y_Tutor.pdf', paginas: 15, tamano: '0,8 MB', version: '1.0', fecha: '30 nov 2026',
    grupos: ['docente', 'admin_plantel'], rolesDb: ['docente', 'admin_plantel']
  },
  {
    id: 'inspector-general', tipo: 'Rol', orden: 5,
    titulo: 'Inspector General', subtitulo: 'Convivencia, asistencia, oficios y seguimiento estudiantil',
    descripcion: 'Jornada tipo, control de la asistencia del día, justificaciones, reportes de alerta, oficios y tráfico documental, notificaciones y herramientas de consulta.',
    audiencia: 'Inspector General',
    archivo: '/manuales/sigee-manual-inspector-general.pdf', portada: '/manuales/portadas/inspector-general.webp',
    descarga: 'SIGEE_Manual_Inspector_General.pdf', paginas: 15, tamano: '0,5 MB', version: '1.0', fecha: '29 nov 2026',
    grupos: ['inspector', 'admin_plantel'], rolesDb: ['inspector_general', 'admin_plantel']
  },
  {
    id: 'supervisor-vicerrector', tipo: 'Rol', orden: 6,
    titulo: 'Supervisor (Vicerrector)', subtitulo: 'Seguimiento académico, oficios y horarios',
    descripcion: 'Qué hace y qué solo consulta el Supervisor de plantel: revisión de fichas y oficios, paso de Vicerrector, horarios, comunicados y consultas institucionales.',
    audiencia: 'Supervisor de plantel (Vicerrector/a)',
    archivo: '/manuales/sigee-manual-supervisor-vicerrector.pdf', portada: '/manuales/portadas/supervisor-vicerrector.webp',
    descarga: 'SIGEE_Manual_Supervisor_Vicerrector.pdf', paginas: 13, tamano: '0,6 MB', version: '1.0', fecha: '30 nov 2026',
    grupos: ['admin_plantel'], rolesDb: ['supervisor_plantel', 'supervisor_general', 'admin_plantel']
  }
];

/** Manuales que le corresponden a un usuario (profile.rol = grupo de menú, profile.rolDb = rol crudo). */
export function manualesVisibles(rolGrupo, rolDb) {
  if (rolGrupo === 'super_admin' || rolDb === 'super_admin') return [...MANUALES].sort((a, b) => a.orden - b.orden);
  return MANUALES
    .filter(m => m.grupos.includes(rolGrupo) && (!m.rolesDb || m.rolesDb.includes(rolDb)))
    .sort((a, b) => a.orden - b.orden);
}

/** Normaliza texto para buscar sin tildes ni mayúsculas. */
export function normalizarTexto(t) {
  return String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

export function filtrarManuales(lista, { texto = '', tipo = '' } = {}) {
  const q = normalizarTexto(texto).trim();
  return lista.filter(m => (!tipo || m.tipo === tipo)
    && (!q || normalizarTexto(`${m.titulo} ${m.subtitulo} ${m.descripcion} ${m.audiencia}`).includes(q)));
}
