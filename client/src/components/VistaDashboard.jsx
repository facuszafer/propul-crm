// ---------------------------------------------------------------------------
// VistaDashboard.jsx — Vista por defecto: resumen accionable en una sola
// pantalla. Trae sus datos con una única llamada a GET /api/dashboard
// (la fila de stats del header se sigue manejando aparte, en App/Header).
// ---------------------------------------------------------------------------

import { useEffect, useState } from 'react';
import { api } from '../api.js';
import { claseEstado, estaVencida, fechaCorta, haceTiempo } from '../utils.js';

export default function VistaDashboard({ onAbrir, onVerTodas }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    api.getDashboard().then(setData).catch((e) => setError(e.message));
  }, []);

  if (error) return <p className="sin-resultados">⚠️ {error}</p>;
  if (!data) return <p className="sin-resultados">Cargando…</p>;

  const { tareasUrgentes, totalUrgentes, cargaPorResponsable, actividadReciente, p1SinFecha } = data;
  const maxCarga = Math.max(1, ...cargaPorResponsable.map((c) => c.cantidad));

  return (
    <div className="dashboard">
      <section className="dash-panel">
        <h3>Tareas vencidas o por vencer</h3>
        {tareasUrgentes.length === 0 ? (
          <p className="dash-vacio">Sin tareas vencidas ni próximas a vencer 🎉</p>
        ) : (
          <ul className="dash-lista">
            {tareasUrgentes.map((t) => (
              <li className="dash-item" key={t.id} onClick={() => onAbrir(t)}>
                <div className="dash-item-top">
                  <span className="dash-item-empresa">{t.empresa}</span>
                  <span className={`chip chip-${t.prioridad.toLowerCase()}`}>{t.prioridad}</span>
                </div>
                <div className="dash-item-meta">
                  <span className={`tag-accion ${t.accion ? '' : 'sin-definir'}`}>
                    {t.accion || 'Sin definir'}
                  </span>
                  {estaVencida(t) ? (
                    <span className="chip chip-vencida">⚠ Vencida {fechaCorta(t.fecha_vencimiento)}</span>
                  ) : (
                    <span className="chip chip-vence">Vence {fechaCorta(t.fecha_vencimiento)}</span>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
        {tareasUrgentes.length > 0 && (
          <button className="dash-ver-todas" onClick={onVerTodas}>
            Ver todas ({totalUrgentes}) →
          </button>
        )}
      </section>

      <section className="dash-panel">
        <h3>Carga por responsable</h3>
        {cargaPorResponsable.length === 0 ? (
          <p className="dash-vacio">No hay tareas pendientes asignadas.</p>
        ) : (
          <div className="dash-barras">
            {cargaPorResponsable.map((c, i) => (
              <div className="dash-barra-fila" key={c.responsable}>
                <span className="dash-barra-label">{c.responsable}</span>
                <div className="dash-barra-pista">
                  <div
                    className={`dash-barra ${i === 0 ? 'dash-barra-max' : ''}`}
                    style={{ width: `${(c.cantidad / maxCarga) * 100}%` }}
                  />
                </div>
                <span className="dash-barra-valor">{c.cantidad}</span>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="dash-panel">
        <h3>Actividad reciente</h3>
        {actividadReciente.length === 0 ? (
          <p className="dash-vacio">Todavía no hay interacciones registradas.</p>
        ) : (
          <ul className="dash-lista">
            {actividadReciente.map((a) => (
              <li className="dash-actividad-item" key={a.id}>
                <div className="dash-item-top">
                  <span className="dash-item-empresa">{a.empresa}</span>
                  <span className="tag-accion">{a.tipo}</span>
                </div>
                {a.descripcion && <p className="dash-actividad-desc">{a.descripcion}</p>}
                <span className="dash-actividad-tiempo">{haceTiempo(a.fecha)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="dash-panel">
        <h3>P1 sin fecha de vencimiento</h3>
        {p1SinFecha.length === 0 ? (
          <p className="dash-vacio">Todas las P1 tienen fecha asignada 👍</p>
        ) : (
          <ul className="dash-lista">
            {p1SinFecha.map((t) => (
              <li className="dash-item" key={t.id} onClick={() => onAbrir(t)}>
                <div className="dash-item-top">
                  <span className="dash-item-empresa">{t.empresa}</span>
                  <span className={`chip ${claseEstado(t.estado)}`}>{t.estado}</span>
                </div>
                <div className="dash-item-meta">
                  <span className={`tag-accion ${t.accion ? '' : 'sin-definir'}`}>
                    {t.accion || 'Sin definir'}
                  </span>
                  {t.responsable && <span className="card-responsable">{t.responsable}</span>}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
