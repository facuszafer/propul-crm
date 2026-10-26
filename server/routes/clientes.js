// ---------------------------------------------------------------------------
// clientes.js — Pipeline comercial: etapa de cada cliente + checklist.
//
// Un cliente está en una sola etapa a la vez. El pipeline se arma a mano:
// una empresa entra solo cuando alguien la agrega a una columna (aunque ya
// tenga tareas, no aparece sola).
// ---------------------------------------------------------------------------

import { Router } from 'express';
import pool from '../db.js';
import { broadcast } from '../events.js';

const router = Router();

export const ETAPAS = ['prospeccion', 'contactar', 'por_enviar', 'presentadas', 'activas', 'networking'];
const SUBETAPAS = ['presupuesto', 'campana'];

const limpiar = (v) => {
  if (v === undefined || v === null) return null;
  const s = String(v).trim();
  return s === '' ? null : s;
};

// Valida etapa/subetapa. Presentadas siempre lleva subetapa (por defecto
// presupuesto); las demás etapas no la usan.
function validarEtapa(etapa, subetapa) {
  if (!ETAPAS.includes(etapa)) return { error: `Etapa inválida. Valores permitidos: ${ETAPAS.join(', ')}` };
  if (etapa !== 'presentadas') return { etapa, subetapa: null };
  const sub = subetapa ?? 'presupuesto';
  if (!SUBETAPAS.includes(sub)) return { error: `Subetapa inválida. Valores permitidos: ${SUBETAPAS.join(', ')}` };
  return { etapa, subetapa: sub };
}

// Lista de clientes con su etapa y el avance del checklist.
router.get('/', async (req, res) => {
  const { rows } = await pool.query(`
    SELECT c.*,
           COALESCE(ch.total, 0)::int  AS checklist_total,
           COALESCE(ch.hechos, 0)::int AS checklist_hechos
    FROM clientes c
    LEFT JOIN (
      SELECT empresa, COUNT(*) AS total, SUM(CASE WHEN hecho THEN 1 ELSE 0 END) AS hechos
      FROM cliente_checklist GROUP BY empresa
    ) ch ON ch.empresa = c.empresa
    ORDER BY c.updated_at DESC
  `);
  res.json(rows);
});

router.post('/', async (req, res) => {
  const empresa = limpiar(req.body.empresa);
  if (!empresa) return res.status(400).json({ error: 'El nombre de la empresa es obligatorio.' });
  const v = validarEtapa(limpiar(req.body.etapa) ?? 'contactar', limpiar(req.body.subetapa));
  if (v.error) return res.status(400).json({ error: v.error });

  const { rows } = await pool.query(
    `INSERT INTO clientes (empresa, etapa, subetapa) VALUES ($1, $2, $3)
     ON CONFLICT (empresa) DO NOTHING
     RETURNING *`,
    [empresa, v.etapa, v.subetapa]
  );
  if (!rows[0]) return res.status(409).json({ error: `${empresa} ya está en el pipeline.` });

  broadcast('clientes');
  res.status(201).json(rows[0]);
});

// Mover de etapa (drag & drop o selector del drawer).
router.put('/:empresa', async (req, res) => {
  const v = validarEtapa(limpiar(req.body.etapa), limpiar(req.body.subetapa));
  if (v.error) return res.status(400).json({ error: v.error });

  const { rows } = await pool.query(
    `UPDATE clientes SET etapa = $1, subetapa = $2, updated_at = NOW()
     WHERE empresa = $3 RETURNING *`,
    [v.etapa, v.subetapa, req.params.empresa]
  );
  if (!rows[0]) return res.status(404).json({ error: 'Cliente no encontrado.' });

  broadcast('clientes');
  res.json(rows[0]);
});

// --- Checklist -------------------------------------------------------------

router.get('/:empresa/checklist', async (req, res) => {
  const { rows } = await pool.query(
    'SELECT * FROM cliente_checklist WHERE empresa = $1 ORDER BY orden, id',
    [req.params.empresa]
  );
  res.json(rows);
});

router.post('/:empresa/checklist', async (req, res) => {
  const texto = limpiar(req.body.texto);
  if (!texto) return res.status(400).json({ error: 'Escribí qué hay que tener.' });

  const { rows } = await pool.query(
    `INSERT INTO cliente_checklist (empresa, texto, orden)
     VALUES ($1, $2, (SELECT COALESCE(MAX(orden), 0) + 1 FROM cliente_checklist WHERE empresa = $1))
     RETURNING *`,
    [req.params.empresa, texto]
  );
  broadcast('clientes');
  res.status(201).json(rows[0]);
});

router.put('/:empresa/checklist/:id', async (req, res) => {
  const existente = await pool.query(
    'SELECT * FROM cliente_checklist WHERE id = $1 AND empresa = $2',
    [req.params.id, req.params.empresa]
  );
  const item = existente.rows[0];
  if (!item) return res.status(404).json({ error: 'Ítem no encontrado.' });

  const texto = req.body.texto !== undefined ? limpiar(req.body.texto) : item.texto;
  if (!texto) return res.status(400).json({ error: 'El ítem no puede quedar vacío.' });
  const hecho = req.body.hecho !== undefined ? Boolean(req.body.hecho) : item.hecho;

  const { rows } = await pool.query(
    'UPDATE cliente_checklist SET texto = $1, hecho = $2 WHERE id = $3 RETURNING *',
    [texto, hecho, item.id]
  );
  broadcast('clientes');
  res.json(rows[0]);
});

router.delete('/:empresa/checklist/:id', async (req, res) => {
  const result = await pool.query(
    'DELETE FROM cliente_checklist WHERE id = $1 AND empresa = $2',
    [req.params.id, req.params.empresa]
  );
  if (result.rowCount === 0) return res.status(404).json({ error: 'Ítem no encontrado.' });
  broadcast('clientes');
  res.json({ ok: true });
});

export default router;
