// ---------------------------------------------------------------------------
// api.js — Helpers para hablar con el backend.
// Todas las funciones devuelven el JSON parseado o tiran un Error con el
// mensaje que mandó el servidor (para mostrarlo en la UI).
// ---------------------------------------------------------------------------

async function request(url, options = {}) {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Error ${res.status}`);
  }
  return data;
}

export const api = {
  // Tareas
  getTareas: () => request('/api/tareas'),
  crearTarea: (datos) => request('/api/tareas', { method: 'POST', body: JSON.stringify(datos) }),
  editarTarea: (id, datos) => request(`/api/tareas/${id}`, { method: 'PUT', body: JSON.stringify(datos) }),
  borrarTarea: (id) => request(`/api/tareas/${id}`, { method: 'DELETE' }),

  // Interacciones de una tarea
  getInteracciones: (tareaId) => request(`/api/tareas/${tareaId}/interacciones`),
  crearInteraccion: (tareaId, datos) =>
    request(`/api/tareas/${tareaId}/interacciones`, { method: 'POST', body: JSON.stringify(datos) }),

  // Agregados
  getStats: () => request('/api/stats'),
  getClientes: () => request('/api/clientes'),
  getDashboard: () => request('/api/dashboard'),
};
