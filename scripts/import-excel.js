// ---------------------------------------------------------------------------
// import-excel.js — Carga inicial de tareas desde el Excel de seguimiento.
//
// Lee la pestaña "Seguimiento de Clientes" de Propul_Seguimiento_INTEGRAL.xlsx
// y la vuelca en la tabla `tareas` de SQLite.
//
// Uso:
//   npm run import            → si ya hay tareas, pregunta antes de pisar
//   npm run import -- --force → pisa sin preguntar
//
// Reglas de normalización:
//   - Filas sin empresa se ignoran.
//   - Estado vacío   → "No iniciada"
//   - Prioridad vacía → "P3"
//   - "paofaerstein@gmail.com" → "Pao Faerstein"
//   - Acción vacía queda en NULL (la UI la muestra como "Sin definir").
// ---------------------------------------------------------------------------

import path from 'node:path';
import readline from 'node:readline/promises';
import { fileURLToPath } from 'node:url';
import xlsx from 'xlsx';
import db from '../server/db.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const XLSX_PATH = path.join(__dirname, '..', 'Propul_Seguimiento_INTEGRAL.xlsx');
const HOJA = 'Seguimiento de Clientes';

// --- 1. Chequeo de idempotencia --------------------------------------------
// Si la DB ya tiene tareas, no pisamos nada sin confirmación explícita:
// podría haber datos cargados desde la app que no están en el Excel.

const { n } = db.prepare('SELECT COUNT(*) AS n FROM tareas').get();
const force = process.argv.includes('--force');

if (n > 0 && !force) {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  const resp = await rl.question(
    `⚠️  La base ya tiene ${n} tareas. Importar BORRA las tareas existentes y su historial. ¿Continuar? (s/N) `
  );
  rl.close();
  if (resp.trim().toLowerCase() !== 's') {
    console.log('Import cancelado. No se tocó nada.');
    process.exit(0);
  }
}

// --- 2. Lectura del Excel ---------------------------------------------------

const wb = xlsx.readFile(XLSX_PATH);
const hoja = wb.Sheets[HOJA];
if (!hoja) {
  console.error(`No se encontró la pestaña "${HOJA}" en el Excel. Pestañas disponibles: ${wb.SheetNames.join(', ')}`);
  process.exit(1);
}

// header: 1 devuelve arrays crudos por fila (la fila 0 son los headers).
// No usamos los nombres de header porque en el Excel la columna de acción
// tiene el header literal "|" (rareza del export original). Mapeamos por
// posición, que es estable:
//   A=Empresa, B=Acción, C=Prioridad, D=Responsable, E=Partner,
//   F=Seguimiento (duplica responsable, se ignora), G=Estado, J=Detalle
const filas = xlsx.utils.sheet_to_json(hoja, { header: 1, defval: '' });

const limpiar = (v) => String(v ?? '').trim() || null;

const RESPONSABLES_NORMALIZADOS = {
  'paofaerstein@gmail.com': 'Pao Faerstein',
};

const tareas = [];
for (const fila of filas.slice(1)) { // saltamos la fila de headers
  const empresa = limpiar(fila[0]);
  if (!empresa) continue; // regla: sin empresa, no hay tarea

  let responsable = limpiar(fila[3]);
  if (responsable && RESPONSABLES_NORMALIZADOS[responsable.toLowerCase()]) {
    responsable = RESPONSABLES_NORMALIZADOS[responsable.toLowerCase()];
  }

  tareas.push({
    empresa,
    accion: limpiar(fila[1]),
    prioridad: limpiar(fila[2]) ?? 'P3',
    responsable,
    partner: limpiar(fila[4]),
    estado: limpiar(fila[6]) ?? 'No iniciada',
    detalle: limpiar(fila[9]),
  });
}

// --- 3. Escritura en SQLite --------------------------------------------------
// Todo dentro de una transacción: si algo falla a mitad de camino,
// la base queda como estaba (no se borra nada sin insertar lo nuevo).

const insertar = db.prepare(`
  INSERT INTO tareas (empresa, accion, prioridad, responsable, partner, estado, detalle)
  VALUES (@empresa, @accion, @prioridad, @responsable, @partner, @estado, @detalle)
`);

const importar = db.transaction((lista) => {
  db.prepare('DELETE FROM interacciones').run();
  db.prepare('DELETE FROM tareas').run();
  for (const t of lista) insertar.run(t);
});

importar(tareas);

const empresas = new Set(tareas.map((t) => t.empresa)).size;
console.log(`✅ Importadas ${tareas.length} tareas de ${empresas} empresas desde "${HOJA}".`);
