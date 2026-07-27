// ---------------------------------------------------------------------------
// routes/archivos.js — Archivos adjuntos por cliente (fotos, videos, PDFs,
// documentos). Se guardan como base64 en SQLite (columna BLOB), sin tocar
// disco, vía multer con memoryStorage.
//
// Endpoints (montado en /api/clientes/:empresa/archivos):
//   POST   /                 → subir archivo (multipart/form-data, campo "archivo")
//   GET    /                 → listar archivos del cliente (sin el campo "datos")
//   GET    /:id?inline=true   → previsualizar el archivo (Content-Disposition: inline)
//   GET    /:id               → descargar el archivo (Content-Disposition: attachment)
//   DELETE /:id               → eliminar archivo
// ---------------------------------------------------------------------------

import { Router } from 'express';
import multer from 'multer';
import db from '../db.js';
import { broadcast } from '../events.js';

const router = Router({ mergeParams: true });

const LIMITE_BYTES = 20 * 1024 * 1024; // 20MB
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: LIMITE_BYTES } });

const MIME_PPT = [
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
];
const MIME_WORD = [
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
];

// Deduce el "tipo" simplificado (image | video | pdf | ppt | word | document) a
// partir del mime type (con fallback a la extensión, porque algunos navegadores
// mandan mimetypes genéricos), para poder elegir el ícono/preview correcto en
// el frontend sin tener que parsear el mime ahí.
function inferirTipo(mimeType, nombreArchivo = '') {
  const ext = nombreArchivo.split('.').pop()?.toLowerCase();
  if (mimeType?.startsWith('image/')) return 'image';
  if (mimeType?.startsWith('video/')) return 'video';
  if (mimeType === 'application/pdf' || ext === 'pdf') return 'pdf';
  if (MIME_PPT.includes(mimeType) || ext === 'ppt' || ext === 'pptx') return 'ppt';
  if (MIME_WORD.includes(mimeType) || ext === 'doc' || ext === 'docx') return 'word';
  return 'document';
}

// Columnas de listado: todo menos "datos", para no mandar los archivos
// completos en una respuesta de listado.
const COLUMNAS_LISTADO = 'id, empresa, nombre_archivo, tipo, mime_type, tamanio, created_at';

router.get('/', (req, res) => {
  const archivos = db.prepare(`
    SELECT ${COLUMNAS_LISTADO} FROM cliente_archivos WHERE empresa = ? ORDER BY created_at DESC
  `).all(req.params.empresa);
  res.json(archivos);
});

router.post('/', (req, res) => {
  upload.single('archivo')(req, res, (err) => {
    if (err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE') {
      return res.status(413).json({ error: 'El archivo supera el límite de 20MB.' });
    }
    if (err) return res.status(400).json({ error: err.message });

    if (!req.file) return res.status(400).json({ error: 'No se recibió ningún archivo.' });

    const empresa = req.params.empresa;
    const tipo = inferirTipo(req.file.mimetype, req.file.originalname);
    // El mimetype que manda el navegador/dispositivo no siempre es confiable
    // (algunos mandan application/octet-stream para PDFs). Si ya inferimos
    // que es un PDF por la extensión, forzamos el mime_type canónico para
    // que el navegador lo pueda previsualizar inline sin importar el origen.
    const mimeType = tipo === 'pdf' ? 'application/pdf' : req.file.mimetype;
    const datos = req.file.buffer.toString('base64');

    const info = db.prepare(`
      INSERT INTO cliente_archivos (empresa, nombre_archivo, tipo, mime_type, tamanio, datos)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(empresa, req.file.originalname, tipo, mimeType, req.file.size, datos);

    const archivo = db.prepare(`SELECT ${COLUMNAS_LISTADO} FROM cliente_archivos WHERE id = ?`).get(info.lastInsertRowid);
    broadcast('archivos');
    res.status(201).json(archivo);
  });
});

router.get('/:id', (req, res) => {
  const archivo = db.prepare(`
    SELECT * FROM cliente_archivos WHERE id = ? AND empresa = ?
  `).get(req.params.id, req.params.empresa);
  if (!archivo) return res.status(404).json({ error: 'Archivo no encontrado.' });

  const buffer = Buffer.from(archivo.datos, 'base64');
  const disposicion = req.query.inline === 'true' ? 'inline' : 'attachment';
  // Fallback también acá (no solo al subir) para los PDFs que ya quedaron
  // guardados con un mime_type incorrecto antes de este fix.
  const mimeType = archivo.tipo === 'pdf' ? 'application/pdf' : archivo.mime_type;
  res.set('Content-Type', mimeType || 'application/octet-stream');
  res.set('Content-Disposition', `${disposicion}; filename="${encodeURIComponent(archivo.nombre_archivo)}"`);
  res.send(buffer);
});

router.delete('/:id', (req, res) => {
  const info = db.prepare(`
    DELETE FROM cliente_archivos WHERE id = ? AND empresa = ?
  `).run(req.params.id, req.params.empresa);
  if (info.changes === 0) return res.status(404).json({ error: 'Archivo no encontrado.' });
  broadcast('archivos');
  res.json({ ok: true });
});

export default router;
