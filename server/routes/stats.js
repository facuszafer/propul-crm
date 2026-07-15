// ---------------------------------------------------------------------------
// routes/stats.js — Contadores en vivo para el header.
//
//   GET /api/stats
// ---------------------------------------------------------------------------

import { Router } from 'express';
import db from '../db.js';

const router = Router();

router.get('/', (req, res) => {
  const stats = db.prepare(`
    SELECT
      COUNT(*)                                                 AS total,
      COUNT(DISTINCT empresa)                                  AS clientes,
      SUM(CASE WHEN prioridad = 'P1' AND estado != 'Completada' THEN 1 ELSE 0 END) AS p1_pendientes,
      SUM(CASE WHEN estado = 'En curso'   THEN 1 ELSE 0 END)   AS en_curso,
      SUM(CASE WHEN estado = 'Completada' THEN 1 ELSE 0 END)   AS completadas,
      SUM(CASE WHEN fecha_vencimiento IS NOT NULL
                AND fecha_vencimiento < date('now', 'localtime')
                AND estado != 'Completada' THEN 1 ELSE 0 END)  AS vencidas
    FROM tareas
  `).get();

  // Con la tabla vacía los SUM devuelven NULL; normalizamos a 0.
  for (const k of Object.keys(stats)) stats[k] = stats[k] ?? 0;
  res.json(stats);
});

export default router;
