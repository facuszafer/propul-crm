// ---------------------------------------------------------------------------
// App.jsx — Estado global de la aplicación.
//
// Acá viven: las tareas, los clientes del pipeline, las stats del header, la
// vista activa y los filtros (que por vivir acá persisten al cambiar de
// vista). Las vistas reciben los datos ya filtrados y avisan hacia arriba
// cuando algo cambia.
//
// Navegación: Pipeline (principal) · Tareas (tablero o tabla) · Agenda ·
// Dashboard. El Pipeline reemplaza a la vieja vista Clientes: el detalle de
// cada cliente (archivos, links, historial) vive en su drawer.
// ---------------------------------------------------------------------------

import { useEffect, useState } from 'react';
import { api } from './api.js';
import { exportarCSV, filtrarTareas, nombreEtapa } from './utils.js';
import Header from './components/Header.jsx';
import Filtros from './components/Filtros.jsx';
import VistaDashboard from './components/VistaDashboard.jsx';
import VistaKanban from './components/VistaKanban.jsx';
import VistaTabla from './components/VistaTabla.jsx';
import VistaPipeline from './components/VistaPipeline.jsx';
import VistaAgenda from './components/VistaAgenda.jsx';
import VistaArchivadas from './components/VistaArchivadas.jsx';
import TareaModal from './components/TareaModal.jsx';
import ClienteDrawer from './components/ClienteDrawer.jsx';
import Toast from './components/Toast.jsx';
import { IconAgenda, IconArchivado, IconDashboard, IconPipeline, IconTabla, IconTablero, IconTareas } from './components/icons.jsx';

const VISTAS = [
  ['pipeline', 'Pipeline', IconPipeline],
  ['tareas', 'Tareas', IconTareas],
  ['agenda', 'Agenda', IconAgenda],
  ['dashboard', 'Dashboard', IconDashboard],
  ['archivadas', 'Archivado', IconArchivado],
];

const MODOS_TAREAS = [
  ['tablero', 'Tablero', IconTablero],
  ['tabla', 'Tabla', IconTabla],
];

// La vista y el modo de Tareas se recuerdan por navegador (comodidad, no dato).
function leerPreferencia(clave, porDefecto, validos) {
  try {
    const v = localStorage.getItem(clave);
    return validos.includes(v) ? v : porDefecto;
  } catch {
    return porDefecto;
  }
}

function guardarPreferencia(clave, valor) {
  try { localStorage.setItem(clave, valor); } catch { /* storage bloqueado */ }
}

const SIGUIENTE_ESTADO = {
  'No iniciada': 'En curso',
  'En curso': 'Completada',
};

