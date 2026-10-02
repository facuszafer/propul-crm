// ---------------------------------------------------------------------------
// VistaArchivadas.jsx — Listado de tareas archivadas.
//
// Trae su propio dataset desde /api/tareas/archivadas (no vive en el estado
// global de App, porque las vistas activas trabajan solo con las no
// archivadas). Permite desarchivar o eliminar definitivamente.
// Al cambiar algo, recarga su lista y avisa a App para refrescar stats.
// ---------------------------------------------------------------------------

import { useEffect, useState } from 'react';
import { api } from '../api.js';
import { claseEstado, fechaCorta } from '../utils.js';

export default function VistaArchivadas({ onCambio, onNotificar }) {
  const [archivadas, setArchivadas] = useState([]);
  const [error, setError] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [confirmandoBorrado, setConfirmandoBorrado] = useState(null); // id de la tarea en confirmación

  async function cargar() {
    try {
      setCargando(true);
      setArchivadas(await api.getTareasArchivadas());
      setError(null);
    } catch (e) {
      setError(e.message);
    } finally {
      setCargando(false);
    }
  }

  useEffect(() => {
    cargar();
  }, []);

  // SSE: cuando alguien archiva/edita algo también se refleja acá.
  useEffect(() => {
    const eventos = new EventSource('/api/events');
    eventos.onmessage = () => cargar();
    return () => eventos.close();
  }, []);

  async function desarchivar(t) {
    try {
      await api.desarchivarTarea(t.id);
      await cargar();
      onCambio?.();
      onNotificar?.(`${t.empresa} restaurada`);
    } catch (e) {
      setError(e.message);
    }
  }

  async function eliminar(t) {
    try {
      await api.borrarTarea(t.id);
      setConfirmandoBorrado(null);
      await cargar();
      onCambio?.();
      onNotificar?.(`${t.empresa} eliminada`);
    } catch (e) {
      setError(e.message);
    }
  }

  if (cargando) {
    return (
      <p className="cargando-bloque"><span className="cargando-spinner" />Cargando archivadas…</p>
    );
  }

  if (error) return <p className="sin-resultados">⚠️ {error}</p>;

  if (archivadas.length === 0) {
    return (
      <div className="archivadas-vacio">
        <div className="archivadas-vacio-ico" aria-hidden="true">📦</div>
        <h3>No hay tareas archivadas</h3>
        <p>Las tareas que archives aparecen acá. No se pierden ni cuentan en los totales del header, y las podés restaurar cuando quieras.</p>
      </div>
    );
  }

  return (
    <div className="archivadas">
      <div className="archivadas-header">
        <h2>Tareas archivadas</h2>
        <span className="archivadas-contador">{archivadas.length}</span>
      </div>

      <ul className="archivadas-lista">
        {archivadas.map((t) => (
          <li key={t.id} className="archivadas-item">
            <div className="archivadas-item-main">
              <div className="archivadas-item-top">
                <span className="archivadas-item-empresa">{t.empresa}</span>
                <span className={`chip chip-${t.prioridad.toLowerCase()}`}>{t.prioridad}</span>
                <span className={`chip ${claseEstado(t.estado)}`}>{t.estado}</span>
              </div>
              <div className="archivadas-item-meta">
                {t.accion && <span className="tag-accion">{t.accion}</span>}
                {t.responsable && <span className="archivadas-item-responsable">{t.responsable}</span>}
                {t.fecha_vencimiento && (
                  <span className="archivadas-item-fecha">Vencía {fechaCorta(t.fecha_vencimiento)}</span>
                )}
                {t.archivada_at && (
                  <span className="archivadas-item-fecha">Archivada {formatearFechaCorta(t.archivada_at)}</span>
                )}
              </div>
              {t.detalle && <p className="archivadas-item-detalle">{t.detalle}</p>}
            </div>

            <div className="archivadas-item-acciones">
              <button
                type="button"
                className="btn-secundario"
                onClick={() => desarchivar(t)}
                title="Volver a mostrar la tarea en las vistas activas"
              >
                ↩ Desarchivar
              </button>
              {confirmandoBorrado === t.id ? (
                <span className="confirmar-borrado">
                  ¿Eliminar definitivamente?
                  <button type="button" className="btn-borrar" onClick={() => eliminar(t)}>Sí</button>
                  <button type="button" className="btn-secundario" onClick={() => setConfirmandoBorrado(null)}>No</button>
                </span>
              ) : (
                <button
                  type="button"
                  className="btn-borrar"
                  onClick={() => setConfirmandoBorrado(t.id)}
                  title="Eliminar la tarea y su historial para siempre"
                >
                  Eliminar
                </button>
              )}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

// "2026-10-02T15:12:00Z" → "02/10"
function formatearFechaCorta(fecha) {
  const d = new Date(fecha.includes('T') ? fecha : fecha.replace(' ', 'T') + 'Z');
  if (isNaN(d)) return '';
  return d.toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit' });
}
