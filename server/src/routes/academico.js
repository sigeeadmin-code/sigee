import { Router } from 'express';
import { requireAuth, requireRole } from '../lib/auth.js';
import { supabase } from '../lib/supabase.js';
import { cerrarPeriodo, ErrorCierre, ROLES_CIERRE } from '../lib/cerrarPeriodo.js';

export const academicoRouter = Router();
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// POST /academico/cerrar-periodo   body: { institucionId?, periodoId, tipo: 'trimestre_t1'|'trimestre_t2'|'trimestre_t3'|'anual' }
// Solo super_admin, admin_plantel y secretario. La institución sale SIEMPRE del perfil del token (un admin de plantel no puede
// cerrar el período de otro colegio); solo el super_admin la indica en el cuerpo.
academicoRouter.post('/cerrar-periodo', requireAuth, requireRole(...ROLES_CIERRE), async (req, res) => {
  const { institucionId: instBody, periodoId, tipo } = req.body || {};
  if (!UUID.test(String(periodoId || ''))) return res.status(400).json({ error: 'Falta periodoId (uuid).' });
  let institucionId = req.profile.institucion_id;
  if (req.profile.rol === 'super_admin') {
    if (!UUID.test(String(instBody || ''))) return res.status(400).json({ error: 'Indica institucionId (uuid) del plantel a cerrar.' });
    institucionId = instBody;
  } else if (instBody && instBody !== institucionId) {
    return res.status(403).json({ error: 'Solo puedes cerrar períodos de tu propia institución.' });
  }
  if (!institucionId) return res.status(403).json({ error: 'Tu usuario no está asignado a una institución.' });
  try {
    const r = await cerrarPeriodo({ db: supabase, institucionId, periodoId, tipo, userId: req.user.id });
    res.status(200).json(r);
  } catch (err) {
    if (err instanceof ErrorCierre) return res.status(err.codigo === 'periodo' ? 404 : 422).json({ error: err.message, codigo: err.codigo });
    console.error('[academico] fallo al cerrar período:', err.message);
    res.status(500).json({ error: 'No se pudo cerrar el período: ' + err.message });
  }
});
