// ---------------------------------------------------------------------------
// generate-icons.js — Genera los íconos PWA en public/icons/.
//
// Ícono de marca: fondo navy, "P" blanca con punto cyan (mismo wordmark que
// el header). Se corre con `npm run generate-icons` cada vez que haga falta
// regenerarlos; los PNG quedan versionados en el repo.
// ---------------------------------------------------------------------------

import { createCanvas } from 'canvas';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const NAVY = '#0A1628';
const CYAN = '#06B6D4';

const outDir = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'icons');
mkdirSync(outDir, { recursive: true });

function generar(size) {
  const canvas = createCanvas(size, size);
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = NAVY;
  ctx.fillRect(0, 0, size, size);

  // "P." centrada como bloque, con margen de seguridad para el recorte
  // maskable (Android recorta ~10% de cada borde).
  const fontSize = size * 0.52;
  ctx.font = `bold ${fontSize}px sans-serif`;
  ctx.textBaseline = 'middle';

  const anchoP = ctx.measureText('P').width;
  const anchoPunto = ctx.measureText('.').width;
  const x = (size - anchoP - anchoPunto) / 2;
  const y = size / 2;

  ctx.fillStyle = '#FFFFFF';
  ctx.fillText('P', x, y);
  ctx.fillStyle = CYAN;
  ctx.fillText('.', x + anchoP, y);

  const destino = join(outDir, `icon-${size}.png`);
  writeFileSync(destino, canvas.toBuffer('image/png'));
  console.log(`✓ ${destino}`);
}

generar(192);
generar(512);
