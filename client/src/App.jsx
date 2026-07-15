// ---------------------------------------------------------------------------
// App.jsx — Estado global de la aplicación.
//
// Acá viven: las tareas, las stats del header, la vista activa y los filtros
// (que por vivir acá persisten al cambiar de vista). Las vistas reciben las
// tareas ya filtradas y avisan hacia arriba cuando algo cambia.
// ---------------------------------------------------------------------------

import { useEffect, useState } from 'react';
import { api } from './api.js';
import { exportarCSV, filtrarTareas } from './utils.js';
import Header from './components/Header.jsx';
import Filtros from './components/Filtros.jsx';
import VistaKanban from './components/VistaKanban.jsx';
import VistaTabla from './components/VistaTabla.jsx';
import VistaClientes from './components/VistaClientes.jsx';
import TareaModal from './components/TareaModal.jsx';

const SIGUIENTE_ESTADO = {
  'No iniciada': 'En curso',
  'En curso': 'Completada',
};

export default function App() {
  const [tareas, setTareas] = useState([]);
  const [stats, setStats] = useState({});
  const [vista, setVista] = useState('kanban'); // kanban | tabla | clientes
  const [filtros, setFiltros] = useState({ q: '', prioridad: '', responsable: '', accion: '' });
  const [error, setError] = useState(null);
  // null = cerrado | 'nueva' = creando | objeto tarea = editando
  const [modal, setModal] = useState(null);

  // Recarga tareas y stats juntas: cualquier cambio en una tarea
  // afecta también los contadores del header.
  async function cargar() {
    try {
      const [t, s] = await Promise.all([api.getTareas(), api.getStats()]);
      setTareas(t);
      setStats(s);
      setError(null);
    } catch (e) {
      setError(`No se pudo cargar los datos: ${e.message}`);
    }
  }

  useEffect(() => {
    cargar();
  }, []);

  // Botón rápido del kanban: avanza el estado sin abrir el modal.
  async function avanzarEstado(tarea) {
    const estado = SIGUIENTE_ESTADO[tarea.estado];
    if (!estado) return;
    try {
      await api.editarTarea(tarea.id, { estado });
      await cargar();
    } catch (e) {
      setError(e.message);
    }
  }

  function abrirTarea(tarea) {
    setModal(tarea);
  }

  // Al guardar o borrar desde el modal: cerrar y recargar todo.
  async function alGuardar() {
    setModal(null);
    await cargar();
  }

  const filtradas = filtrarTareas(tareas, filtros);

  return (
    <>
      <Header stats={stats} />

      <div className="toolbar">
        <div className="toggle-vistas">
          {[
            ['kanban', 'Tablero'],
            ['tabla', 'Tabla'],
            ['clientes', 'Clientes'],
          ].map(([id, label]) => (
            <button
              key={id}
              className={vista === id ? 'activa' : ''}
              onClick={() => setVista(id)}
            >
              {label}
            </button>
          ))}
        </div>

        <Filtros tareas={tareas} filtros={filtros} onChange={setFiltros} />

        <button
          className="btn-secundario"
          onClick={() => exportarCSV(tareas)}
          title="Descarga todas las tareas en CSV (separador ; para Excel)"
        >
          ⬇ CSV
        </button>

        <button className="btn-primario" onClick={() => setModal('nueva')}>
          + Nueva tarea
        </button>
      </div>

      <main className="main">
        {error && <p className="sin-resultados">⚠️ {error}</p>}

        {!error && filtradas.length === 0 && tareas.length > 0 && (
          <p className="sin-resultados">Ninguna tarea coincide con los filtros.</p>
        )}

        {vista === 'kanban' && (
          <VistaKanban tareas={filtradas} onAbrir={abrirTarea} onAvanzar={avanzarEstado} />
        )}
        {vista === 'tabla' && filtradas.length > 0 && (
          <VistaTabla tareas={filtradas} onAbrir={abrirTarea} />
        )}
        {vista === 'clientes' && (
          <VistaClientes tareas={filtradas} onAbrir={abrirTarea} />
        )}
      </main>

      {modal && (
        <TareaModal
          tarea={modal === 'nueva' ? null : modal}
          tareas={tareas}
          onCerrar={() => setModal(null)}
          onGuardado={alGuardar}
        />
      )}
    </>
  );
}
