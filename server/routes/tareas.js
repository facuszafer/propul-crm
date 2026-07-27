// ---------------------------------------------------------------------------
// routes/tareas.js — CRUD de tareas + historial de interacciones anidado.
//
// Endpoints:
//   GET    /api/tareas                       → todas las tareas
//   POST   /api/tareas                       → crear tarea
//   PUT    /api/tareas/:id                   → editar tarea
//   DELETE /api/tareas/:id                   → borrar tarea (y su historial)
//   GET    /api/tareas/:id/interacciones     → historial de una tarea
//   POST   /api/tareas/:id/interacciones     → agregar interacción
// ---------------------------------------------------------------------------

import { Router } from 'express';
import db from '../db.js';
import { broadcast } from '../events.js';

const router = Router();

// Valores permitidos — la validación acá evita que un typo del frontend
// (o un curl a mano) meta datos inconsistentes en la base.
const PRIORIDADES = ['P1', 'P2', 'P3'];
const ESTADOS = ['No iniciada', 'En curso', 'Completada'];
const TIPOS_INTERACCION = ['Llamada', 'Mail', 'Reunión', 'WhatsApp', 'Nota'];

// Convierte '' en null y recorta espacios; el frontend manda strings vacíos
// en los campos opcionales que quedaron sin completar.
const limpiar = (v) => {
  if (v === undefined || v === null) return null;
  const s = String(v).trim();
  return s === '' ? null : s;
};

// Valida el body de crear/editar. Devuelve { error } o { datos } normalizados.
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

// --- Tareas ---------------------------------------------------------------

router.get('/', (req, res) => {
  // Incluimos cuántas interacciones tiene cada tarea, para mostrar un
  // contador en la UI sin pedir el historial completo de todas.
  const tareas = db.prepare(`
    SELECT t.*,
           (SELECT COUNT(*) FROM interacciones i WHERE i.tarea_id = t.id) AS interacciones_count
    FROM tareas t
    ORDER BY t.created_at DESC
  `).all();
  res.json(tareas);
});

router.post('/', (req, res) => {
  const { error, datos } = validarTarea(req.body);
  if (error) return res.status(400).json({ error });

  const info = db.prepare(`
    INSERT INTO tareas (empresa, accion, prioridad, responsable, partner, estado, detalle, fecha_vencimiento)
    VALUES (@empresa, @accion, @prioridad, @responsable, @partner, @estado, @detalle, @fecha_vencimiento)
  `).run(datos);

  const tarea = db.prepare('SELECT * FROM tareas WHERE id = ?').get(info.lastInsertRowid);
  broadcast('tareas');
  res.status(201).json(tarea);
});

router.put('/:id', (req, res) => {
  const existente = db.prepare('SELECT * FROM tareas WHERE id = ?').get(req.params.id);
  if (!existente) return res.status(404).json({ error: 'Tarea no encontrada.' });

  // Merge: lo que no venga en el body conserva su valor actual. Así el
  // botón de "avanzar estado" puede mandar solo { estado } sin pisar el resto.
  const { error, datos } = validarTarea({ ...existente, ...req.body });
  if (error) return res.status(400).json({ error });

  db.prepare(`
    UPDATE tareas SET
      empresa = @empresa, accion = @accion, prioridad = @prioridad,
      responsable = @responsable, partner = @partner, estado = @estado,
      detalle = @detalle, fecha_vencimiento = @fecha_vencimiento,
      updated_at = datetime('now')
    WHERE id = @id
  `).run({ ...datos, id: existente.id });

  const tarea = db.prepare('SELECT * FROM tareas WHERE id = ?').get(existente.id);
  broadcast('tareas');
  res.json(tarea);
});

router.delete('/:id', (req, res) => {
  const info = db.prepare('DELETE FROM tareas WHERE id = ?').run(req.params.id);
  if (info.changes === 0) return res.status(404).json({ error: 'Tarea no encontrada.' });
  broadcast('tareas');
  res.json({ ok: true });
});

// --- Interacciones (historial por tarea) -----------------------------------

router.get('/:id/interacciones', (req, res) => {
  const tarea = db.prepare('SELECT id FROM tareas WHERE id = ?').get(req.params.id);
  if (!tarea) return res.status(404).json({ error: 'Tarea no encontrada.' });

  const interacciones = db.prepare(`
    SELECT * FROM interacciones WHERE tarea_id = ? ORDER BY fecha DESC, id DESC
  `).all(tarea.id);
  res.json(interacciones);
});

router.post('/:id/interacciones', (req, res) => {
  const tarea = db.prepare('SELECT id FROM tareas WHERE id = ?').get(req.params.id);
  if (!tarea) return res.status(404).json({ error: 'Tarea no encontrada.' });

  const tipo = limpiar(req.body.tipo);
  if (!TIPOS_INTERACCION.includes(tipo)) {
    return res.status(400).json({ error: `Tipo inválido. Valores permitidos: ${TIPOS_INTERACCION.join(', ')}` });
  }

  const fecha = limpiar(req.body.fecha); // opcional: si no viene, usa el default (ahora)
  const info = fecha
    ? db.prepare('INSERT INTO interacciones (tarea_id, tipo, descripcion, fecha) VALUES (?, ?, ?, ?)')
        .run(tarea.id, tipo, limpiar(req.body.descripcion), fecha)
    : db.prepare('INSERT INTO interacciones (tarea_id, tipo, descripcion) VALUES (?, ?, ?)')
        .run(tarea.id, tipo, limpiar(req.body.descripcion));

  const interaccion = db.prepare('SELECT * FROM interacciones WHERE id = ?').get(info.lastInsertRowid);
  broadcast('interacciones');
  res.status(201).json(interaccion);
});

export default router;
