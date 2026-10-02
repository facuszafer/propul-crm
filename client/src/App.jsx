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
import VistaArchivadas from './components/VistaArchivadas.jsx';
import TareaModal from './components/TareaModal.jsx';
import ClienteDrawer from './components/ClienteDrawer.jsx';
import Toast from './components/Toast.jsx';
import { IconAgenda, IconArchivado, IconClientes, IconDashboard, IconTabla, IconTablero } from './components/icons.jsx';

const VISTAS = [
  ['kanban', 'Tablero', IconTablero],
  ['tabla', 'Tabla', IconTabla],
  ['clientes', 'Clientes', IconClientes],
  ['agenda', 'Agenda', IconAgenda],
  ['dashboard', 'Dashboard', IconDashboard],
  ['archivadas', 'Archivado', IconArchivado],
];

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
  const [toast, setToast] = useState(null);

  // Confirmación transitoria tras guardar/borrar/mover una tarea.
  function notificar(mensaje) {
    setToast(mensaje);
  }

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2600);
    return () => clearTimeout(t);
  }, [toast]);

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
      notificar(`${tarea.empresa} → ${estado}`);
    } catch (e) {
      setError(e.message);
    }
  }

  // Archiva una tarea desde la card sin abrir el modal.
  async function archivarTarea(tarea) {
    try {
      await api.archivarTarea(tarea.id);
      await cargar();
      notificar(`${tarea.empresa} archivada`);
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
    notificar('Fecha actualizada');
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
  async function alGuardar(mensaje) {
    setModal(null);
    await cargar();
    if (mensaje) notificar(mensaje);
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
          {VISTAS.map(([id, label, Icono]) => (
            <button
              key={id}
              className={vista === id ? 'activa' : ''}
              onClick={() => setVista(id)}
            >
              <Icono />
              {label}
            </button>
          ))}
        </div>

        {vista !== 'archivadas' && (
          <>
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
          </>
        )}
      </div>

      <main className="main">
        {error && <p className="sin-resultados">⚠️ {error}</p>}

        {!error && vista !== 'dashboard' && vista !== 'agenda' && vista !== 'archivadas' && filtradas.length === 0 && tareas.length > 0 && (
          <p className="sin-resultados">Ninguna tarea coincide con los filtros.</p>
        )}

        {vista === 'dashboard' && (
          <VistaDashboard onAbrir={abrirTarea} onVerTodas={() => setVista('tabla')} />
        )}
        {vista === 'kanban' && (
          <VistaKanban tareas={filtradas} onAbrir={abrirTarea} onAvanzar={avanzarEstado} onArchivar={archivarTarea} />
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
        {vista === 'archivadas' && (
          <VistaArchivadas onCambio={cargar} onNotificar={notificar} />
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

      <Toast mensaje={toast} />

      {/* Navbar inferior fija, solo visible en mobile (<768px) */}
      <nav className="navbar-mobile">
        {VISTAS.map(([id, label, Icono]) => (
          <button
            key={id}
            className={vista === id ? 'activa' : ''}
            onClick={() => setVista(id)}
            aria-label={label}
          >
            <Icono size={22} />
            <span>{label}</span>
          </button>
        ))}
      </nav>
    </>
  );
}
