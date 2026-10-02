import { Router } from 'express';
import pool from '../db.js';

const router = Router();

router.get('/', async (req, res) => {
  const { rows } = await pool.query(`
    SELECT
      empresa,
      COUNT(*)::int                                                        AS total_tareas,
      SUM(CASE WHEN estado != 'Completada' THEN 1 ELSE 0 END)::int        AS pendientes,
      SUM(CASE WHEN prioridad = 'P1' AND estado != 'Completada' THEN 1 ELSE 0 END)::int AS p1_pendientes
    FROM tareas
    WHERE archivada = FALSE
    GROUP BY empresa
    ORDER BY p1_pendientes DESC, pendientes DESC, empresa ASC
  `);
  res.json(rows);
});

export default router;
