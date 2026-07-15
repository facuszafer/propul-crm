// ---------------------------------------------------------------------------
// index.js — Punto de entrada del backend.
//
// Levanta Express en el puerto 3001 y monta las rutas de la API.
// En desarrollo el frontend (Vite, puerto 5173) proxea /api hacia acá.
// ---------------------------------------------------------------------------

import express from 'express';
import tareasRouter from './routes/tareas.js';
import clientesRouter from './routes/clientes.js';
import statsRouter from './routes/stats.js';

const app = express();
const PORT = process.env.PORT || 3001;

app.use(express.json());

app.use('/api/tareas', tareasRouter);
app.use('/api/clientes', clientesRouter);
app.use('/api/stats', statsRouter);

// Cualquier error no manejado en una ruta cae acá y devuelve JSON,
// para que el frontend siempre reciba una respuesta parseable.
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: 'Error interno del servidor.' });
});

app.listen(PORT, () => {
  console.log(`API de Propul CRM escuchando en http://localhost:${PORT}`);
});
