// ---------------------------------------------------------------------------
// utils.js — Helpers de ordenamiento y presentación compartidos por las vistas.
// ---------------------------------------------------------------------------

// Orden numérico de prioridades: P1 es lo más urgente.
const RANGO_PRIORIDAD = { P1: 0, P2: 1, P3: 2 };

export const ESTADOS = ['No iniciada', 'En curso', 'Completada'];

// Etapas del pipeline, en el orden en que avanza un negocio. Networking va
// aparte: es un seguimiento en paralelo, no un paso del embudo.
export const ETAPAS = [
  { id: 'prospeccion', nombre: 'Prospección', ayuda: 'Base de datos a generar' },
  { id: 'contactar', nombre: 'Contactar', ayuda: 'Contactar o recontactar' },
  { id: 'por_enviar', nombre: 'Por enviar', ayuda: 'Presupuestos y propuestas a mandar' },
  { id: 'presentadas', nombre: 'Presentadas', ayuda: 'Esperando respuesta' },
  { id: 'activas', nombre: 'Activas', ayuda: 'Campañas en curso' },
  { id: 'networking', nombre: 'Networking', ayuda: 'Relaciones a sostener' },
];

export const SUBETAPAS = [
  { id: 'presupuesto', nombre: 'Presupuestos' },
  { id: 'campana', nombre: 'Campañas' },
];

export const nombreEtapa = (id) => ETAPAS.find((e) => e.id === id)?.nombre ?? id;

// ¿La tarea está vencida? (tiene fecha de vencimiento pasada y no está completada)
export function estaVencida(tarea) {
  if (!tarea.fecha_vencimiento || tarea.estado === 'Completada') return false;
  const hoy = new Date().toISOString().slice(0, 10); // YYYY-MM-DD local-ish
  return tarea.fecha_vencimiento < hoy;
}

// Comparador de urgencia: por prioridad (P1 → P3) y, dentro de cada
// prioridad, las vencidas primero. Desempata por fecha de vencimiento
// más próxima y después por empresa, para que el orden sea estable.
export function porUrgencia(a, b) {
  const pa = RANGO_PRIORIDAD[a.prioridad] ?? 3;
  const pb = RANGO_PRIORIDAD[b.prioridad] ?? 3;
  if (pa !== pb) return pa - pb;

  const vencA = estaVencida(a) ? 0 : 1;
  const vencB = estaVencida(b) ? 0 : 1;
  if (vencA !== vencB) return vencA - vencB;

  if (a.fecha_vencimiento !== b.fecha_vencimiento) {
    // Las que tienen fecha van antes que las que no; entre fechas, la más próxima primero.
    if (!a.fecha_vencimiento) return 1;
    if (!b.fecha_vencimiento) return -1;
    return a.fecha_vencimiento.localeCompare(b.fecha_vencimiento);
  }

  return a.empresa.localeCompare(b.empresa);
}

// "2026-07-20" → "20/07" (para chips compactos en tarjetas y filas).
export function fechaCorta(iso) {
  if (!iso) return '';
  const [, m, d] = iso.split('-');
  return `${d}/${m}`;
}

// Clase CSS del chip de estado ("En curso" → "chip-en-curso").
export function claseEstado(estado) {
  return 'chip-' + estado.toLowerCase().replaceAll(' ', '-');
}

// Aplica los filtros combinables sobre la lista de tareas.
// `q` busca en empresa, acción, responsable, partner y detalle.
export function filtrarTareas(tareas, filtros) {
  const q = filtros.q.trim().toLowerCase();
  return tareas.filter((t) => {
    if (filtros.prioridad && t.prioridad !== filtros.prioridad) return false;
    if (filtros.responsable && t.responsable !== filtros.responsable) return false;
    if (filtros.accion && t.accion !== filtros.accion) return false;
    if (q) {
      const texto = [t.empresa, t.accion, t.responsable, t.partner, t.detalle]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      if (!texto.includes(q)) return false;
    }
    return true;
  });
}

