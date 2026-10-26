// ---------------------------------------------------------------------------
// ClienteChecklist.jsx — "Para tener": lista libre de lo que hace falta
// reunir para un cliente (OC, artes, fotos, factura…). Arranca vacía; cada
// cliente arma la suya. Tildar/destildar es optimista y se revierte si falla.
// ---------------------------------------------------------------------------

import { useEffect, useState } from 'react';
import { api } from '../api.js';
import { IconTrash } from './icons.jsx';

export default function ClienteChecklist({ empresa }) {
  const [items, setItems] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [nuevo, setNuevo] = useState('');
  const [error, setError] = useState(null);

  useEffect(() => {
    setCargando(true);
    api.getChecklist(empresa)
      .then((lista) => { setItems(lista); setError(null); })
      .catch((e) => setError(e.message))
      .finally(() => setCargando(false));
  }, [empresa]);

  async function agregar(e) {
    e.preventDefault();
    const texto = nuevo.trim();
    if (!texto) return;
    try {
      const item = await api.crearItemChecklist(empresa, texto);
      setItems((prev) => [...prev, item]);
      setNuevo('');
      setError(null);
    } catch (err) {
      setError(err.message);
    }
  }

  async function alternar(item) {
    setItems((prev) => prev.map((i) => (i.id === item.id ? { ...i, hecho: !i.hecho } : i)));
    try {
      await api.editarItemChecklist(empresa, item.id, { hecho: !item.hecho });
    } catch (err) {
      setItems((prev) => prev.map((i) => (i.id === item.id ? item : i)));
      setError(err.message);
    }
  }

  async function borrar(item) {
    const antes = items;
    setItems((prev) => prev.filter((i) => i.id !== item.id));
    try {
      await api.borrarItemChecklist(empresa, item.id);
    } catch (err) {
      setItems(antes);
      setError(err.message);
    }
  }

  const hechos = items.filter((i) => i.hecho).length;

  return (
    <section className="drawer-seccion">
      <div className="drawer-seccion-header">
        <h3>Para tener</h3>
        {items.length > 0 && (
          <span className={`check-resumen ${hechos === items.length ? 'check-resumen--completo' : ''}`}>
            {hechos} de {items.length}
          </span>
        )}
      </div>

      {error && <p className="modal-error">{error}</p>}

      {cargando ? (
        <p className="cargando-bloque"><span className="cargando-spinner" />Cargando…</p>
      ) : (
        <>
          {items.length === 0 && (
            <p className="interacciones-vacio">
              Sumá lo que hace falta reunir: OC, artes, fotos, factura…
            </p>
          )}
          {items.length > 0 && (
            <ul className="check-lista">
              {items.map((item) => (
                <li key={item.id} className={item.hecho ? 'hecho' : ''}>
                  <label>
                    <input type="checkbox" checked={item.hecho} onChange={() => alternar(item)} />
                    <span>{item.texto}</span>
                  </label>
                  <button
                    type="button"
                    className="check-borrar"
                    onClick={() => borrar(item)}
                    aria-label={`Quitar "${item.texto}"`}
                  >
                    <IconTrash />
                  </button>
                </li>
              ))}
            </ul>
          )}
          <form className="check-nuevo" onSubmit={agregar}>
            <input
              value={nuevo}
              onChange={(e) => setNuevo(e.target.value)}
              placeholder="Agregar ítem y Enter"
              aria-label="Nuevo ítem del checklist"
            />
          </form>
        </>
      )}
    </section>
  );
}