export default function App() {
  const [tareas, setTareas] = useState([]);
  const [clientes, setClientes] = useState([]);
  const [stats, setStats] = useState({});
  const [vista, setVistaState] = useState(() =>
    leerPreferencia('propul-vista', 'pipeline', VISTAS.map(([id]) => id))
  );
  const [modoTareas, setModoTareasState] = useState(() =>
    leerPreferencia('propul-modo-tareas', 'tablero', MODOS_TAREAS.map(([id]) => id))
  );
  const [filtros, setFiltros] = useState({ q: '', prioridad: '', responsable: '', accion: '' });
  const [error, setError] = useState(null);
  // null = cerrado | 'nueva' = creando | objeto tarea = editando
  const [modal, setModal] = useState(null);
  // null = cerrado | string con el nombre de la empresa = drawer abierto
  const [clienteDrawer, setClienteDrawer] = useState(null);
  const [offline, setOffline] = useState(!navigator.onLine);
  const [toast, setToast] = useState(null);

  function setVista(v) {
    setVistaState(v);
    guardarPreferencia('propul-vista', v);
  }

  function setModoTareas(m) {
    setModoTareasState(m);
    guardarPreferencia('propul-modo-tareas', m);
  }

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

  // Recarga tareas, clientes y stats juntos: una tarea nueva puede dar de
  // alta un cliente y cualquier cambio afecta los contadores del header.
  async function cargar() {
    try {
      const [t, c, s] = await Promise.all([api.getTareas(), api.getClientes(), api.getStats()]);
      setTareas(t);
      setClientes(c);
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

  // Abre el detalle de un cliente desde el Pipeline.
  function abrirCliente(empresa) {
    setClienteDrawer(empresa);
  }

  // Mover un cliente de etapa: optimista, se revierte si el PUT falla.
  async function moverCliente(empresa, etapa, subetapa) {
    const antes = clientes;
    const sub = etapa === 'presentadas' ? subetapa ?? 'presupuesto' : null;
    setClientes((prev) => prev.map((c) => (c.empresa === empresa ? { ...c, etapa, subetapa: sub } : c)));
    try {
      await api.moverCliente(empresa, etapa, sub);
      notificar(`${empresa} → ${nombreEtapa(etapa)}`);
    } catch (e) {
      setClientes(antes);
      setError(`No se pudo mover ${empresa}: ${e.message}`);
    }
  }

  // Alta directa desde una columna del Pipeline (sin tareas todavía).
  // Si falla, el error vuelve al formulario para mostrarse ahí.
  async function crearCliente(empresa, etapa, subetapa) {
    await api.crearCliente({ empresa, etapa, subetapa });
    await cargar();
    notificar(`${empresa} agregado a ${nombreEtapa(etapa)}`);
  }

  // "+ Nueva tarea" desde el drawer: modal de alta con la empresa ya puesta.
  function nuevaTareaParaCliente(empresa) {
    setClienteDrawer(null);
    setModal({ empresa });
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

      <div className={`toolbar toolbar--${vista}`}>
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

        {vista === 'tareas' && (
          <div className="toggle-vistas toggle-modos" aria-label="Modo de Tareas">
            {MODOS_TAREAS.map(([id, label, Icono]) => (
              <button
                key={id}
                className={modoTareas === id ? 'activa' : ''}
                onClick={() => setModoTareas(id)}
                aria-pressed={modoTareas === id}
              >
                <Icono size={15} />
                {label}
              </button>
            ))}
          </div>
        )}

        {(vista === 'pipeline' || vista === 'tareas') && (
          <Filtros tareas={tareas} filtros={filtros} onChange={setFiltros} soloBusqueda={vista === 'pipeline'} />
        )}
        {(vista === 'agenda' || vista === 'dashboard' || vista === 'archivadas') && <span className="espaciador" />}

        {vista === 'tareas' && (
          <button
            className="btn-secundario"
            onClick={() => exportarCSV(tareas)}
            title="Descarga todas las tareas en CSV (separador ; para Excel)"
          >
            ⬇ CSV
          </button>
        )}

        {vista !== 'archivadas' && (
          <button className="btn-primario" onClick={() => setModal('nueva')}>
            + Nueva tarea
          </button>
        )}
      </div>

      <main className="main">
        {error && <p className="sin-resultados">⚠️ {error}</p>}

        {!error && vista === 'tareas' && filtradas.length === 0 && tareas.length > 0 && (
          <p className="sin-resultados">Ninguna tarea coincide con los filtros.</p>
        )}

        {vista === 'pipeline' && (
          <VistaPipeline
            clientes={clientes}
            tareas={tareas}
            busqueda={filtros.q}
            onAbrirCliente={abrirCliente}
            onMover={moverCliente}
            onCrear={crearCliente}
          />
        )}
        {vista === 'dashboard' && (
          <VistaDashboard
            onAbrir={abrirTarea}
            onVerTodas={() => { setVista('tareas'); setModoTareas('tabla'); }}
          />
        )}
        {vista === 'tareas' && modoTareas === 'tablero' && (
          <VistaKanban tareas={filtradas} onAbrir={abrirTarea} onAvanzar={avanzarEstado} onArchivar={archivarTarea} />
        )}
        {vista === 'tareas' && modoTareas === 'tabla' && filtradas.length > 0 && (
          <VistaTabla tareas={filtradas} onAbrir={abrirTarea} />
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
          cliente={clientes.find((c) => c.empresa === clienteDrawer)}
          tareas={tareas}
          onCerrar={() => setClienteDrawer(null)}
          onAbrirTarea={abrirTareaDesdeDrawer}
          onMover={moverCliente}
          onNuevaTarea={nuevaTareaParaCliente}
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
