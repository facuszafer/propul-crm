import { Router } from 'express';
import pool from '../db.js';
import { broadcast } from '../events.js';

const router = Router({ mergeParams: true });

const TIPOS = ['whatsapp', 'mail', 'drive', 'web', 'otro'];

const limpiar = (v) => {
  if (v === undefined || v === null) return null;
  const s = String(v).trim();
  return s === '' ? null : s;
};

function validarLink(body) {
  const etiqueta = limpiar(body.etiqueta);
  if (!etiqueta) return { error: 'El campo "etiqueta" es obligatorio.' };

  const url = limpiar(body.url);
  if (!url) return { error: 'El campo "url" es obligatorio.' };

  const tipo = limpiar(body.tipo) ?? 'otro';
  if (!TIPOS.includes(tipo)) {
    return { error: `Tipo inválido. Valores permitidos: ${TIPOS.join(', ')}` };
  }

  return { datos: { etiqueta, url, tipo } };
}

router.get('/', async (req, res) => {
  const { rows } = await pool.query(
    'SELECT * FROM cliente_links WHERE empresa = $1 ORDER BY created_at DESC',
    [req.params.empresa]
  );
  res.json(rows);
});

router.post('/', async (req, res) => {
  const { error, datos } = validarLink(req.body);
  if (error) return res.status(400).json({ error });

  const { rows } = await pool.query(
    'INSERT INTO cliente_links (empresa, etiqueta, url, tipo) VALUES ($1, $2, $3, $4) RETURNING *',
    [req.params.empresa, datos.etiqueta, datos.url, datos.tipo]
  );

  broadcast('links');
  res.status(201).json(rows[0]);
});

router.put('/:id', async (req, res) => {
  const existing = await pool.query(
    'SELECT * FROM cliente_links WHERE id = $1 AND empresa = $2',
    [req.params.id, req.params.empresa]
  );
  if (!existing.rows[0]) return res.status(404).json({ error: 'Link no encontrado.' });

  const existente = existing.rows[0];
  const { error, datos } = validarLink({ ...existente, ...req.body });
  if (error) return res.status(400).json({ error });

  const { rows } = await pool.query(
    'UPDATE cliente_links SET etiqueta = $1, url = $2, tipo = $3 WHERE id = $4 RETURNING *',
    [datos.etiqueta, datos.url, datos.tipo, existente.id]
  );

  broadcast('links');
  res.json(rows[0]);
});

router.delete('/:id', async (req, res) => {
  const result = await pool.query(
    'DELETE FROM cliente_links WHERE id = $1 AND empresa = $2',
    [req.params.id, req.params.empresa]
  );
  if (result.rowCount === 0) return res.status(404).json({ error: 'Link no encontrado.' });
  broadcast('links');
  res.json({ ok: true });
});

export default router;
