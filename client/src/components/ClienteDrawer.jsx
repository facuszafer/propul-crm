// ---------------------------------------------------------------------------
// ClienteDrawer.jsx — Panel lateral de detalle de un cliente (empresa).
//
// Se abre desde el Pipeline al hacer click en una tarjeta. Arriba, la etapa
// del cliente (se puede cambiar acá: es la forma de moverlo en mobile).
// Después: checklist "Para tener", tareas, archivos/links y el historial
// combinado de interacciones de todas sus tareas, más nueva primero.
// Cada tarea abre el modal de edición normal; el botón "Nueva interacción"
// permite registrar una interacción sin entrar a una tarea puntual.
// ---------------------------------------------------------------------------

import { useEffect, useMemo, useState } from 'react';
import { api } from '../api.js';
import { ETAPAS, SUBETAPAS, claseEstado, estaVencida, fechaCorta, haceTiempo, porUrgencia } from '../utils.js';
import ClienteChecklist from './ClienteChecklist.jsx';
import ClienteAdjuntos from './ClienteAdjuntos.jsx';

const TIPOS_INTERACCION = ['Llamada', 'Mail', 'Reunión', 'WhatsApp', 'Nota'];

export default function ClienteDrawer({ empresa, cliente, tareas, onCerrar, onAbrirTarea, onMover, onNuevaTarea }) {
  const tareasCliente = useMemo(
    () => tareas.filter((t) => t.empresa === empresa).sort(porUrgencia),
    [tareas, empresa]
  );
  const activas = tareasCliente.filter((t) => t.estado !== 'Completada');
  const pendientes = activas.length;
  const completadas = tareasCliente.length - pendientes;

  const [interacciones, setInteracciones] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState(null);

  const [mostrarForm, setMostrarForm] = useState(false);
  const [form, setForm] = useState({ tarea_id: '', tipo: 'Llamada', descripcion: '' });

  // Trae y combina el historial de todas las tareas de la empresa.
  async function cargarInteracciones() {
    setCargando(true);
    try {
      const listas = await Promise.all(
        tareasCliente.map((t) => api.getInteracciones(t.id).then((lista) => lista.map((i) => ({ ...i, tarea: t }))))
      );
      const todas = listas.flat().sort((a, b) => b.fecha.localeCompare(a.fecha));
      setInteracciones(todas);
      setError(null);
    } catch (e) {
      setError(e.message);
    } finally {
      setCargando(false);
    }
  }

  useEffect(() => {
    cargarInteracciones();
    setMostrarForm(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [empresa]);

  // Cerrar con la tecla Escape.
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onCerrar();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onCerrar]);

  function abrirFormNuevaInteraccion() {
    setForm({ tarea_id: activas[0]?.id ?? '', tipo: 'Llamada', descripcion: '' });
    setMostrarForm(true);
  }

  async function guardarInteraccion(e) {
    e.preventDefault();
    if (!form.tarea_id) {
      setError('Elegí a qué tarea asociar la interacción.');
      return;
    }
    try {
      await api.crearInteraccion(form.tarea_id, { tipo: form.tipo, descripcion: form.descripcion });
      setMostrarForm(false);
      await cargarInteracciones();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    // Click en el fondo oscuro cierra; click adentro del drawer no (stopPropagation).
    <div className="drawer-fondo" onClick={onCerrar}>
      <div className="drawer" onClick={(e) => e.stopPropagation()}>
        <div className="drawer-header">
          <div className="drawer-header-top">
            <h2>{empresa}</h2>
            <button className="modal-cerrar" onClick={onCerrar} aria-label="Cerrar">✕</button>
          </div>
          <p className="drawer-stats">
            {tareasCliente.length} tarea{tareasCliente.length === 1 ? '' : 's'} · {pendientes} pendiente
            {pendientes === 1 ? '' : 's'} · {completadas} completada{completadas === 1 ? '' : 's'}
          </p>
          {cliente && (
            <div className="drawer-etapa">
              <label>
                <span>Etapa</span>
                <select
                  value={cliente.etapa}
                  onChange={(e) => onMover(empresa, e.target.value, null)}
                >
                  {ETAPAS.map((et) => <option key={et.id} value={et.id}>{et.nombre}</option>)}
                </select>
              </label>
              {cliente.etapa === 'presentadas' && (
                <label>
                  <span>Tipo</span>
                  <select
                    value={cliente.subetapa ?? 'presupuesto'}
                    onChange={(e) => onMover(empresa, 'presentadas', e.target.value)}
                  >
                    {SUBETAPAS.map((s) => <option key={s.id} value={s.id}>{s.nombre.replace(/s$/, '')}</option>)}
                  </select>
                </label>
              )}
            </div>
          )}
        </div>

        <div className="drawer-body">
          {error && <p className="modal-error">⚠️ {error}</p>}

          <ClienteChecklist empresa={empresa} />

          <section className="drawer-seccion">
            <div className="drawer-seccion-header">
              <h3>Tareas</h3>
              <button type="button" className="btn-secundario btn-nueva-interaccion" onClick={() => onNuevaTarea(empresa)}>
                + Nueva tarea
              </button>
            </div>
            {tareasCliente.length === 0 ? (
              <p className="interacciones-vacio">Este cliente no tiene tareas.</p>
            ) : (
              <div className="drawer-tareas">
                {tareasCliente.map((t) => (
                  <div className="cliente-tarea drawer-tarea" key={t.id} onClick={() => onAbrirTarea(t)}>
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
                    {t.detalle && <div className="cliente-tarea-detalle drawer-tarea-detalle">{t.detalle}</div>}
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="drawer-seccion drawer-adjuntos">
            <ClienteAdjuntos empresa={empresa} />
          </section>

          <section className="drawer-seccion">
            <div className="drawer-seccion-header">
              <h3>Historial completo</h3>
              <button
                type="button"
                className="btn-secundario btn-nueva-interaccion"
                onClick={abrirFormNuevaInteraccion}
                disabled={activas.length === 0}
                title={activas.length === 0 ? 'No hay tareas activas para asociar' : undefined}
              >
                + Nueva interacción
              </button>
            </div>

            {mostrarForm && (
              <form className="drawer-nueva-interaccion" onSubmit={guardarInteraccion}>
                <select
                  value={form.tarea_id}
                  onChange={(e) => setForm({ ...form, tarea_id: e.target.value })}
                >
                  {activas.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.accion || 'Sin definir'} {t.detalle ? `— ${t.detalle.slice(0, 40)}` : ''}
                    </option>
                  ))}
                </select>
                <div className="interaccion-form">
                  <select value={form.tipo} onChange={(e) => setForm({ ...form, tipo: e.target.value })}>
                    {TIPOS_INTERACCION.map((t) => <option key={t}>{t}</option>)}
                  </select>
                  <input
                    autoFocus
                    value={form.descripcion}
                    onChange={(e) => setForm({ ...form, descripcion: e.target.value })}
                    placeholder="¿Qué pasó? Ej: llamé, quedó en responder el lunes"
                  />
                </div>
                <div className="modal-acciones">
                  <span className="espaciador" />
                  <button type="button" className="btn-secundario" onClick={() => setMostrarForm(false)}>
                    Cancelar
                  </button>
                  <button type="submit" className="btn-primario">Guardar</button>
                </div>
              </form>
            )}

            {cargando ? (
              <p className="cargando-bloque"><span className="cargando-spinner" />Cargando historial…</p>
            ) : interacciones.length === 0 ? (
              <p className="interacciones-vacio">Sin interacciones registradas todavía.</p>
            ) : (
              <ul className="interaccion-lista drawer-historial">
                {interacciones.map((i) => (
                  <li key={i.id}>
                    <div className="interaccion-meta">
                      <span className="tag-accion">{i.tipo}</span>
                      <span className="interaccion-fecha">{haceTiempo(i.fecha)}</span>
                    </div>
                    {i.descripcion && <p>{i.descripcion}</p>}
                    <button type="button" className="drawer-historial-tarea" onClick={() => onAbrirTarea(i.tarea)}>
                      {i.tarea.accion || 'Sin definir'}{i.tarea.detalle ? ` — ${i.tarea.detalle}` : ''}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
