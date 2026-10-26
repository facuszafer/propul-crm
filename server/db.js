import pg from 'pg';

// Retorna timestamps como strings para mantener compatibilidad con el frontend.
pg.types.setTypeParser(1114, v => v); // timestamp
pg.types.setTypeParser(1184, v => v); // timestamptz

const { Pool } = pg;

// Supabase exige SSL; una base local de desarrollo (localhost) no lo usa.
const esLocal = /@(localhost|127\.0\.0\.1)[:/]/.test(process.env.DATABASE_URL ?? '');

export const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: esLocal ? false : { rejectUnauthorized: false },
});

export async function initDb() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS tareas (
      id                SERIAL PRIMARY KEY,
      empresa           TEXT NOT NULL,
      accion            TEXT,
      prioridad         TEXT NOT NULL DEFAULT 'P3',
      responsable       TEXT,
      partner           TEXT,
      estado            TEXT NOT NULL DEFAULT 'No iniciada',
      detalle           TEXT,
      fecha_vencimiento TEXT,
      created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS interacciones (
      id          SERIAL PRIMARY KEY,
      tarea_id    INTEGER NOT NULL REFERENCES tareas(id) ON DELETE CASCADE,
      tipo        TEXT NOT NULL,
      descripcion TEXT,
      fecha       TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS contactos (
      id              SERIAL PRIMARY KEY,
      empresa         TEXT NOT NULL,
      industria       TEXT,
      nombre_contacto TEXT,
      rol             TEXT,
      telefono        TEXT,
      mail            TEXT,
      web             TEXT,
      instagram       TEXT,
      facebook        TEXT,
      estado          TEXT,
      fecha_contacto  TEXT,
      notas           TEXT,
      fuente          TEXT,
      created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS cliente_archivos (
      id              SERIAL PRIMARY KEY,
      empresa         TEXT NOT NULL,
      nombre_archivo  TEXT NOT NULL,
      tipo            TEXT NOT NULL,
      mime_type       TEXT,
      tamanio         INTEGER,
      datos           TEXT NOT NULL,
      created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS cliente_links (
      id          SERIAL PRIMARY KEY,
      empresa     TEXT NOT NULL,
      etiqueta    TEXT NOT NULL,
      url         TEXT NOT NULL,
      tipo        TEXT,
      created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    -- Etapa del pipeline de cada cliente. Un cliente está en una sola
    -- etapa a la vez; "subetapa" solo aplica a Presentadas (presupuesto/campaña).
    CREATE TABLE IF NOT EXISTS clientes (
      id          SERIAL PRIMARY KEY,
      empresa     TEXT NOT NULL UNIQUE,
      etapa       TEXT NOT NULL DEFAULT 'contactar',
      subetapa    TEXT,
      created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    -- Checklist libre por cliente: "cosas que hay que tener" (OC, artes, etc.).
    CREATE TABLE IF NOT EXISTS cliente_checklist (
      id          SERIAL PRIMARY KEY,
      empresa     TEXT NOT NULL,
      texto       TEXT NOT NULL,
      hecho       BOOLEAN NOT NULL DEFAULT FALSE,
      orden       INTEGER NOT NULL DEFAULT 0,
      created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE INDEX IF NOT EXISTS idx_cliente_checklist_empresa ON cliente_checklist(empresa);
    CREATE INDEX IF NOT EXISTS idx_tareas_empresa ON tareas(empresa);
    CREATE INDEX IF NOT EXISTS idx_tareas_estado  ON tareas(estado);
    CREATE INDEX IF NOT EXISTS idx_interacciones_tarea ON interacciones(tarea_id);
    CREATE INDEX IF NOT EXISTS idx_cliente_archivos_empresa ON cliente_archivos(empresa);
    CREATE INDEX IF NOT EXISTS idx_cliente_links_empresa ON cliente_links(empresa);

    ALTER TABLE tareas ADD COLUMN IF NOT EXISTS archivada BOOLEAN NOT NULL DEFAULT FALSE;
    ALTER TABLE tareas ADD COLUMN IF NOT EXISTS archivada_at TIMESTAMPTZ;
    CREATE INDEX IF NOT EXISTS idx_tareas_archivada ON tareas(archivada);
  `);
}

export default pool;
