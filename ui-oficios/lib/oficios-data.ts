/**
 * Datos mock y tipos del módulo Oficios (emisor + despacho + detalle).
 * Claude: reemplazar por RPC Supabase (oficios_bandeja, oficios_aprobar_paso, etc.).
 */

export type TipoDocumento =
  | 'oficio_alerta'
  | 'ficha_tutor'
  | 'plan_refuerzo'
  | 'acta_compromiso'
  | 'oficio_faltas'
  | 'informe_seguimiento';

export type EstadoDocumento =
  | 'borrador'
  | 'en_ruta'
  | 'observado'
  | 'aprobado_final'
  | 'entregado'
  | 'archivado'
  | 'rechazado';

export type Cargo =
  | 'tutor'
  | 'inspector_general'
  | 'dece'
  | 'vicerrector'
  | 'rector'
  | 'secretaria';

export interface PasoRuta {
  orden: number;
  cargo: Cargo;
  estado: 'completado' | 'actual' | 'pendiente' | 'observado';
}

export interface DocumentoItem {
  id: string;
  numero: string;
  asunto: string;
  tipo: TipoDocumento;
  estudiante: string;
  cedulaEstudiante: string;
  curso: string;
  periodo: string;
  emisor: string;
  estado: EstadoDocumento;
  pasoActual: Cargo | null;
  ruta: PasoRuta[];
  version: number;
  devoluciones: number;
  horasEnTramite: number;
  horasEnDespacho: number;
  actualizado: string;
  ultimoMotivo?: string;
  esSeguimiento?: boolean;
}

export interface DespachoItem {
  id: string;
  numero: string;
  asunto: string;
  tipo: TipoDocumento;
  estudiante: string;
  curso: string;
  emisor: string;
  ruta: PasoRuta[];
  cargoActual: Cargo;
  version: number;
  devoluciones: number;
  horasEnDespacho: number;
  llegada: string;
  periodo: string;
}

export type AccionHistorial =
  | 'emitido'
  | 'recibido'
  | 'aprobado'
  | 'observado'
  | 'reenviado'
  | 'rechazado'
  | 'entregado'
  | 'archivado';

export interface HistorialItem {
  id: string;
  orden: number;
  cargo: Cargo;
  usuario: string;
  accion: AccionHistorial;
  fechaEntrada: string;
  fechaAccion: string;
  esperaMinutos: number;
  comentario?: string;
  versionPdf: number;
}

export interface NotaMateria {
  id: string;
  materia: string;
  docente: string;
  p1: number;
  p2: number;
  promedio: number;
  faltas: number;
}

export interface VersionItem {
  id: string;
  version: number;
  fecha: string;
  autor: string;
  cambio: string;
  hash: string;
  vigente: boolean;
}

export interface SeguimientoItem {
  id: string;
  numero: string;
  titulo: string;
  estado: EstadoDocumento;
  fecha: string;
  promedioInicial: number;
  promedioSiguiente: number | null;
}

export const TIPO_LABEL: Record<TipoDocumento, string> = {
  oficio_alerta: 'Oficio de alerta',
  ficha_tutor: 'Ficha del tutor',
  plan_refuerzo: 'Plan de refuerzo',
  acta_compromiso: 'Acta de compromiso',
  oficio_faltas: 'Oficio por inasistencia',
  informe_seguimiento: 'Informe de seguimiento',
};

export const TIPO_CORTO: Record<TipoDocumento, string> = {
  oficio_alerta: 'Alerta',
  ficha_tutor: 'Ficha',
  plan_refuerzo: 'Refuerzo',
  acta_compromiso: 'Acta',
  oficio_faltas: 'Faltas',
  informe_seguimiento: 'Seguimiento',
};

export const ESTADO_LABEL: Record<EstadoDocumento, string> = {
  borrador: 'Borrador',
  en_ruta: 'En ruta',
  observado: 'Observado',
  aprobado_final: 'Aprobado final',
  entregado: 'Entregado',
  archivado: 'Archivado',
  rechazado: 'Rechazado',
};

export const CARGO_LABEL: Record<Cargo, string> = {
  tutor: 'Tutor',
  inspector_general: 'Inspector General',
  dece: 'DECE',
  vicerrector: 'Vicerrector/a',
  rector: 'Rector/a',
  secretaria: 'Secretaría',
};

export const CARGO_CORTO: Record<Cargo, string> = {
  tutor: 'Tutor',
  inspector_general: 'Inspector',
  dece: 'DECE',
  vicerrector: 'Vicerrec.',
  rector: 'Rector',
  secretaria: 'Secretaría',
};

