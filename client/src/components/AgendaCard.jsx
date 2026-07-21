// Tarjeta compacta de tarea para la vista Agenda: franja de prioridad a la
// izquierda, empresa + acción, pill de estado y resaltado si está vencida.
import { claseEstado, estaVencida } from '../utils.js';

export default function AgendaCard({ tarea, onAbrir, draggable, onDragStart, onDragEnd }) {
  const vencida = estaVencida(tarea);
  const completada = tarea.estado === 'Completada';

  return (
    <div
      className={[
        'agenda-card',
        `agenda-card-${tarea.prioridad.toLowerCase()}`,
        vencida ? 'agenda-card-vencida' : '',
        completada ? 'agenda-card-completada' : '',
      ].filter(Boolean).join(' ')}
      onClick={() => onAbrir(tarea)}
      draggable={draggable}
      onDragStart={draggable ? (e) => onDragStart(e, tarea) : undefined}
      onDragEnd={draggable ? onDragEnd : undefined}
    >
      <span className={`chip ${claseEstado(tarea.estado)} agenda-card-pill`}>{tarea.estado}</span>
      <div className="agenda-card-empresa">
        {vencida && <span className="agenda-card-alerta">⚠ </span>}
        {tarea.empresa}
      </div>
      {tarea.accion && <div className="agenda-card-accion">{tarea.accion}</div>}
    </div>
  );
}
