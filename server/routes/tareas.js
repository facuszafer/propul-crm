import { Router } from 'express';
import pool from '../db.js';
import { broadcast } from '../events.js';

const router = Router();

const PRIORIDADES = ['P1', 'P2', 'P3'];
const ESTADOS = ['No iniciada', 'En curso', 'Completada'];
const TIPOS_INTERACCION = ['Llamada', 'Mail', 'Reunión', 'WhatsApp', 'Nota'];

const limpiar = (v) => {
  if (v === undefined || v === null) return null;
  const s = String(v).trim();
  return s === '' ? null : s;
};

function validarTarea(body) {
  const empresa = limpiar(body.empresa);
  if (!empresa) return { error: 'El campo "empresa" es obligatorio.' };

  const prioridad = limpiar(body.prioridad) ?? 'P3';
  if (!PRIORIDADES.includes(prioridad)) {
    return { error: `Prioridad inválida. Valores permitidos: ${PRIORIDADES.join(', ')}` };
  }

  const estado = limpiar(body.estado) ?? 'No iniciada';
  if (!ESTADOS.includes(estado)) {
    return { error: `Estado inválido. Valores permitidos: ${ESTADOS.join(', ')}` };
  }

  const fecha_vencimiento = limpiar(body.fecha_vencimiento);
  if (fecha_vencimiento && !/^\d{4}-\d{2}-\d{2}$/.test(fecha_vencimiento)) {
    return { error: 'fecha_vencimiento debe tener formato YYYY-MM-DD.' };
  }

  return {
    datos: {
      empresa,
      accion: limpiar(body.accion),
      prioridad,
      responsable: limpiar(body.responsable),
      partner: limpiar(body.partner),
      estado,
      detalle: limpiar(body.detalle),
      fecha_vencimiento,
    },
  };
}

router.get('/', async (req, res) => {
  const { rows } = await pool.query(`
    SELECT t.*,
           (SELECT COUNT(*) FROM interacciones i WHERE i.tarea_id = t.id)::int AS interacciones_count
    FROM tareas t
    WHERE t.archivada = FALSE
    ORDER BY t.created_at DESC
  `);
  res.json(rows);
});

router.get('/archivadas', async (req, res) => {
  const { rows } = await pool.query(`
    SELECT t.*,
           (SELECT COUNT(*) FROM interacciones i WHERE i.tarea_id = t.id)::int AS interacciones_count
    FROM tareas t
    WHERE t.archivada = TRUE
    ORDER BY t.archivada_at DESC NULLS LAST, t.updated_at DESC
  `);
  res.json(rows);
});

router.post('/', async (req, res) => {
  const { error, datos } = validarTarea(req.body);
  if (error) return res.status(400).json({ error });

  const { rows } = await pool.query(`
    INSERT INTO tareas (empresa, accion, prioridad, responsable, partner, estado, detalle, fecha_vencimiento)
    VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
    RETURNING *
  `, [datos.empresa, datos.accion, datos.prioridad, datos.responsable, datos.partner, datos.estado, datos.detalle, datos.fecha_vencimiento]);

  broadcast('tareas');
  res.status(201).json(rows[0]);
});

router.put('/:id', async (req, res) => {
  const existing = await pool.query('SELECT * FROM tareas WHERE id = $1', [req.params.id]);
  if (!existing.rows[0]) return res.status(404).json({ error: 'Tarea no encontrada.' });

  const existente = existing.rows[0];
  const { error, datos } = validarTarea({ ...existente, ...req.body });
  if (error) return res.status(400).json({ error });

  const { rows } = await pool.query(`
    UPDATE tareas SET
      empresa = $1, accion = $2, prioridad = $3,
      responsable = $4, partner = $5, estado = $6,
      detalle = $7, fecha_vencimiento = $8,
      updated_at = NOW()
    WHERE id = $9
    RETURNING *
  `, [datos.empresa, datos.accion, datos.prioridad, datos.responsable, datos.partner, datos.estado, datos.detalle, datos.fecha_vencimiento, existente.id]);

  broadcast('tareas');
  res.json(rows[0]);
});

router.delete('/:id', async (req, res) => {
  const result = await pool.query('DELETE FROM tareas WHERE id = $1', [req.params.id]);
  if (result.rowCount === 0) return res.status(404).json({ error: 'Tarea no encontrada.' });
  broadcast('tareas');
  res.json({ ok: true });
});

router.post('/:id/archivar', async (req, res) => {
  const { rows } = await pool.query(
    `UPDATE tareas SET archivada = TRUE, archivada_at = NOW(), updated_at = NOW()
     WHERE id = $1 RETURNING *`,
    [req.params.id]
  );
  if (!rows[0]) return res.status(404).json({ error: 'Tarea no encontrada.' });
  broadcast('tareas');
  res.json(rows[0]);
});

router.post('/:id/desarchivar', async (req, res) => {
  const { rows } = await pool.query(
    `UPDATE tareas SET archivada = FALSE, archivada_at = NULL, updated_at = NOW()
     WHERE id = $1 RETURNING *`,
    [req.params.id]
  );
  if (!rows[0]) return res.status(404).json({ error: 'Tarea no encontrada.' });
  broadcast('tareas');
  res.json(rows[0]);
});

router.get('/:id/interacciones', async (req, res) => {
  const tarea = await pool.query('SELECT id FROM tareas WHERE id = $1', [req.params.id]);
  if (!tarea.rows[0]) return res.status(404).json({ error: 'Tarea no encontrada.' });

  const { rows } = await pool.query(`
    SELECT * FROM interacciones WHERE tarea_id = $1 ORDER BY fecha DESC, id DESC
  `, [tarea.rows[0].id]);
  res.json(rows);
});

router.post('/:id/interacciones', async (req, res) => {
  const tarea = await pool.query('SELECT id FROM tareas WHERE id = $1', [req.params.id]);
  if (!tarea.rows[0]) return res.status(404).json({ error: 'Tarea no encontrada.' });

  const tipo = limpiar(req.body.tipo);
  if (!TIPOS_INTERACCION.includes(tipo)) {
    return res.status(400).json({ error: `Tipo inválido. Valores permitidos: ${TIPOS_INTERACCION.join(', ')}` });
  }

  const fecha = limpiar(req.body.fecha);
  const { rows } = await pool.query(
    `INSERT INTO interacciones (tarea_id, tipo, descripcion, fecha)
     VALUES ($1, $2, $3, COALESCE($4::timestamptz, NOW()))
     RETURNING *`,
    [tarea.rows[0].id, tipo, limpiar(req.body.descripcion), fecha || null]
  );

  broadcast('interacciones');
  res.status(201).json(rows[0]);
});

export default router;