function ruta(cargos: Cargo[], actualIdx: number, observado = false): PasoRuta[] {
  return cargos.map((cargo, i) => ({
    orden: i + 1,
    cargo,
    estado:
      i < actualIdx
        ? 'completado'
        : i === actualIdx
        ? observado
          ? 'observado'
          : 'actual'
        : 'pendiente',
  }));
}

const R_ALERTA: Cargo[] = ['tutor', 'inspector_general', 'rector'];
const R_REFUERZO: Cargo[] = ['tutor', 'dece', 'inspector_general', 'vicerrector'];
const R_ACTA: Cargo[] = ['tutor', 'dece', 'inspector_general', 'rector'];
const R_FALTAS: Cargo[] = ['tutor', 'secretaria'];
const R_FICHA: Cargo[] = ['tutor', 'inspector_general'];

export const DOCUMENTOS: DocumentoItem[] = [
  {
    id: 'doc-0142',
    numero: '0142-2026-UEIPP',
    asunto: 'Citación a reunión por bajo rendimiento en Matemática y Física',
    tipo: 'oficio_alerta',
    estudiante: 'Mateo Andrés Cárdenas Loaiza',
    cedulaEstudiante: '0705381246',
    curso: '10mo A',
    periodo: '2026-2027',
    emisor: 'Lcda. Karina Zambrano',
    estado: 'observado',
    pasoActual: 'tutor',
    ruta: ruta(R_ALERTA, 1, true),
    version: 2,
    devoluciones: 1,
    horasEnTramite: 74,
    horasEnDespacho: 31,
    actualizado: '27/10/2026 15:12',
    ultimoMotivo: 'Falta registrar el promedio del primer parcial de Física.',
  },
  {
    id: 'doc-0147',
    numero: '0147-2026-UEIPP',
    asunto: 'Plan de refuerzo académico en Lengua y Literatura',
    tipo: 'plan_refuerzo',
    estudiante: 'Valentina Sofía Quezada Ordóñez',
    cedulaEstudiante: '0706124830',
    curso: '9no B',
    periodo: '2026-2027',
    emisor: 'Lcda. Karina Zambrano',
    estado: 'en_ruta',
    pasoActual: 'dece',
    ruta: ruta(R_REFUERZO, 1),
    version: 1,
    devoluciones: 0,
    horasEnTramite: 29,
    horasEnDespacho: 18,
    actualizado: '28/10/2026 07:20',
  },
  {
    id: 'doc-0155',
    numero: '0155-2026-UEIPP',
    asunto: 'Ficha del tutor – cierre del primer quimestre',
    tipo: 'ficha_tutor',
    estudiante: 'Daniela Nicole Espinoza Torres',
    cedulaEstudiante: '0705877391',
    curso: '10mo A',
    periodo: '2026-2027',
    emisor: 'Lcda. Karina Zambrano',
    estado: 'borrador',
    pasoActual: null,
    ruta: ruta(R_FICHA, -1),
    version: 1,
    devoluciones: 0,
    horasEnTramite: 6,
    horasEnDespacho: 0,
    actualizado: '28/10/2026 06:48',
  },
  {
    id: 'doc-0138',
    numero: '0138-2026-UEIPP',
    asunto: 'Acta de compromiso con la familia – reiteración de atrasos',
    tipo: 'acta_compromiso',
    estudiante: 'Camila Estefanía Romero Jaramillo',
    cedulaEstudiante: '0707730159',
    curso: '10mo B',
    periodo: '2026-2027',
    emisor: 'Lcda. Karina Zambrano',
    estado: 'observado',
    pasoActual: 'tutor',
    ruta: ruta(R_ACTA, 2, true),
    version: 6,
    devoluciones: 5,
    horasEnTramite: 312,
    horasEnDespacho: 96,
    actualizado: '24/10/2026 11:40',
    ultimoMotivo: 'Los compromisos del representante no tienen fecha de verificación.',
  },
];

