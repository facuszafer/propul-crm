// ---------------------------------------------------------------------------
// db.js — Conexión a SQLite y creación del esquema.
//
// Usamos better-sqlite3 porque es síncrono y simple: cada query es una
// función normal, sin callbacks ni promesas. La base es un único archivo
// en data/propul.db — hacer backup es literalmente copiar ese archivo.
// ---------------------------------------------------------------------------

import Database from 'better-sqlite3';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

// Ruta absoluta a data/propul.db, independiente de desde dónde se ejecute.
// En producción DATA_DIR apunta al disco persistente del hosting (ej: /data
// en Railway/Render); sin la variable, usa data/ del repo como siempre.
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, '..', 'data');
const DB_PATH = path.join(DATA_DIR, 'propul.db');

fs.mkdirSync(DATA_DIR, { recursive: true });

export const db = new Database(DB_PATH);

// WAL mejora la concurrencia (varias lecturas mientras alguien escribe),
// y foreign_keys hace que las FK realmente se cumplan (SQLite las ignora
// por defecto).
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

// --- Esquema -----------------------------------------------------------
// Se crea solo si no existe, así que es seguro correr esto en cada arranque.

db.exec(`
  -- La unidad central del CRM: una acción comercial sobre un cliente.
  -- Un mismo cliente (empresa) puede tener varias tareas activas a la vez.
  CREATE TABLE IF NOT EXISTS tareas (
    id                INTEGER PRIMARY KEY AUTOINCREMENT,
    empresa           TEXT NOT NULL,
    accion            TEXT,              -- Envío de propuesta, Llamar/Reunión, etc. NULL = sin definir
    prioridad         TEXT NOT NULL DEFAULT 'P3',   -- P1 | P2 | P3
    responsable       TEXT,              -- persona del equipo
    partner           TEXT,              -- ej: Propul, NE3, Ideas Nuevas/Guille
    estado            TEXT NOT NULL DEFAULT 'No iniciada', -- No iniciada | En curso | Completada
    detalle           TEXT,              -- notas libres
    fecha_vencimiento TEXT,              -- ISO yyyy-mm-dd, nullable (no existe en el Excel)
    created_at        TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at        TEXT NOT NULL DEFAULT (datetime('now'))
  );

  -- Historial de interacciones de cada tarea (llamadas, mails, reuniones...).
  -- Si se borra la tarea, se borra su historial (ON DELETE CASCADE).
  CREATE TABLE IF NOT EXISTS interacciones (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    tarea_id    INTEGER NOT NULL REFERENCES tareas(id) ON DELETE CASCADE,
    tipo        TEXT NOT NULL,           -- Llamada | Mail | Reunión | WhatsApp | Nota
    descripcion TEXT,
    fecha       TEXT NOT NULL DEFAULT (datetime('now'))
  );

  -- FASE 2 (todavía sin uso): prospección en frío, importada de la pestaña
  -- TOTAL CONTACTOS del Excel. La dejamos creada para que integrar el módulo
  -- de prospección no requiera migraciones.
  CREATE TABLE IF NOT EXISTS contactos (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    empresa         TEXT NOT NULL,
    industria       TEXT,
    nombre_contacto TEXT,
    rol             TEXT,
    telefono        TEXT,
    mail            TEXT,
    web             TEXT,
    instagram       TEXT,
    facebook        TEXT,               -- existe en el Excel aunque no estaba en el spec
    estado          TEXT,               -- pipeline: Prospecto → Contactado → Seguimiento → Propuesta → Cliente
    fecha_contacto  TEXT,
    notas           TEXT,
    fuente          TEXT,               -- "De dónde viene el contacto" en el Excel
    created_at      TEXT NOT NULL DEFAULT (datetime('now'))
  );

  -- Archivos adjuntos por cliente (fotos, videos, PDFs, documentos).
  -- Igual que "contactos", referenciamos al cliente por nombre de empresa,
  -- no por FK: acá tampoco existe una tabla "clientes".
  CREATE TABLE IF NOT EXISTS cliente_archivos (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    empresa         TEXT NOT NULL,
    nombre_archivo  TEXT NOT NULL,
    tipo            TEXT NOT NULL,     -- image | video | pdf | document
    mime_type       TEXT,
    tamanio         INTEGER,           -- bytes
    datos           BLOB NOT NULL,     -- archivo en base64
    created_at      TEXT NOT NULL DEFAULT (datetime('now'))
  );

  -- Links rápidos por cliente (propuestas en Drive, WhatsApp, mail, etc).
  CREATE TABLE IF NOT EXISTS cliente_links (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    empresa     TEXT NOT NULL,
    etiqueta    TEXT NOT NULL,
    url         TEXT NOT NULL,
    tipo        TEXT,                  -- whatsapp | mail | drive | web | otro
    created_at  TEXT NOT NULL DEFAULT (datetime('now'))
  );

  -- Índices para las consultas más comunes (filtros y agrupación por cliente).
  CREATE INDEX IF NOT EXISTS idx_tareas_empresa ON tareas(empresa);
  CREATE INDEX IF NOT EXISTS idx_tareas_estado  ON tareas(estado);
  CREATE INDEX IF NOT EXISTS idx_interacciones_tarea ON interacciones(tarea_id);
  CREATE INDEX IF NOT EXISTS idx_cliente_archivos_empresa ON cliente_archivos(empresa);
  CREATE INDEX IF NOT EXISTS idx_cliente_links_empresa ON cliente_links(empresa);
`);

export default db;
