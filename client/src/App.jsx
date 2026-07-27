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
import VistaDashboard from './components/VistaDashboard.jsx';
import VistaKanban from './components/VistaKanban.jsx';
import VistaTabla from './components/VistaTabla.jsx';
import VistaClientes from './components/VistaClientes.jsx';
import VistaAgenda from './components/VistaAgenda.jsx';
import TareaModal from './components/TareaModal.jsx';
import ClienteDrawer from './components/ClienteDrawer.jsx';

const SIGUIENTE_ESTADO = {
  'No iniciada': 'En curso',
  'En curso': 'Completada',
};

export default function App() {
  const [tareas, setTareas] = useState([]);
  const [stats, setStats] = useState({});
  const [vista, setVista] = useState('kanban'); // dashboard | kanban | tabla | clientes
  const [filtros, setFiltros] = useState({ q: '', prioridad: '', responsable: '', accion: '' });
  const [error, setError] = useState(null);
  // null = cerrado | 'nueva' = creando | objeto tarea = editando
  const [modal, setModal] = useState(null);
  // null = cerrado | string con el nombre de la empresa = drawer abierto
  const [clienteDrawer, setClienteDrawer] = useState(null);
  const [offline, setOffline] = useState(!navigator.onLine);

  // PWA: al perder conexión se avisa que los datos vienen del caché
  // del service worker; el banner se va solo cuando vuelve la red.
  useEffect(() => {
    const marcarOffline = () => setOffline(true);
    const marcarOnline = () => setOffline(false);
    window.addEventListener('offline', marcarOffline);
    window.addEventListener('online', marcarOnline);
    return () => {
      window.removeEventListener('offline', marcarOffline);
      window.removeEventListener('online', marcarOnline);
    };
  }, []);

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

  // SSE: cuando alguien más crea/edita/borra algo, recargamos tareas+stats
  // para que la vista se actualice sola, sin que el usuario tenga que refrescar.
  useEffect(() => {
    const eventos = new EventSource('/api/events');
    eventos.onmessage = () => cargar();
    return () => eventos.close();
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

  // Drag & drop en la Agenda: cambia solo la fecha de vencimiento.
  // Si el PUT falla, no se toca `tareas` y la card queda en su columna original.
  async function actualizarFechaTarea(id, fecha_vencimiento) {
    await api.editarTarea(id, { fecha_vencimiento });
    await cargar();
  }

  // Abre el detalle de un cliente desde la vista Clientes.
  function abrirCliente(empresa) {
    setClienteDrawer(empresa);
  }

  // Abrir una tarea puntual desde el drawer: se cierra el drawer y se
  // abre el modal de edición normal encima.
  function abrirTareaDesdeDrawer(tarea) {
    setClienteDrawer(null);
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
      {offline && (
        <div className="banner-offline">Sin conexión — mostrando datos en caché</div>
      )}

      <Header stats={stats} />

      <div className="toolbar">
        <div className="toggle-vistas">
          {[
            ['kanban', 'Tablero'],
            ['tabla', 'Tabla'],
            ['clientes', 'Clientes'],
            ['agenda', 'Agenda'],
            ['dashboard', 'Dashboard'],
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

        {!error && vista !== 'dashboard' && vista !== 'agenda' && filtradas.length === 0 && tareas.length > 0 && (
          <p className="sin-resultados">Ninguna tarea coincide con los filtros.</p>
        )}

        {vista === 'dashboard' && (
          <VistaDashboard onAbrir={abrirTarea} onVerTodas={() => setVista('tabla')} />
        )}
        {vista === 'kanban' && (
          <VistaKanban tareas={filtradas} onAbrir={abrirTarea} onAvanzar={avanzarEstado} />
        )}
        {vista === 'tabla' && filtradas.length > 0 && (
          <VistaTabla tareas={filtradas} onAbrir={abrirTarea} />
        )}
        {vista === 'clientes' && (
          <VistaClientes tareas={filtradas} onAbrirCliente={abrirCliente} />
        )}
        {vista === 'agenda' && (
          <VistaAgenda tareas={tareas} onAbrir={abrirTarea} onActualizarFecha={actualizarFechaTarea} />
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

      {clienteDrawer && (
        <ClienteDrawer
          empresa={clienteDrawer}
          tareas={tareas}
          onCerrar={() => setClienteDrawer(null)}
          onAbrirTarea={abrirTareaDesdeDrawer}
        />
      )}

      {/* Navbar inferior fija, solo visible en mobile (<768px) */}
      <nav className="navbar-mobile">
        {[
          ['kanban', 'Tablero', ICONO_TABLERO],
          ['tabla', 'Tabla', ICONO_TABLA],
          ['clientes', 'Clientes', ICONO_CLIENTES],
          ['agenda', 'Agenda', ICONO_AGENDA],
          ['dashboard', 'Dashboard', ICONO_DASHBOARD],
        ].map(([id, label, icono]) => (
          <button
            key={id}
            className={vista === id ? 'activa' : ''}
            onClick={() => setVista(id)}
            aria-label={label}
          >
            {icono}
            <span>{label}</span>
          </button>
        ))}
      </nav>
    </>
  );
}

// Íconos de la navbar mobile (inline para no sumar dependencias).
const ICONO_DASHBOARD = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
    <rect x="3" y="3" width="8" height="8" rx="1.5" />
    <rect x="13" y="3" width="8" height="5" rx="1.5" />
    <rect x="13" y="10" width="8" height="11" rx="1.5" />
    <rect x="3" y="13" width="8" height="8" rx="1.5" />
  </svg>
);

const ICONO_TABLERO = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
    <rect x="3" y="3" width="7" height="14" rx="1.5" />
    <rect x="14" y="3" width="7" height="9" rx="1.5" />
  </svg>
);

const ICONO_TABLA = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
    <rect x="3" y="4" width="18" height="16" rx="1.5" />
    <line x1="3" y1="10" x2="21" y2="10" />
    <line x1="3" y1="15" x2="21" y2="15" />
    <line x1="10" y1="10" x2="10" y2="20" />
  </svg>
);

const ICONO_CLIENTES = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
    <circle cx="9" cy="8" r="3.5" />
    <path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6" />
    <circle cx="17" cy="9" r="2.5" />
    <path d="M17 14.5c2.5 0.4 4 2.4 4 5" />
  </svg>
);

const ICONO_AGENDA = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
    <rect x="3" y="4" width="18" height="17" rx="1.5" />
    <line x1="3" y1="9" x2="21" y2="9" />
    <line x1="8" y1="2" x2="8" y2="6" />
    <line x1="16" y1="2" x2="16" y2="6" />
  </svg>
);