export const DESPACHO: DespachoItem[] = [
  {
    id: 'doc-0153',
    numero: '0153-2026-UEIPP',
    asunto: 'Ficha del tutor – resumen de notas y asistencia',
    tipo: 'ficha_tutor',
    estudiante: 'Sebastián David Ochoa Mora',
    curso: '10mo B',
    emisor: 'Lcda. Karina Zambrano',
    ruta: ruta(R_FICHA, 1),
    cargoActual: 'inspector_general',
    version: 1,
    devoluciones: 0,
    horasEnDespacho: 14,
    llegada: '27/10/2026 18:30',
    periodo: '2026-2027',
  },
  {
    id: 'doc-0140',
    numero: '0140-2026-UEIPP',
    asunto: 'Oficio de alerta – bajo rendimiento en Química',
    tipo: 'oficio_alerta',
    estudiante: 'Isabella Monserrate Fajardo Ruiz',
    curso: '10mo A',
    emisor: 'Ing. Pablo Encalada',
    ruta: ruta(R_ALERTA, 1),
    cargoActual: 'inspector_general',
    version: 1,
    devoluciones: 0,
    horasEnDespacho: 79,
    llegada: '25/10/2026 09:10',
    periodo: '2026-2027',
  },
  {
    id: 'doc-0144',
    numero: '0144-2026-UEIPP',
    asunto: 'Plan de refuerzo – Lengua y Literatura',
    tipo: 'plan_refuerzo',
    estudiante: 'Dylan Mauricio Vera Paladines',
    curso: '9no B',
    emisor: 'Lcda. Rosa Encarnación',
    ruta: ruta(R_REFUERZO, 2),
    cargoActual: 'inspector_general',
    version: 2,
    devoluciones: 1,
    horasEnDespacho: 52,
    llegada: '26/10/2026 12:44',
    periodo: '2026-2027',
  },
  {
    id: 'doc-0154',
    numero: '0154-2026-UEIPP',
    asunto: 'Ficha del tutor – cierre de parcial',
    tipo: 'ficha_tutor',
    estudiante: 'Brandon Xavier Salinas Pineda',
    curso: '10mo B',
    emisor: 'Ing. Pablo Encalada',
    ruta: ruta(R_FICHA, 1),
    cargoActual: 'inspector_general',
    version: 1,
    devoluciones: 0,
    horasEnDespacho: 4,
    llegada: '28/10/2026 04:35',
    periodo: '2026-2027',
  },
];

export const CARGOS_DESPACHO: { value: Cargo; label: string; pendientes: number }[] = [
  { value: 'inspector_general', label: 'Inspector General', pendientes: 10 },
  { value: 'dece', label: 'DECE', pendientes: 6 },
  { value: 'vicerrector', label: 'Vicerrector/a', pendientes: 3 },
  { value: 'rector', label: 'Rector/a', pendientes: 4 },
  { value: 'secretaria', label: 'Secretaría', pendientes: 5 },
];

export const ESPERA_POR_CARGO = [
  { cargo: 'DECE', horas: 41 },
  { cargo: 'Inspector', horas: 36 },
  { cargo: 'Rector', horas: 29 },
  { cargo: 'Vicerrec.', horas: 22 },
  { cargo: 'Secretaría', horas: 17 },
  { cargo: 'Tutor', horas: 12 },
];

export const LLEGADAS_DIARIAS = [
  { dia: 'Lun 19', llegadas: 7, resueltos: 5 },
  { dia: 'Mar 20', llegadas: 9, resueltos: 8 },
  { dia: 'Mié 21', llegadas: 6, resueltos: 9 },
  { dia: 'Jue 22', llegadas: 11, resueltos: 6 },
  { dia: 'Vie 23', llegadas: 5, resueltos: 7 },
  { dia: 'Lun 26', llegadas: 12, resueltos: 7 },
  { dia: 'Mar 27', llegadas: 8, resueltos: 6 },
  { dia: 'Mié 28', llegadas: 4, resueltos: 3 },
];

export const CARGA_POR_ESTADO = [
  { estado: 'Borrador', cantidad: 2 },
  { estado: 'Observado', cantidad: 2 },
  { estado: 'En ruta', cantidad: 4 },
  { estado: 'Aprobado', cantidad: 1 },
  { estado: 'Entregado', cantidad: 1 },
  { estado: 'Archivado', cantidad: 1 },
  { estado: 'Rechazado', cantidad: 1 },
];

export const HISTORIAL_0142: HistorialItem[] = [
  {
    id: 'hist-001',
    orden: 1,
    cargo: 'tutor',
    usuario: 'Lcda. Karina Zambrano',
    accion: 'emitido',
    fechaEntrada: '24/10/2026 08:05',
    fechaAccion: '24/10/2026 08:05',
    esperaMinutos: 0,
    comentario: 'Documento emitido a partir de la alerta de rendimiento del primer parcial.',
    versionPdf: 1,
  },
  {
    id: 'hist-002',
    orden: 2,
    cargo: 'inspector_general',
    usuario: 'Mgs. Ricardo Palacios',
    accion: 'observado',
    fechaEntrada: '24/10/2026 08:06',
    fechaAccion: '25/10/2026 16:48',
    esperaMinutos: 2022,
    comentario: 'Falta registrar el promedio del primer parcial de Física y la fecha propuesta para la reunión.',
    versionPdf: 1,
  },
  {
    id: 'hist-003',
    orden: 1,
    cargo: 'tutor',
    usuario: 'Lcda. Karina Zambrano',
    accion: 'reenviado',
    fechaEntrada: '25/10/2026 16:48',
    fechaAccion: '26/10/2026 07:30',
    esperaMinutos: 882,
    comentario: 'Se corrigió la tabla de notas y se añadió la fecha de reunión (29/10/2026).',
    versionPdf: 2,
  },
  {
    id: 'hist-004',
    orden: 2,
    cargo: 'inspector_general',
    usuario: 'Mgs. Ricardo Palacios',
    accion: 'aprobado',
    fechaEntrada: '26/10/2026 07:31',
    fechaAccion: '26/10/2026 14:02',
    esperaMinutos: 391,
    comentario: 'Conforme. Pasa a Rectorado.',
    versionPdf: 2,
  },
  {
    id: 'hist-005',
    orden: 3,
    cargo: 'rector',
    usuario: 'Dr. Eduardo Villavicencio',
    accion: 'observado',
    fechaEntrada: '26/10/2026 14:03',
    fechaAccion: '27/10/2026 15:12',
    esperaMinutos: 1509,
    comentario: 'Detallar acciones de refuerzo sugeridas para la familia antes de la citación.',
    versionPdf: 2,
  },
];

