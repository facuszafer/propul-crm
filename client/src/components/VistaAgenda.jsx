// Vista Agenda: tareas de la semana actual distribuidas por día de
// vencimiento, con navegación semanal, columna de "sin fecha" y aviso de
// vencidas de semanas anteriores. Filtros propios (no los globales del
// toolbar): se resetean solos al desmontarse, es decir al salir de la vista.
import { useRef, useState } from 'react';
import AgendaCard from './AgendaCard.jsx';
import {
  DIAS_SEMANA,
  aISO,
  desdeISO,
  diaMesCorto,
  estaVencida,
  formatearRangoSemana,
  hoyISO,
  lunesDeSemana,
  porUrgencia,
  sumarDias,
  valoresUnicos,
} from '../utils.js';

const TIPO_TAREA = 'application/x-tarea-id';

export default function VistaAgenda({ tareas, onAbrir, onActualizarFecha }) {
  const [lunes, setLunes] = useState(() => lunesDeSemana(new Date()));
  const [filtroResponsable, setFiltroResponsable] = useState('');
  const [filtroPrioridad, setFiltroPrioridad] = useState('');
  const [ocultarCompletadas, setOcultarCompletadas] = useState(true);
  const [sinFechaAbierta, setSinFechaAbierta] = useState(true);
  const [vencidasAbiertas, setVencidasAbiertas] = useState(false);
  const [colDragOver, setColDragOver] = useState(null); // iso del día sobre el que se está arrastrando
  const [toast, setToast] = useState(null); // { texto, error }
  const toastTimer = useRef(null);
  // Mobile: qué día (0=Lun..6=Dom) se muestra en el carrusel de un día por vez.
  const [diaMovilIndex, setDiaMovilIndex] = useState(() => {
    const dia = new Date().getDay();
    return dia === 0 ? 6 : dia - 1;
  });
  const touchX = useRef(null);

  function irDiaAnterior() {
    if (diaMovilIndex === 0) {
      setLunes((l) => sumarDias(l, -7));
      setDiaMovilIndex(6);
    } else {
      setDiaMovilIndex((i) => i - 1);
    }
  }

  function irDiaSiguiente() {
    if (diaMovilIndex === 6) {
      setLunes((l) => sumarDias(l, 7));
      setDiaMovilIndex(0);
    } else {
      setDiaMovilIndex((i) => i + 1);
    }
  }

  function manejarTouchStart(e) {
    touchX.current = e.touches[0].clientX;
  }

  function manejarTouchEnd(e) {
    if (touchX.current === null) return;
    const delta = e.changedTouches[0].clientX - touchX.current;
    touchX.current = null;
    if (Math.abs(delta) < 40) return; // umbral mínimo de swipe
    if (delta > 0) irDiaAnterior();
    else irDiaSiguiente();
  }

  function mostrarToast(texto, error = false) {
    clearTimeout(toastTimer.current);
    setToast({ texto, error });
    toastTimer.current = setTimeout(() => setToast(null), 3000);
  }

  function manejarDragStart(e, tarea) {
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData(TIPO_TAREA, String(tarea.id));
  }

  function manejarDragEnter(e, iso) {
    e.preventDefault();
    if (colDragOver !== iso) setColDragOver(iso);
  }

  function manejarDragOver(e, iso) {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (colDragOver !== iso) setColDragOver(iso);
  }

  async function manejarDrop(e, iso) {
    e.preventDefault();
    setColDragOver(null);
    const id = Number(e.dataTransfer.getData(TIPO_TAREA));
    if (!id) return;
    const tarea = tareas.find((t) => t.id === id);
    if (!tarea || tarea.fecha_vencimiento === iso) return;
    try {
      await onActualizarFecha(id, iso);
      mostrarToast(`Fecha actualizada → ${diaMesCorto(desdeISO(iso))}`);
    } catch (err) {
      mostrarToast(err.message || 'No se pudo actualizar la fecha.', true);
    }
  }

  const responsables = valoresUnicos(tareas, 'responsable');
  const hoy = hoyISO();
  const esSemanaActual = aISO(lunes) === aISO(lunesDeSemana(new Date()));

  const conFiltros = (t) => {
    if (filtroResponsable && t.responsable !== filtroResponsable) return false;
    if (filtroPrioridad && t.prioridad !== filtroPrioridad) return false;
    if (ocultarCompletadas && t.estado === 'Completada') return false;
    return true;
  };

  const dias = Array.from({ length: 7 }, (_, i) => sumarDias(lunes, i));

  const tareasPorDia = dias.map((dia) => {
    const iso = aISO(dia);
    return tareas.filter((t) => t.fecha_vencimiento === iso).filter(conFiltros).sort(porUrgencia);
  });

  const sinFecha = tareas
    .filter((t) => !t.fecha_vencimiento && t.estado !== 'Completada')
    .filter((t) => (!filtroResponsable || t.responsable === filtroResponsable) && (!filtroPrioridad || t.prioridad === filtroPrioridad))
    .sort(porUrgencia);

  const vencidas = tareas
    .filter(estaVencida)
    .filter((t) => (!filtroResponsable || t.responsable === filtroResponsable) && (!filtroPrioridad || t.prioridad === filtroPrioridad))
    .sort(porUrgencia);

  return (
    <div className="agenda">
      <div className="agenda-nav">
        <button className="agenda-nav-flecha" onClick={() => setLunes((l) => sumarDias(l, -7))} aria-label="Semana anterior">
          ←
        </button>
        <span className="agenda-nav-rango">{formatearRangoSemana(lunes)}</span>
        <button className="agenda-nav-flecha" onClick={() => setLunes((l) => sumarDias(l, 7))} aria-label="Semana siguiente">
          →
        </button>
        <button
          className="agenda-nav-hoy"
          onClick={() => {
            setLunes(lunesDeSemana(new Date()));
            const dia = new Date().getDay();
            setDiaMovilIndex(dia === 0 ? 6 : dia - 1);
          }}
          disabled={esSemanaActual}
        >
          Hoy
        </button>
      </div>

      <div className="agenda-filtros">
        <select value={filtroResponsable} onChange={(e) => setFiltroResponsable(e.target.value)}>
          <option value="">Todos los responsables</option>
          {responsables.map((r) => (
            <option key={r} value={r}>{r}</option>
          ))}
        </select>

        <select value={filtroPrioridad} onChange={(e) => setFiltroPrioridad(e.target.value)}>
          <option value="">Todas las prioridades</option>
          <option value="P1">P1</option>
          <option value="P2">P2</option>
          <option value="P3">P3</option>
        </select>

        <label className="agenda-check">
          <input
            type="checkbox"
            checked={ocultarCompletadas}
            onChange={(e) => setOcultarCompletadas(e.target.checked)}
          />
          Ocultar completadas
        </label>
      </div>

      {vencidas.length > 0 && (
        <div className="agenda-vencidas-banner">
          <span>⚠ {vencidas.length} tarea{vencidas.length === 1 ? '' : 's'} vencida{vencidas.length === 1 ? '' : 's'} de semanas anteriores</span>
          <button className="agenda-vencidas-ver" onClick={() => setVencidasAbiertas((v) => !v)}>
            {vencidasAbiertas ? 'Ocultar' : 'Ver'}
          </button>
          {vencidasAbiertas && (
            <div className="agenda-vencidas-lista">
              {vencidas.map((t) => (
                <AgendaCard key={t.id} tarea={t} onAbrir={onAbrir} />
              ))}
            </div>
          )}
        </div>
      )}

      <div className="agenda-dia-nav-mobile">
        <button className="agenda-nav-flecha" onClick={irDiaAnterior} aria-label="Día anterior">←</button>
        <span>{DIAS_SEMANA[diaMovilIndex].toUpperCase()} {dias[diaMovilIndex].getDate()}</span>
        <button className="agenda-nav-flecha" onClick={irDiaSiguiente} aria-label="Día siguiente">→</button>
      </div>

      <div className="agenda-grid" onTouchStart={manejarTouchStart} onTouchEnd={manejarTouchEnd}>
        {dias.map((dia, i) => {
          const iso = aISO(dia);
          const esHoy = iso === hoy;
          const esFinDeSemana = i >= 5;
          return (
            <div
              key={iso}
              className={[
                'agenda-col',
                'agenda-col-dia',
                i === diaMovilIndex ? 'agenda-col-activa-mobile' : '',
                esFinDeSemana ? 'agenda-col-finde' : '',
                colDragOver === iso ? 'agenda-col-dragover' : '',
              ].filter(Boolean).join(' ')}
              onDragEnter={(e) => manejarDragEnter(e, iso)}
              onDragOver={(e) => manejarDragOver(e, iso)}
              onDragLeave={() => setColDragOver((actual) => (actual === iso ? null : actual))}
              onDrop={(e) => manejarDrop(e, iso)}
            >
              <div className={['agenda-col-header', esHoy ? 'agenda-col-header-hoy' : ''].filter(Boolean).join(' ')}>
                {DIAS_SEMANA[i].toUpperCase()} {dia.getDate()}
              </div>
              <div className="agenda-col-body">
                {tareasPorDia[i].length === 0 && <div className="agenda-col-vacia">—</div>}
                {tareasPorDia[i].map((t) => (
                  <AgendaCard
                    key={t.id}
                    tarea={t}
                    onAbrir={onAbrir}
                    draggable
                    onDragStart={manejarDragStart}
                  />
                ))}
              </div>
            </div>
          );
        })}

        <div className="agenda-col agenda-col-sinfecha">
          <div className="agenda-col-header agenda-col-header-sinfecha" onClick={() => setSinFechaAbierta((v) => !v)}>
            Sin fecha ({sinFecha.length})
          </div>
          {sinFechaAbierta && (
            <div className="agenda-col-body">
              {sinFecha.length === 0 && <div className="agenda-col-vacia">—</div>}
              {sinFecha.map((t) => (
                <AgendaCard key={t.id} tarea={t} onAbrir={onAbrir} draggable onDragStart={manejarDragStart} />
              ))}
            </div>
          )}
        </div>
      </div>

      {toast && (
        <div className={`agenda-toast ${toast.error ? 'agenda-toast-error' : ''}`}>{toast.texto}</div>
      )}
    </div>
  );
}
