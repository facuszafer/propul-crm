// Tablero kanban: tres columnas por estado, tarjetas ordenadas por urgencia
// (vencidas primero, después P1 → P3).
import TareaCard from './TareaCard.jsx';
import { ESTADOS, porUrgencia } from '../utils.js';

export default function VistaKanban({ tareas, onAbrir, onAvanzar }) {
  return (
    <div className="kanban">
      {ESTADOS.map((estado) => {
        const columna = tareas.filter((t) => t.estado === estado).sort(porUrgencia);
        return (
          <div className="kanban-col" key={estado}>
            <div className="kanban-col-titulo">
              {estado}
              <span className="kanban-col-contador">{columna.length}</span>
            </div>
            <div className="kanban-cards">
              {columna.map((t) => (
                <TareaCard key={t.id} tarea={t} onAbrir={onAbrir} onAvanzar={onAvanzar} />
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}
