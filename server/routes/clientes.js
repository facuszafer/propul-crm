// ---------------------------------------------------------------------------
// routes/clientes.js — Vista agregada por cliente.
//
// No hay tabla de clientes: un "cliente" es simplemente una empresa que
// aparece en tareas. Este endpoint agrupa y devuelve contadores para la
// vista de tarjetas por cliente.
//
//   GET /api/clientes
// ---------------------------------------------------------------------------

import { Router } from 'express';
import db from '../db.js';

const router = Router();

router.get('/', (req, res) => {
  const clientes = db.prepare(`
    SELECT
      empresa,
      COUNT(*)                                            AS total_tareas,
      SUM(CASE WHEN estado != 'Completada' THEN 1 ELSE 0 END) AS pendientes,
      SUM(CASE WHEN prioridad = 'P1' AND estado != 'Completada' THEN 1 ELSE 0 END) AS p1_pendientes
    FROM tareas
    GROUP BY empresa
    ORDER BY p1_pendientes DESC, pendientes DESC, empresa ASC
  `).all();
  res.json(clientes);
});

export default router;
