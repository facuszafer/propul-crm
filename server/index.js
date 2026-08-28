// ---------------------------------------------------------------------------
// index.js — Punto de entrada del backend.
//
// Levanta Express en el puerto 3001 y monta las rutas de la API.
// En desarrollo el frontend (Vite, puerto 5173) proxea /api hacia acá.
// ---------------------------------------------------------------------------

import express from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import tareasRouter from './routes/tareas.js';
import clientesRouter from './routes/clientes.js';
import statsRouter from './routes/stats.js';
import dashboardRouter from './routes/dashboard.js';
import archivosRouter from './routes/archivos.js';
import linksRouter from './routes/links.js';
import { sseHandler } from './events.js';
import { initDb } from './db.js';

await initDb();

const app = express();
const PORT = process.env.PORT || 3001;

app.use(express.json());

// Config pública mínima para el frontend (ej: armar URLs absolutas para el
// visor de Google Docs, que necesita una URL pública del archivo).
app.get('/api/config', (req, res) => {
  res.json({ appUrl: process.env.APP_URL || null });
});

// Server-Sent Events: los clientes conectados reciben un aviso cada vez que
// alguien crea/edita/borra algo, para refrescar sin recargar la página.
app.get('/api/events', sseHandler);

app.use('/api/tareas', tareasRouter);
app.use('/api/clientes/:empresa/archivos', archivosRouter);
app.use('/api/clientes/:empresa/links', linksRouter);
app.use('/api/clientes', clientesRouter);
app.use('/api/stats', statsRouter);
app.use('/api/dashboard', dashboardRouter);

// En producción Express también sirve el frontend compilado (client/dist).
// En desarrollo esa carpeta puede no existir: el frontend lo sirve Vite
// (puerto 5173) y proxea /api hacia acá.
const DIST = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'client', 'dist');
if (fs.existsSync(DIST)) {
  app.use(express.static(DIST));
  // Fallback SPA: cualquier GET que no sea /api ni un archivo devuelve index.html.
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api/')) return next();
    res.sendFile(path.join(DIST, 'index.html'));
  });
}

// Cualquier error no manejado en una ruta cae acá y devuelve JSON,
// para que el frontend siempre reciba una respuesta parseable.
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: 'Error interno del servidor.' });
});

app.listen(PORT, () => {
  console.log(`API de Propul CRM escuchando en http://localhost:${PORT}`);
});
