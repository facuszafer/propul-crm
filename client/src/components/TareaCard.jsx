// Tarjeta de tarea del kanban: empresa, prioridad, acción, responsable,
// detalle truncado, indicador de vencimiento y botón rápido de estado.
import { estaVencida, fechaCorta } from '../utils.js';

export default function TareaCard({ tarea, onAbrir, onAvanzar, onArchivar }) {
  const vencida = estaVencida(tarea);
  // Texto del botón según a qué estado avanza.
  const textoAvance = {
    'No iniciada': 'Iniciar →',
    'En curso': 'Completar ✓',
  }[tarea.estado];

  return (
    <div className={`card ${vencida ? 'card-vencida' : ''}`} onClick={() => onAbrir(tarea)}>
      <div className="card-top">
        <span className="card-empresa">{tarea.empresa}</span>
        <span className={`chip chip-${tarea.prioridad.toLowerCase()}`}>{tarea.prioridad}</span>
      </div>

      <div className="card-meta">
        <span className={`tag-accion ${tarea.accion ? '' : 'sin-definir'}`}>
          {tarea.accion || 'Sin definir'}
        </span>
        {tarea.responsable && <span className="card-responsable">{tarea.responsable}</span>}
        {vencida && <span className="chip chip-vencida">⚠ Vencida {fechaCorta(tarea.fecha_vencimiento)}</span>}
        {!vencida && tarea.fecha_vencimiento && tarea.estado !== 'Completada' && (
          <span className="chip chip-vence">Vence {fechaCorta(tarea.fecha_vencimiento)}</span>
        )}
      </div>

      {tarea.detalle && <p className="card-detalle">{tarea.detalle}</p>}

      <div className="card-footer">
        {textoAvance && (
          <button
            className="btn-avanzar"
            onClick={(e) => {
              e.stopPropagation(); // que no abra el modal
              onAvanzar(tarea);
            }}
          >
            {textoAvance}
          </button>
        )}
        <button
          className="btn-archivar-card"
          title="Archivar: la saca de las vistas activas sin borrarla"
          onClick={(e) => {
            e.stopPropagation();
            onArchivar(tarea);
          }}
        >
          Archivar
        </button>
      </div>
    </div>
  );
}
