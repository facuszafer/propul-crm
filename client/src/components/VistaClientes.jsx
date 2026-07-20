// Vista Clientes: tarjetas agrupadas por empresa, con contador de
// pendientes/total y las tareas adentro ordenadas por urgencia.
// Las empresas con más urgencia (P1 pendientes) van primero.
// Click en la tarjeta abre el drawer de detalle del cliente (no el modal
// de tarea): el detalle de cada tarea puntual se abre desde ahí.
import { claseEstado, estaVencida, fechaCorta, porUrgencia } from '../utils.js';
import ClienteAdjuntos from './ClienteAdjuntos.jsx';

export default function VistaClientes({ tareas, onAbrirCliente }) {
  // Agrupamos las tareas (ya filtradas) por empresa.
  const grupos = new Map();
  for (const t of tareas) {
    if (!grupos.has(t.empresa)) grupos.set(t.empresa, []);
    grupos.get(t.empresa).push(t);
  }

  // Orden de las tarjetas: la empresa cuya tarea más urgente sea más urgente, primero.
  const clientes = [...grupos.entries()]
    .map(([empresa, lista]) => ({ empresa, lista: lista.sort(porUrgencia) }))
    .sort((a, b) => porUrgencia(a.lista[0], b.lista[0]));

  return (
    <div className="clientes">
      {clientes.map(({ empresa, lista }) => {
        const pendientes = lista.filter((t) => t.estado !== 'Completada').length;
        return (
          <div className="cliente-card" key={empresa} onClick={() => onAbrirCliente(empresa)}>
            <div className="cliente-header">
              <span className="cliente-nombre">{empresa}</span>
              <span className="cliente-contador">
                <span className="pendientes">{pendientes} pendientes</span> / {lista.length}
              </span>
            </div>
            <div className="cliente-tareas">
              {lista.map((t) => (
                <div className="cliente-tarea" key={t.id}>
                  <div className="cliente-tarea-meta">
                    <span className={`chip chip-${t.prioridad.toLowerCase()}`}>{t.prioridad}</span>
                    <span className={`tag-accion ${t.accion ? '' : 'sin-definir'}`}>
                      {t.accion || 'Sin definir'}
                    </span>
                    <span className={`chip ${claseEstado(t.estado)}`}>{t.estado}</span>
                    {estaVencida(t) && (
                      <span className="chip chip-vencida">⚠ Vencida {fechaCorta(t.fecha_vencimiento)}</span>
                    )}
                  </div>
                  {t.detalle && <div className="cliente-tarea-detalle">{t.detalle}</div>}
                </div>
              ))}
            </div>
            <ClienteAdjuntos empresa={empresa} />
          </div>
        );
      })}
    </div>
  );
}
