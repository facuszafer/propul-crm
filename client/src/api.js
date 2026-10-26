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
  getTareasArchivadas: () => request('/api/tareas/archivadas'),
  crearTarea: (datos) => request('/api/tareas', { method: 'POST', body: JSON.stringify(datos) }),
  editarTarea: (id, datos) => request(`/api/tareas/${id}`, { method: 'PUT', body: JSON.stringify(datos) }),
  borrarTarea: (id) => request(`/api/tareas/${id}`, { method: 'DELETE' }),
  archivarTarea: (id) => request(`/api/tareas/${id}/archivar`, { method: 'POST' }),
  desarchivarTarea: (id) => request(`/api/tareas/${id}/desarchivar`, { method: 'POST' }),

  // Interacciones de una tarea
  getInteracciones: (tareaId) => request(`/api/tareas/${tareaId}/interacciones`),
  crearInteraccion: (tareaId, datos) =>
    request(`/api/tareas/${tareaId}/interacciones`, { method: 'POST', body: JSON.stringify(datos) }),

  // Agregados
  getStats: () => request('/api/stats'),
  getDashboard: () => request('/api/dashboard'),

  // Pipeline: clientes con su etapa
  getClientes: () => request('/api/clientes'),
  crearCliente: (datos) => request('/api/clientes', { method: 'POST', body: JSON.stringify(datos) }),
  moverCliente: (empresa, etapa, subetapa) =>
    request(`/api/clientes/${encodeURIComponent(empresa)}`, {
      method: 'PUT',
      body: JSON.stringify({ etapa, subetapa }),
    }),

  // Checklist de un cliente
  getChecklist: (empresa) => request(`/api/clientes/${encodeURIComponent(empresa)}/checklist`),
  crearItemChecklist: (empresa, texto) =>
    request(`/api/clientes/${encodeURIComponent(empresa)}/checklist`, { method: 'POST', body: JSON.stringify({ texto }) }),
  editarItemChecklist: (empresa, id, datos) =>
    request(`/api/clientes/${encodeURIComponent(empresa)}/checklist/${id}`, { method: 'PUT', body: JSON.stringify(datos) }),
  borrarItemChecklist: (empresa, id) =>
    request(`/api/clientes/${encodeURIComponent(empresa)}/checklist/${id}`, { method: 'DELETE' }),

  // Config pública (ej: APP_URL para armar links absolutos)
  getConfig: () => request('/api/config'),

  // Archivos adjuntos de un cliente
  getArchivos: (empresa) => request(`/api/clientes/${encodeURIComponent(empresa)}/archivos`),
  archivoUrl: (empresa, id, inline = false) =>
    `/api/clientes/${encodeURIComponent(empresa)}/archivos/${id}?inline=${inline}`,
  borrarArchivo: (empresa, id) =>
    request(`/api/clientes/${encodeURIComponent(empresa)}/archivos/${id}`, { method: 'DELETE' }),
  // XHR en vez de fetch: es la única forma estándar de reportar progreso de subida.
  subirArchivo: (empresa, file, onProgress) =>
    new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open('POST', `/api/clientes/${encodeURIComponent(empresa)}/archivos`);
      xhr.upload.onprogress = (e) => {
        if (e.lengthComputable && onProgress) onProgress(Math.round((e.loaded / e.total) * 100));
      };
      xhr.onload = () => {
        let data = {};
        try { data = JSON.parse(xhr.responseText); } catch { /* respuesta vacía o no-JSON */ }
        if (xhr.status >= 200 && xhr.status < 300) resolve(data);
        else reject(new Error(data.error || `Error ${xhr.status}`));
      };
      xhr.onerror = () => reject(new Error('Error de red al subir el archivo.'));
      const formData = new FormData();
      formData.append('archivo', file);
      xhr.send(formData);
    }),

  // Links rápidos de un cliente
  getLinks: (empresa) => request(`/api/clientes/${encodeURIComponent(empresa)}/links`),
  crearLink: (empresa, datos) =>
    request(`/api/clientes/${encodeURIComponent(empresa)}/links`, { method: 'POST', body: JSON.stringify(datos) }),
  editarLink: (empresa, id, datos) =>
    request(`/api/clientes/${encodeURIComponent(empresa)}/links/${id}`, { method: 'PUT', body: JSON.stringify(datos) }),
  borrarLink: (empresa, id) =>
    request(`/api/clientes/${encodeURIComponent(empresa)}/links/${id}`, { method: 'DELETE' }),
};
