// ---------------------------------------------------------------------------
// routes/dashboard.js — Datos agregados para la vista Dashboard, en una sola
// llamada (evita que el frontend dispare un fetch por sección).
//
//   GET /api/dashboard
// ---------------------------------------------------------------------------

import { Router } from 'express';
import db from '../db.js';

const router = Router();

router.get('/', (req, res) => {
  // Vencidas o por vencer: no completadas, con fecha, dentro de los
  // próximos 7 días (incluye las que ya vencieron, porque su fecha es
  // menor a la de hoy). Se ordenan por fecha (más urgente primero) y,
  // a igual fecha, por prioridad.
  const todasUrgentes = db.prepare(`
    SELECT * FROM tareas
    WHERE estado != 'Completada'
      AND fecha_vencimiento IS NOT NULL
      AND fecha_vencimiento <= date('now', 'localtime', '+7 days')
    ORDER BY fecha_vencimiento ASC,
             CASE prioridad WHEN 'P1' THEN 0 WHEN 'P2' THEN 1 ELSE 2 END ASC
  `).all();

  const cargaPorResponsable = db.prepare(`
    SELECT COALESCE(responsable, 'Sin asignar') AS responsable, COUNT(*) AS cantidad
    FROM tareas
    WHERE estado != 'Completada'
    GROUP BY COALESCE(responsable, 'Sin asignar')
    ORDER BY cantidad DESC
  `).all();

  const actividadReciente = db.prepare(`
    SELECT i.id, i.tipo, i.descripcion, i.fecha, t.empresa, t.id AS tarea_id
    FROM interacciones i
    JOIN tareas t ON t.id = i.tarea_id
    ORDER BY i.fecha DESC, i.id DESC
    LIMIT 8
  `).all();

  const p1SinFecha = db.prepare(`
    SELECT * FROM tareas
    WHERE prioridad = 'P1' AND estado != 'Completada' AND fecha_vencimiento IS NULL
    ORDER BY created_at DESC
  `).all();

  res.json({
    tareasUrgentes: todasUrgentes.slice(0, 5),
    totalUrgentes: todasUrgentes.length,
    cargaPorResponsable,
    actividadReciente,
    p1SinFecha,
  });
});

export default router;
