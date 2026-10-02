import { Router } from 'express';
import pool from '../db.js';

const router = Router();

router.get('/', async (req, res) => {
  const { rows } = await pool.query(`
    SELECT
      COUNT(*)::int                                                                     AS total,
      COUNT(DISTINCT empresa)::int                                                      AS clientes,
      COALESCE(SUM(CASE WHEN prioridad = 'P1' AND estado != 'Completada' THEN 1 ELSE 0 END)::int, 0) AS p1_pendientes,
      COALESCE(SUM(CASE WHEN estado = 'En curso'   THEN 1 ELSE 0 END)::int, 0)         AS en_curso,
      COALESCE(SUM(CASE WHEN estado = 'Completada' THEN 1 ELSE 0 END)::int, 0)         AS completadas,
      COALESCE(SUM(CASE WHEN fecha_vencimiento IS NOT NULL
                         AND fecha_vencimiento::date < CURRENT_DATE
                         AND estado != 'Completada' THEN 1 ELSE 0 END)::int, 0)        AS vencidas
    FROM tareas
    WHERE archivada = FALSE
  `);
  res.json(rows[0]);
});

export default router;