export const ESPERA_POR_PASO_0142 = [
  { paso: 'Tutor (emisión)', minutos: 0 },
  { paso: 'Inspector v1', minutos: 2022 },
  { paso: 'Tutor (corrección)', minutos: 882 },
  { paso: 'Inspector v2', minutos: 391 },
  { paso: 'Rector v2', minutos: 1509 },
];

export const NOTAS_0142: NotaMateria[] = [
  { id: 'nota-mat', materia: 'Matemática', docente: 'Ing. Pablo Encalada', p1: 6.2, p2: 5.8, promedio: 6.0, faltas: 3 },
  { id: 'nota-fis', materia: 'Física', docente: 'Mgs. Luis Aguilar', p1: 5.9, p2: 6.4, promedio: 6.15, faltas: 2 },
  { id: 'nota-qui', materia: 'Química', docente: 'Lcda. Marcela Idrovo', p1: 7.4, p2: 7.1, promedio: 7.25, faltas: 1 },
  { id: 'nota-len', materia: 'Lengua y Literatura', docente: 'Lcda. Rosa Encarnación', p1: 8.1, p2: 8.3, promedio: 8.2, faltas: 0 },
  { id: 'nota-ing', materia: 'Inglés', docente: 'Lcda. Paola Ruiz', p1: 7.8, p2: 7.6, promedio: 7.7, faltas: 1 },
  { id: 'nota-his', materia: 'Historia', docente: 'Lcdo. Fabián Torres', p1: 8.4, p2: 8.0, promedio: 8.2, faltas: 0 },
];

export const VERSIONES_0142: VersionItem[] = [
  {
    id: 'ver-2',
    version: 2,
    fecha: '26/10/2026 07:30',
    autor: 'Lcda. Karina Zambrano',
    cambio: 'Se completó el promedio de Física y se fijó la fecha de reunión.',
    hash: 'a91f…c4e2',
    vigente: true,
  },
  {
    id: 'ver-1',
    version: 1,
    fecha: '24/10/2026 08:05',
    autor: 'Lcda. Karina Zambrano',
    cambio: 'Emisión inicial del oficio de alerta.',
    hash: '7be0…19d8',
    vigente: false,
  },
];

export const SEGUIMIENTOS_0142: SeguimientoItem[] = [
  {
    id: 'seg-0156',
    numero: '0156-2026-UEIPP',
    titulo: 'Informe de seguimiento – primera evaluación de mejora',
    estado: 'borrador',
    fecha: '28/10/2026 08:05',
    promedioInicial: 6.98,
    promedioSiguiente: null,
  },
];

export const COLUMNAS_TABLA_EMISOR = [
  { key: 'numero', label: 'N° documento' },
  { key: 'asunto', label: 'Asunto' },
  { key: 'tipo', label: 'Tipo' },
  { key: 'estudiante', label: 'Estudiante' },
  { key: 'curso', label: 'Curso' },
  { key: 'estado', label: 'Estado' },
  { key: 'paso', label: 'Paso actual' },
  { key: 'version', label: 'Versión' },
  { key: 'tramite', label: 'En trámite' },
  { key: 'actualizado', label: 'Actualizado' },
] as const;

export function formatHoras(h: number): string {
  if (h < 1) return '<1 h';
  if (h < 48) return `${h} h`;
  const d = Math.floor(h / 24);
  const r = h % 24;
  return r === 0 ? `${d} d` : `${d} d ${r} h`;
}

export function formatMinutos(m: number): string {
  if (m === 0) return 'Inmediato';
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  const r = m % 60;
  if (h < 24) return r === 0 ? `${h} h` : `${h} h ${r} min`;
  const d = Math.floor(h / 24);
  const hr = h % 24;
  return hr === 0 ? `${d} d` : `${d} d ${hr} h`;
}
