import { Router } from 'express';
import multer from 'multer';
import pool from '../db.js';
import { broadcast } from '../events.js';

const router = Router({ mergeParams: true });

const LIMITE_BYTES = 20 * 1024 * 1024;
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: LIMITE_BYTES } });

const MIME_PPT = [
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
];
const MIME_WORD = [
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
];

function inferirTipo(mimeType, nombreArchivo = '') {
  const ext = nombreArchivo.split('.').pop()?.toLowerCase();
  if (mimeType?.startsWith('image/')) return 'image';
  if (mimeType?.startsWith('video/')) return 'video';
  if (mimeType === 'application/pdf' || ext === 'pdf') return 'pdf';
  if (MIME_PPT.includes(mimeType) || ext === 'ppt' || ext === 'pptx') return 'ppt';
  if (MIME_WORD.includes(mimeType) || ext === 'doc' || ext === 'docx') return 'word';
  return 'document';
}

const COLUMNAS_LISTADO = 'id, empresa, nombre_archivo, tipo, mime_type, tamanio, created_at';

const runUpload = (req, res) => new Promise((resolve, reject) => {
  upload.single('archivo')(req, res, (err) => err ? reject(err) : resolve());
});

router.get('/', async (req, res) => {
  const { rows } = await pool.query(
    `SELECT ${COLUMNAS_LISTADO} FROM cliente_archivos WHERE empresa = $1 ORDER BY created_at DESC`,
    [req.params.empresa]
  );
  res.json(rows);
});

router.post('/', async (req, res) => {
  try {
    await runUpload(req, res);
  } catch (err) {
    if (err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE') {
      return res.status(413).json({ error: 'El archivo supera el límite de 20MB.' });
    }
    return res.status(400).json({ error: err.message });
  }

  if (!req.file) return res.status(400).json({ error: 'No se recibió ningún archivo.' });

  const empresa = req.params.empresa;
  const tipo = inferirTipo(req.file.mimetype, req.file.originalname);
  const mimeType = tipo === 'pdf' ? 'application/pdf' : req.file.mimetype;
  const datos = req.file.buffer.toString('base64');

  const { rows } = await pool.query(
    `INSERT INTO cliente_archivos (empresa, nombre_archivo, tipo, mime_type, tamanio, datos)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING ${COLUMNAS_LISTADO}`,
    [empresa, req.file.originalname, tipo, mimeType, req.file.size, datos]
  );

  broadcast('archivos');
  res.status(201).json(rows[0]);
});

router.get('/:id', async (req, res) => {
  const { rows } = await pool.query(
    'SELECT * FROM cliente_archivos WHERE id = $1 AND empresa = $2',
    [req.params.id, req.params.empresa]
  );
  if (!rows[0]) return res.status(404).json({ error: 'Archivo no encontrado.' });

  const archivo = rows[0];
  const buffer = Buffer.from(archivo.datos, 'base64');
  const disposicion = req.query.inline === 'true' ? 'inline' : 'attachment';
  const mimeType = archivo.tipo === 'pdf' ? 'application/pdf' : archivo.mime_type;
  res.set('Content-Type', mimeType || 'application/octet-stream');
  res.set('Content-Disposition', `${disposicion}; filename="${encodeURIComponent(archivo.nombre_archivo)}"`);
  res.send(buffer);
});

router.delete('/:id', async (req, res) => {
  const result = await pool.query(
    'DELETE FROM cliente_archivos WHERE id = $1 AND empresa = $2',
    [req.params.id, req.params.empresa]
  );
  if (result.rowCount === 0) return res.status(404).json({ error: 'Archivo no encontrado.' });
  broadcast('archivos');
  res.json({ ok: true });
});

export default router;