// Exporta todas las tareas a CSV y dispara la descarga.
// Separador ';' y BOM UTF-8 para que el Excel argentino (config regional
// es-AR usa coma decimal) lo abra bien y con acentos correctos.
export function exportarCSV(tareas) {
  const columnas = [
    'id', 'empresa', 'accion', 'prioridad', 'responsable', 'partner',
    'estado', 'detalle', 'fecha_vencimiento', 'created_at', 'updated_at',
  ];

  // Escapado CSV estándar: comillas dobles alrededor, comillas internas duplicadas.
  const celda = (v) => `"${String(v ?? '').replaceAll('"', '""')}"`;

  const filas = [
    columnas.join(';'),
    ...tareas.map((t) => columnas.map((c) => celda(t[c])).join(';')),
  ];

  const blob = new Blob(['\uFEFF' + filas.join('\r\n')], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `propul-tareas-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

// "hace 5 min" / "hace 3 h" / "hace 2 d" a partir de un datetime de SQLite
// ("YYYY-MM-DD HH:MM:SS", UTC) — usado en el feed de actividad reciente.
export function haceTiempo(fecha) {
  const d = new Date(fecha.includes('T') ? fecha : fecha.replace(' ', 'T') + 'Z');
  const minutos = Math.floor(Math.max(0, Date.now() - d.getTime()) / 60000);
  if (minutos < 1) return 'recién';
  if (minutos < 60) return `hace ${minutos} min`;
  const horas = Math.floor(minutos / 60);
  if (horas < 24) return `hace ${horas} h`;
  const dias = Math.floor(horas / 24);
  if (dias < 30) return `hace ${dias} d`;
  const meses = Math.floor(dias / 30);
  return `hace ${meses} mes${meses > 1 ? 'es' : ''}`;
}

// Valores únicos (no vacíos) de un campo, ordenados — para armar los selects
// de filtros y los datalists del modal.
export function valoresUnicos(tareas, campo) {
  return [...new Set(tareas.map((t) => t[campo]).filter(Boolean))].sort((a, b) =>
    a.localeCompare(b)
  );
}

// Bytes a texto legible ("245 KB", "1.3 MB") — usado en las tarjetas de archivos.
export function formatBytes(bytes) {
  if (!bytes && bytes !== 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

// --- Fechas de semana (vista Agenda) ---------------------------------------

const DIAS_ABREV = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
const MESES_ABREV = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

export const DIAS_SEMANA = DIAS_ABREV;

// Lunes (00:00 local) de la semana que contiene `fecha`.
export function lunesDeSemana(fecha) {
  const d = new Date(fecha);
  d.setHours(0, 0, 0, 0);
  const dia = d.getDay(); // 0=Dom .. 6=Sáb
  const offset = dia === 0 ? -6 : 1 - dia;
  d.setDate(d.getDate() + offset);
  return d;
}

// Nueva fecha local sumando (o restando) `n` días — no muta `fecha`.
export function sumarDias(fecha, n) {
  const d = new Date(fecha);
  d.setDate(d.getDate() + n);
  return d;
}

// Date local → "YYYY-MM-DD", sin pasar por UTC (evita el corrimiento de
// día que da toISOString() en husos horarios negativos como Argentina).
export function aISO(fecha) {
  const y = fecha.getFullYear();
  const m = String(fecha.getMonth() + 1).padStart(2, '0');
  const d = String(fecha.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

// "YYYY-MM-DD" de hoy, en horario local.
export function hoyISO() {
  return aISO(new Date());
}

// "YYYY-MM-DD" → Date local a medianoche. Evita `new Date(iso)`, que Chrome
// interpreta como UTC y puede mostrar el día anterior en husos negativos
// (Argentina, UTC-3).
export function desdeISO(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
}

// Date → "14 Jul"
export function diaMesCorto(fecha) {
  return `${fecha.getDate()} ${MESES_ABREV[fecha.getMonth()].replace(/^./, (c) => c.toUpperCase())}`;
}

// Lunes de una semana → "Semana del Lunes 14 Jul al Domingo 20 Jul 2025"
export function formatearRangoSemana(lunes) {
  const domingo = sumarDias(lunes, 6);
  return `Semana del Lunes ${diaMesCorto(lunes)} al Domingo ${diaMesCorto(domingo)} ${domingo.getFullYear()}`;
}

// Detecta el tipo de link a partir de la URL pegada por el usuario, para
// autocompletar el select del formulario de "Links rápidos".
export function detectarTipoUrl(url) {
  const u = (url || '').trim().toLowerCase();
  if (!u) return null;
  if (u.startsWith('mailto:')) return 'mail';
  if (u.includes('wa.me') || u.includes('api.whatsapp.com')) return 'whatsapp';
  if (u.includes('drive.google.com') || u.includes('docs.google.com')) return 'drive';
  if (/^https?:\/\//.test(u)) return 'web';
  return null;
}

// Extrae la dirección de mail limpia de un link tipo "mail" (soporta tanto
// "mailto:nombre@empresa.com" como "nombre@empresa.com" guardado tal cual).
export function extraerMail(url) {
  const u = (url || '').trim();
  return u.replace(/^mailto:/i, '');
}
