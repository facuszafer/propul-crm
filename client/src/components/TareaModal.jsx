// ---------------------------------------------------------------------------
// TareaModal.jsx — Modal de crear/editar tarea.
//
// - Si `tarea` es null: modo creación.
// - Si `tarea` tiene id: modo edición, con botón de eliminar (pide
//   confirmación) y la sección de historial de interacciones.
// - Los campos empresa y responsable usan <datalist> con los valores
//   existentes para no tipear de más (pero permiten valores nuevos).
// ---------------------------------------------------------------------------

import { useEffect, useState } from 'react';
import { api } from '../api.js';
import { aISO, sumarDias, valoresUnicos } from '../utils.js';

const ACCIONES = [
  'Envío de propuesta',
  'Seguimiento/Respuesta',
  'Llamar/Reunión',
  'Recabar información',
  'Administración',
  'En ejecución',
  'Networking/Relacional',
];

const TIPOS_INTERACCION = ['Llamada', 'Mail', 'Reunión', 'WhatsApp', 'Nota'];

export default function TareaModal({ tarea, tareas, onCerrar, onGuardado }) {
  const editando = Boolean(tarea?.id);

  const [form, setForm] = useState({
    empresa: tarea?.empresa ?? '',
    accion: tarea?.accion ?? '',
    prioridad: tarea?.prioridad ?? 'P3',
    responsable: tarea?.responsable ?? '',
    partner: tarea?.partner ?? '',
    estado: tarea?.estado ?? 'No iniciada',
    detalle: tarea?.detalle ?? '',
    fecha_vencimiento: tarea?.fecha_vencimiento ?? '',
  });
  const [error, setError] = useState(null);
  const [confirmandoBorrado, setConfirmandoBorrado] = useState(false);

  // Historial de interacciones (solo en edición).
  const [interacciones, setInteracciones] = useState([]);
  const [nuevaInteraccion, setNuevaInteraccion] = useState({ tipo: 'Llamada', descripcion: '' });

  useEffect(() => {
    if (editando) {
      api.getInteracciones(tarea.id).then(setInteracciones).catch(() => {});
    }
  }, [editando, tarea?.id]);

  // Cerrar con la tecla Escape.
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onCerrar();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onCerrar]);

  const set = (campo) => (e) => setForm({ ...form, [campo]: e.target.value });

  async function guardar(e) {
    e.preventDefault();
    try {
      if (editando) {
        await api.editarTarea(tarea.id, form);
      } else {
        await api.crearTarea(form);
      }
      onGuardado(editando ? 'Cambios guardados' : 'Tarea creada');
    } catch (err) {
      setError(err.message);
    }
  }

  async function borrar() {
    try {
      await api.borrarTarea(tarea.id);
      onGuardado('Tarea eliminada');
    } catch (err) {
      setError(err.message);
    }
  }

  async function archivar() {
    try {
      await api.archivarTarea(tarea.id);
      onGuardado('Tarea archivada');
    } catch (err) {
      setError(err.message);
    }
  }

  async function agregarInteraccion() {
    try {
      await api.crearInteraccion(tarea.id, nuevaInteraccion);
      setNuevaInteraccion({ tipo: 'Llamada', descripcion: '' });
      setInteracciones(await api.getInteracciones(tarea.id));
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    // Click en el fondo oscuro cierra; click adentro del modal no (stopPropagation).
    <div className="modal-fondo" onClick={onCerrar}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>{editando ? tarea.empresa : 'Nueva tarea'}</h2>
          <button className="modal-cerrar" onClick={onCerrar} aria-label="Cerrar">✕</button>
        </div>

        <form onSubmit={guardar}>
          <div className="modal-grid">
            <label className="campo campo-ancho">
              Empresa *
              <input
                required
                list="lista-empresas"
                value={form.empresa}
                onChange={set('empresa')}
                placeholder="Nombre del cliente"
              />
            </label>

            <label className="campo">
              Acción
              <select value={form.accion} onChange={set('accion')}>
                <option value="">Sin definir</option>
                {ACCIONES.map((a) => (
                  <option key={a} value={a}>{a}</option>
                ))}
              </select>
            </label>

            <label className="campo">
              Prioridad
              <select value={form.prioridad} onChange={set('prioridad')}>
                <option>P1</option>
                <option>P2</option>
                <option>P3</option>
              </select>
            </label>

            <label className="campo">
              Responsable
              <input
                list="lista-responsables"
                value={form.responsable}
                onChange={set('responsable')}
                placeholder="Persona del equipo"
              />
            </label>

            <label className="campo">
              Partner
              <input
                list="lista-partners"
                value={form.partner}
                onChange={set('partner')}
                placeholder="Ej: Propul"
              />
            </label>

            <label className="campo">
              Estado
              <select value={form.estado} onChange={set('estado')}>
                <option>No iniciada</option>
                <option>En curso</option>
                <option>Completada</option>
              </select>
            </label>

            <label className="campo">
              Vencimiento
              <input type="date" value={form.fecha_vencimiento} onChange={set('fecha_vencimiento')} />
              <div className="fecha-accesos-rapidos">
                <button type="button" onClick={() => setForm({ ...form, fecha_vencimiento: aISO(new Date()) })}>
                  Hoy
                </button>
                <button type="button" onClick={() => setForm({ ...form, fecha_vencimiento: aISO(sumarDias(new Date(), 1)) })}>
                  Mañana
                </button>
                <button type="button" onClick={() => setForm({ ...form, fecha_vencimiento: aISO(sumarDias(new Date(), 7)) })}>
                  En 1 semana
                </button>
              </div>
            </label>

            <label className="campo campo-ancho">
              Detalle
              <textarea rows="3" value={form.detalle} onChange={set('detalle')} placeholder="Notas libres" />
            </label>
          </div>

          {/* Datalists compartidos: sugieren valores existentes sin restringir */}
          <datalist id="lista-empresas">
            {valoresUnicos(tareas, 'empresa').map((e) => <option key={e} value={e} />)}
          </datalist>
          <datalist id="lista-responsables">
            {valoresUnicos(tareas, 'responsable').map((r) => <option key={r} value={r} />)}
          </datalist>
          <datalist id="lista-partners">
            {valoresUnicos(tareas, 'partner').map((p) => <option key={p} value={p} />)}
          </datalist>

          {error && <p className="modal-error">⚠️ {error}</p>}

          <div className="modal-acciones">
            {editando && !confirmandoBorrado && (
              <>
                <button
                  type="button"
                  className="btn-archivar"
                  onClick={archivar}
                  title="Guardarla en Archivado sin perder el historial"
                >
                  Archivar
                </button>
                <button type="button" className="btn-borrar" onClick={() => setConfirmandoBorrado(true)}>
                  Eliminar
                </button>
              </>
            )}
            {editando && confirmandoBorrado && (
              <span className="confirmar-borrado">
                ¿Seguro? Se borra también su historial.
                <button type="button" className="btn-borrar" onClick={borrar}>Sí, eliminar</button>
                <button type="button" className="btn-secundario" onClick={() => setConfirmandoBorrado(false)}>
                  No
                </button>
              </span>
            )}
            <span className="espaciador" />
            <button type="button" className="btn-secundario" onClick={onCerrar}>Cancelar</button>
            <button type="submit" className="btn-primario">
              {editando ? 'Guardar cambios' : 'Crear tarea'}
            </button>
          </div>
        </form>

        {/* --- Historial de interacciones (solo en edición) ------------------- */}
        {editando && (
          <div className="interacciones">
            <h3>Historial de interacciones</h3>

            <div className="interaccion-form">
              <select
                value={nuevaInteraccion.tipo}
                onChange={(e) => setNuevaInteraccion({ ...nuevaInteraccion, tipo: e.target.value })}
              >
                {TIPOS_INTERACCION.map((t) => <option key={t}>{t}</option>)}
              </select>
              <input
                value={nuevaInteraccion.descripcion}
                onChange={(e) => setNuevaInteraccion({ ...nuevaInteraccion, descripcion: e.target.value })}
                placeholder="¿Qué pasó? Ej: llamé, quedó en responder el lunes"
                onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), agregarInteraccion())}
              />
              <button type="button" className="btn-primario" onClick={agregarInteraccion}>
                Agregar
              </button>
            </div>

            {interacciones.length === 0 ? (
              <p className="interacciones-vacio">Sin interacciones registradas todavía.</p>
            ) : (
              <ul className="interaccion-lista">
                {interacciones.map((i) => (
                  <li key={i.id}>
                    <div className="interaccion-meta">
                      <span className="tag-accion">{i.tipo}</span>
                      <span className="interaccion-fecha">{formatearFecha(i.fecha)}</span>
                    </div>
                    {i.descripcion && <p>{i.descripcion}</p>}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

// "2026-07-15 13:39:45" (UTC de SQLite) → "15/07/2026 10:39" en hora local.
function formatearFecha(fecha) {
  const d = new Date(fecha.includes('T') ? fecha : fecha.replace(' ', 'T') + 'Z');
  if (isNaN(d)) return fecha;
  return d.toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit', year: 'numeric' }) +
    ' ' + d.toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' });
}
