import { Router } from 'express';
import { requireAuth, requireRole } from '../lib/auth.js';
import { supabase } from '../lib/supabase.js';
import { generarBorrador, cerrarPeriodoNomina, exportarBanco, marcarPagados, ErrorNomina, ROLES_NOMINA } from '../lib/nominaServicio.js';

export const nominaRouter = Router();
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// La institución sale SIEMPRE del perfil del token; solo el super_admin la indica (query o body).
function institucionDe(req) {
  if (req.profile.rol === 'super_admin') {
    const inst = req.body?.institucionId || req.query?.institucionId;
    if (!UUID.test(String(inst || ''))) throw new ErrorNomina('institucion', 'Indica institucionId (uuid) del plantel.', 400);
    return inst;
  }
  const pedida = req.body?.institucionId || req.query?.institucionId;
  if (pedida && pedida !== req.profile.institucion_id) throw new ErrorNomina('institucion', 'Solo puedes gestionar la nómina de tu propia institución.', 403);
  if (!req.profile.institucion_id) throw new ErrorNomina('institucion', 'Tu usuario no está asignado a una institución.', 403);
  return req.profile.institucion_id;
}

const manejar = (fn) => async (req, res) => {
  try { await fn(req, res); } catch (err) {
    if (err instanceof ErrorNomina) return res.status(err.estado).json({ error: err.message, codigo: err.codigo, ...err.extra });
    console.error('[nomina]', err.message);
    res.status(500).json({ error: 'Error en nómina: ' + err.message });
  }
};

// POST /nomina/generar  { periodo: 'AAAA-MM', provisionar_decimos?, acumula_fondos_reserva? }  → calcula y guarda el BORRADOR de roles
nominaRouter.post('/generar', requireAuth, requireRole(...ROLES_NOMINA), manejar(async (req, res) => {
  const { periodo, provisionar_decimos, acumula_fondos_reserva } = req.body || {};
  res.json(await generarBorrador({ db: supabase, institucionId: institucionDe(req), periodo, opciones: { provisionar_decimos: !!provisionar_decimos, acumula_fondos_reserva: !!acumula_fondos_reserva } }));
}));

// POST /nomina/cerrar  { periodo }  → crea el asiento cuadrado y cierra el período, de forma atómica
nominaRouter.post('/cerrar', requireAuth, requireRole(...ROLES_NOMINA), manejar(async (req, res) => {
  res.json(await cerrarPeriodoNomina({ db: supabase, institucionId: institucionDe(req), periodo: req.body?.periodo, userId: req.user.id }));
}));

// GET /nomina/banco?periodo=AAAA-MM  → { filename, csv, filas, total, omitidos } (solo con el período cerrado)
nominaRouter.get('/banco', requireAuth, requireRole(...ROLES_NOMINA), manejar(async (req, res) => {
  res.json(await exportarBanco({ db: supabase, institucionId: institucionDe(req), periodo: req.query?.periodo }));
}));

// POST /nomina/pagado  { periodo }  → marca como pagados los roles pendientes (solo con el período cerrado)
nominaRouter.post('/pagado', requireAuth, requireRole(...ROLES_NOMINA), manejar(async (req, res) => {
  res.json(await marcarPagados({ db: supabase, institucionId: institucionDe(req), periodo: req.body?.periodo }));
}));
