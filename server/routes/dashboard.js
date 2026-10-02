import { Router } from 'express';
import pool from '../db.js';

const router = Router();

router.get('/', async (req, res) => {
  const [urgentes, carga, actividad, p1SinFecha] = await Promise.all([
    pool.query(`
      SELECT * FROM tareas
      WHERE archivada = FALSE
        AND estado != 'Completada'
        AND fecha_vencimiento IS NOT NULL
        AND fecha_vencimiento::date <= CURRENT_DATE + INTERVAL '7 days'
      ORDER BY fecha_vencimiento ASC,
               CASE prioridad WHEN 'P1' THEN 0 WHEN 'P2' THEN 1 ELSE 2 END ASC
    `),
    pool.query(`
      SELECT COALESCE(responsable, 'Sin asignar') AS responsable, COUNT(*)::int AS cantidad
      FROM tareas
      WHERE archivada = FALSE AND estado != 'Completada'
      GROUP BY COALESCE(responsable, 'Sin asignar')
      ORDER BY cantidad DESC
    `),
    pool.query(`
      SELECT i.id, i.tipo, i.descripcion, i.fecha, t.empresa, t.id AS tarea_id
      FROM interacciones i
      JOIN tareas t ON t.id = i.tarea_id
      WHERE t.archivada = FALSE
      ORDER BY i.fecha DESC, i.id DESC
      LIMIT 8
    `),
    pool.query(`
      SELECT * FROM tareas
      WHERE archivada = FALSE
        AND prioridad = 'P1' AND estado != 'Completada' AND fecha_vencimiento IS NULL
      ORDER BY created_at DESC
    `),
  ]);

  const todasUrgentes = urgentes.rows;
  res.json({
    tareasUrgentes: todasUrgentes.slice(0, 5),
    totalUrgentes: todasUrgentes.length,
    cargaPorResponsable: carga.rows,
    actividadReciente: actividad.rows,
    p1SinFecha: p1SinFecha.rows,
  });
});

export default router;
