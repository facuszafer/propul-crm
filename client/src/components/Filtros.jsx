// Filtros combinables: búsqueda libre + prioridad + responsable + acción.
// El estado vive en App para que persista al cambiar de vista.
import { valoresUnicos } from '../utils.js';

export default function Filtros({ tareas, filtros, onChange }) {
  // Las opciones salen de los datos reales (todas las tareas, sin filtrar,
  // para que un filtro activo no haga desaparecer las demás opciones).
  const responsables = valoresUnicos(tareas, 'responsable');
  const acciones = valoresUnicos(tareas, 'accion');

  const set = (campo) => (e) => onChange({ ...filtros, [campo]: e.target.value });
  const hayFiltros = filtros.q || filtros.prioridad || filtros.responsable || filtros.accion;

  return (
    <div className="filtros">
      <input
        type="search"
        placeholder="Buscar empresa, detalle…"
        value={filtros.q}
        onChange={set('q')}
      />

      <select value={filtros.prioridad} onChange={set('prioridad')}>
        <option value="">Prioridad</option>
        <option value="P1">P1</option>
        <option value="P2">P2</option>
        <option value="P3">P3</option>
      </select>

      <select value={filtros.responsable} onChange={set('responsable')}>
        <option value="">Responsable</option>
        {responsables.map((r) => (
          <option key={r} value={r}>{r}</option>
        ))}
      </select>

      <select value={filtros.accion} onChange={set('accion')}>
        <option value="">Acción</option>
        {acciones.map((a) => (
          <option key={a} value={a}>{a}</option>
        ))}
      </select>

      {hayFiltros && (
        <button
          className="btn-limpiar"
          onClick={() => onChange({ q: '', prioridad: '', responsable: '', accion: '' })}
        >
          Limpiar
        </button>
      )}
    </div>
  );
}
