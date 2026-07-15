// ---------------------------------------------------------------------------
// utils.js — Helpers de ordenamiento y presentación compartidos por las vistas.
// ---------------------------------------------------------------------------

// Orden numérico de prioridades: P1 es lo más urgente.
const RANGO_PRIORIDAD = { P1: 0, P2: 1, P3: 2 };

export const ESTADOS = ['No iniciada', 'En curso', 'Completada'];

// ¿La tarea está vencida? (tiene fecha de vencimiento pasada y no está completada)
export function estaVencida(tarea) {
  if (!tarea.fecha_vencimiento || tarea.estado === 'Completada') return false;
  const hoy = new Date().toISOString().slice(0, 10); // YYYY-MM-DD local-ish
  return tarea.fecha_vencimiento < hoy;
}

// Comparador de urgencia: vencidas primero, después por prioridad,
// después por empresa (alfabético, para que el orden sea estable y predecible).
export function porUrgencia(a, b) {
  const vencA = estaVencida(a) ? 0 : 1;
  const vencB = estaVencida(b) ? 0 : 1;
  if (vencA !== vencB) return vencA - vencB;

  const pa = RANGO_PRIORIDAD[a.prioridad] ?? 3;
  const pb = RANGO_PRIORIDAD[b.prioridad] ?? 3;
  if (pa !== pb) return pa - pb;

  return a.empresa.localeCompare(b.empresa);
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

// Valores únicos (no vacíos) de un campo, ordenados — para armar los selects
// de filtros y los datalists del modal.
export function valoresUnicos(tareas, campo) {
  return [...new Set(tareas.map((t) => t[campo]).filter(Boolean))].sort((a, b) =>
    a.localeCompare(b)
  );
}
