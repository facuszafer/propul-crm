// Tarjeta de tarea del kanban: empresa, prioridad, acción, responsable,
// detalle truncado y botón rápido para avanzar de estado.
export default function TareaCard({ tarea, onAbrir, onAvanzar }) {
  // Texto del botón según a qué estado avanza.
  const textoAvance = {
    'No iniciada': 'Iniciar →',
    'En curso': 'Completar ✓',
  }[tarea.estado];

  return (
    <div className="card" onClick={() => onAbrir(tarea)}>
      <div className="card-top">
        <span className="card-empresa">{tarea.empresa}</span>
        <span className={`chip chip-${tarea.prioridad.toLowerCase()}`}>{tarea.prioridad}</span>
      </div>

      <div className="card-meta">
        <span className={`tag-accion ${tarea.accion ? '' : 'sin-definir'}`}>
          {tarea.accion || 'Sin definir'}
        </span>
        {tarea.responsable && <span className="card-responsable">{tarea.responsable}</span>}
      </div>

      {tarea.detalle && <p className="card-detalle">{tarea.detalle}</p>}

      {textoAvance && (
        <div className="card-footer">
          <button
            className="btn-avanzar"
            onClick={(e) => {
              e.stopPropagation(); // que no abra el modal
              onAvanzar(tarea);
            }}
          >
            {textoAvance}
          </button>
        </div>
      )}
    </div>
  );
}
