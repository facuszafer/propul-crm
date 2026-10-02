// Tablero kanban: tres columnas por estado, tarjetas ordenadas por urgencia
// (vencidas primero, después P1 → P3).
// En mobile las columnas colapsan a una sola: el selector de estado permite
// elegir cuál mostrar en vez de scrollear las tres apiladas.
import { useState } from 'react';
import TareaCard from './TareaCard.jsx';
import { ESTADOS, porUrgencia } from '../utils.js';

export default function VistaKanban({ tareas, onAbrir, onAvanzar, onArchivar }) {
  const [estadoMobile, setEstadoMobile] = useState(ESTADOS[0]);

  return (
    <>
      <div className="kanban-selector-mobile">
        {ESTADOS.map((estado) => (
          <button
            key={estado}
            className={estado === estadoMobile ? 'activa' : ''}
            onClick={() => setEstadoMobile(estado)}
          >
            {estado}
            <span className="kanban-selector-contador">
              {tareas.filter((t) => t.estado === estado).length}
            </span>
          </button>
        ))}
      </div>

      <div className="kanban">
        {ESTADOS.map((estado) => {
          const columna = tareas.filter((t) => t.estado === estado).sort(porUrgencia);
          return (
            <div
              className={
                'kanban-col kanban-col--' + estado.toLowerCase().replaceAll(' ', '-') +
                (estado === estadoMobile ? ' kanban-col-activa-mobile' : '')
              }
              key={estado}
            >
              <div className="kanban-col-titulo">
                {estado}
                <span className="kanban-col-contador">{columna.length}</span>
              </div>
              <div className="kanban-cards">
                {columna.map((t) => (
                  <TareaCard key={t.id} tarea={t} onAbrir={onAbrir} onAvanzar={onAvanzar} onArchivar={onArchivar} />
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </>
  );
}
