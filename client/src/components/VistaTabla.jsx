// Tabla ordenable: click en un header ordena por esa columna,
// segundo click invierte el orden.
import { useState } from 'react';
import { claseEstado, estaVencida, fechaCorta } from '../utils.js';

const COLUMNAS = [
  { campo: 'empresa', label: 'Empresa' },
  { campo: 'accion', label: 'Acción' },
  { campo: 'prioridad', label: 'Prioridad' },
  { campo: 'responsable', label: 'Responsable' },
  { campo: 'partner', label: 'Partner' },
  { campo: 'estado', label: 'Estado' },
  { campo: 'fecha_vencimiento', label: 'Vence' },
  { campo: 'detalle', label: 'Detalle' },
];

export default function VistaTabla({ tareas, onAbrir }) {
  const [orden, setOrden] = useState({ campo: 'prioridad', asc: true });

  const clickHeader = (campo) => {
    setOrden((prev) =>
      prev.campo === campo ? { campo, asc: !prev.asc } : { campo, asc: true }
    );
  };

  const ordenadas = [...tareas].sort((a, b) => {
    // Los null van siempre al final, sin importar la dirección.
    const va = a[orden.campo];
    const vb = b[orden.campo];
    if (va == null && vb == null) return 0;
    if (va == null) return 1;
    if (vb == null) return -1;
    const cmp = String(va).localeCompare(String(vb), 'es', { numeric: true });
    return orden.asc ? cmp : -cmp;
  });

  return (
    <div className="tabla-wrap">
      <table className="tabla">
        <thead>
          <tr>
            {COLUMNAS.map(({ campo, label }) => (
              <th key={campo} onClick={() => clickHeader(campo)}>
                {label}
                {orden.campo === campo && (
                  <span className="flecha">{orden.asc ? '▲' : '▼'}</span>
                )}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {ordenadas.map((t) => (
            <tr key={t.id} className={estaVencida(t) ? 'fila-vencida' : ''} onClick={() => onAbrir(t)}>
              <td className="td-empresa">{t.empresa}</td>
              <td>
                <span className={`tag-accion ${t.accion ? '' : 'sin-definir'}`}>
                  {t.accion || 'Sin definir'}
                </span>
              </td>
              <td>
                <span className={`chip chip-${t.prioridad.toLowerCase()}`}>{t.prioridad}</span>
              </td>
              <td>{t.responsable || '—'}</td>
              <td>{t.partner || '—'}</td>
              <td>
                <span className={`chip ${claseEstado(t.estado)}`}>{t.estado}</span>
              </td>
              <td>
                {estaVencida(t) ? (
                  <span className="chip chip-vencida">⚠ {fechaCorta(t.fecha_vencimiento)}</span>
                ) : (
                  t.fecha_vencimiento ? fechaCorta(t.fecha_vencimiento) : '—'
                )}
              </td>
              <td className="td-detalle">{t.detalle || ''}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
