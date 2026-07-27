// ---------------------------------------------------------------------------
// routes/links.js — Links rápidos por cliente (Drive, WhatsApp, mail, etc.)
// para compartir por mail o WhatsApp.
//
// Endpoints (montado en /api/clientes/:empresa/links):
//   GET    /       → listar links del cliente
//   POST   /       → crear link { etiqueta, url, tipo }
//   PUT    /:id    → editar link
//   DELETE /:id    → eliminar link
// ---------------------------------------------------------------------------

import { Router } from 'express';
import db from '../db.js';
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

router.get('/', (req, res) => {
  const links = db.prepare(`
    SELECT * FROM cliente_links WHERE empresa = ? ORDER BY created_at DESC
  `).all(req.params.empresa);
  res.json(links);
});

router.post('/', (req, res) => {
  const { error, datos } = validarLink(req.body);
  if (error) return res.status(400).json({ error });

  const info = db.prepare(`
    INSERT INTO cliente_links (empresa, etiqueta, url, tipo) VALUES (?, ?, ?, ?)
  `).run(req.params.empresa, datos.etiqueta, datos.url, datos.tipo);

  const link = db.prepare('SELECT * FROM cliente_links WHERE id = ?').get(info.lastInsertRowid);
  broadcast('links');
  res.status(201).json(link);
});

router.put('/:id', (req, res) => {
  const existente = db.prepare('SELECT * FROM cliente_links WHERE id = ? AND empresa = ?')
    .get(req.params.id, req.params.empresa);
  if (!existente) return res.status(404).json({ error: 'Link no encontrado.' });

  const { error, datos } = validarLink({ ...existente, ...req.body });
  if (error) return res.status(400).json({ error });

  db.prepare(`
    UPDATE cliente_links SET etiqueta = ?, url = ?, tipo = ? WHERE id = ?
  `).run(datos.etiqueta, datos.url, datos.tipo, existente.id);

  const link = db.prepare('SELECT * FROM cliente_links WHERE id = ?').get(existente.id);
  broadcast('links');
  res.json(link);
});

router.delete('/:id', (req, res) => {
  const info = db.prepare(`
    DELETE FROM cliente_links WHERE id = ? AND empresa = ?
  `).run(req.params.id, req.params.empresa);
  if (info.changes === 0) return res.status(404).json({ error: 'Link no encontrado.' });
  broadcast('links');
  res.json({ ok: true });
});

export default router;
