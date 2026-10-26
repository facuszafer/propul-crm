// ---------------------------------------------------------------------------
// VistaPipeline.jsx — Pantalla principal: cada cliente en su etapa comercial.
//
// Seis columnas (Prospección → Activas, más Networking aparte). Cada tarjeta
// muestra solo lo necesario para decidir: empresa, próximo paso con su fecha
// y el avance del checklist. Todo lo demás vive en el drawer del cliente.
// Los clientes se mueven de etapa arrastrando la tarjeta (desktop) o desde el
// selector del drawer (mobile). Presentadas se divide en Presupuestos y
// Campañas, y cada grupo es su propia zona para soltar.
// ---------------------------------------------------------------------------

import { useMemo, useState } from 'react';
import { ETAPAS, SUBETAPAS, estaVencida, fechaCorta, porUrgencia } from '../utils.js';
import { IconPlus } from './icons.jsx';

const TIPO_CLIENTE = 'application/x-cliente';

export default function VistaPipeline({ clientes, tareas, busqueda, onAbrirCliente, onMover, onCrear }) {
  const [etapaMobile, setEtapaMobile] = useState('contactar');
  const [arrastrando, setArrastrando] = useState(null); // empresa en vuelo
  const [zonaActiva, setZonaActiva] = useState(null); // "etapa" o "etapa:subetapa"
  const [agregandoEn, setAgregandoEn] = useState(null); // zona con el input de alta abierto

  // Próximo paso de cada empresa: su tarea pendiente más urgente.
  const porEmpresa = useMemo(() => {
    const mapa = new Map();
    for (const t of tareas) {
      if (!mapa.has(t.empresa)) mapa.set(t.empresa, []);
      mapa.get(t.empresa).push(t);
    }
    return mapa;
  }, [tareas]);

  // Empresas con tareas que todavía no están en el pipeline: se sugieren al
  // agregar un cliente a una columna.
  const sinUbicar = useMemo(() => {
    const ubicadas = new Set(clientes.map((c) => c.empresa));
    return [...porEmpresa.keys()].filter((e) => !ubicadas.has(e)).sort((a, b) => a.localeCompare(b));
  }, [porEmpresa, clientes]);

  const q = busqueda.trim().toLowerCase();
  const visibles = clientes
    .map((c) => {
      const lista = porEmpresa.get(c.empresa) ?? [];
      const pendientes = lista.filter((t) => t.estado !== 'Completada').sort(porUrgencia);
      return { ...c, lista, proximo: pendientes[0] ?? null };
    })
    .filter((c) => {
      if (!q) return true;
      const texto = [c.empresa, ...c.lista.flatMap((t) => [t.accion, t.detalle, t.responsable])]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return texto.includes(q);
    })
    .sort(ordenCliente);

  const enZona = (etapa, subetapa) =>
    visibles.filter((c) => c.etapa === etapa && (!subetapa || (c.subetapa ?? 'presupuesto') === subetapa));

  // --- Drag & drop -------------------------------------------------------

  function alSoltar(e, etapa, subetapa = null) {
    e.preventDefault();
    const empresa = e.dataTransfer.getData(TIPO_CLIENTE);
    setZonaActiva(null);
    setArrastrando(null);
    if (!empresa) return;
    const cliente = clientes.find((c) => c.empresa === empresa);
    if (!cliente) return;
    if (cliente.etapa === etapa && (cliente.subetapa ?? null) === (subetapa ?? (etapa === 'presentadas' ? 'presupuesto' : null))) return;
    onMover(empresa, etapa, subetapa);
  }

  function propsZona(etapa, subetapa = null) {
    const id = subetapa ? `${etapa}:${subetapa}` : etapa;
    return {
      onDragOver: (e) => {
        if (!arrastrando) return;
        e.preventDefault();
        e.stopPropagation();
        if (zonaActiva !== id) setZonaActiva(id);
      },
      onDragLeave: (e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setZonaActiva((z) => (z === id ? null : z));
      },
      onDrop: (e) => {
        e.stopPropagation();
        alSoltar(e, etapa, subetapa);
      },
      'data-sobre': zonaActiva === id ? 'si' : undefined,
    };
  }

  // --- Render --------------------------------------------------------------

  function renderLista(lista, etapa, subetapa = null) {
    const zona = subetapa ? `${etapa}:${subetapa}` : etapa;
    return (
      <div className="pipe-lista">
        {lista.map((c) => (
          <TarjetaCliente
            key={c.empresa}
            cliente={c}
            levantada={arrastrando === c.empresa}
            onAbrir={() => onAbrirCliente(c.empresa)}
            onDragStart={(e) => {
              e.dataTransfer.effectAllowed = 'move';
              e.dataTransfer.setData(TIPO_CLIENTE, c.empresa);
              setArrastrando(c.empresa);
            }}
            onDragEnd={() => {
              setArrastrando(null);
              setZonaActiva(null);
            }}
          />
        ))}

        {lista.length === 0 && !arrastrando && agregandoEn !== zona && (
          <p className="pipe-vacio">{q ? 'Sin coincidencias' : 'Sin clientes'}</p>
        )}

        {agregandoEn === zona ? (
          <FormAlta
            sugerencias={sinUbicar}
            onCancelar={() => setAgregandoEn(null)}
            onGuardar={async (empresa) => {
              await onCrear(empresa, etapa, subetapa);
              setAgregandoEn(null);
            }}
          />
        ) : (
          <button type="button" className="pipe-agregar" onClick={() => setAgregandoEn(zona)}>
            <IconPlus size={14} /> Agregar cliente
          </button>
        )}
      </div>
    );
  }

  return (
    <>
      <div className="pipe-selector-mobile" role="tablist" aria-label="Etapa del pipeline">
        {ETAPAS.map((e) => (
          <button
            key={e.id}
            role="tab"
            aria-selected={e.id === etapaMobile}
            className={e.id === etapaMobile ? 'activa' : ''}
            onClick={() => setEtapaMobile(e.id)}
          >
            {e.nombre}
            <span className="pipe-selector-contador">{enZona(e.id).length}</span>
          </button>
        ))}
      </div>

      <div className={`pipe ${arrastrando ? 'pipe--arrastrando' : ''}`}>
        {ETAPAS.map((etapa) => {
          const total = enZona(etapa.id).length;
          const esPresentadas = etapa.id === 'presentadas';
          return (
            <section
              key={etapa.id}
              className={
                `pipe-col pipe-col--${etapa.id}` +
                (etapa.id === etapaMobile ? ' pipe-col-activa-mobile' : '')
              }
              {...(esPresentadas ? {} : propsZona(etapa.id))}
              aria-label={etapa.nombre}
            >
              <header className="pipe-col-header">
                <h2>
                  {etapa.nombre}
                  <span className="pipe-col-contador">{total}</span>
                </h2>
                <p>{etapa.ayuda}</p>
              </header>

              {esPresentadas
                ? SUBETAPAS.map((sub) => (
                    <div key={sub.id} className="pipe-grupo" {...propsZona(etapa.id, sub.id)}>
                      <h3 className="pipe-grupo-titulo">
                        {sub.nombre}
                        <span>{enZona(etapa.id, sub.id).length}</span>
                      </h3>
                      {renderLista(enZona(etapa.id, sub.id), etapa.id, sub.id)}
                    </div>
                  ))
                : renderLista(enZona(etapa.id), etapa.id)}
            </section>
          );
        })}
      </div>
    </>
  );
}

// Tarjeta: empresa, próximo paso (el detalle de la tarea más urgente; la
// acción sola repetiría lo que ya dice la columna) y, al pie, fecha y checklist.
function TarjetaCliente({ cliente, levantada, onAbrir, onDragStart, onDragEnd }) {
  const { empresa, proximo, checklist_total: total, checklist_hechos: hechos } = cliente;
  const vencida = proximo && estaVencida(proximo);
  const urgente = cliente.lista.some((t) => t.prioridad === 'P1' && t.estado !== 'Completada');

  return (
    <button
      type="button"
      className={`pipe-card ${levantada ? 'pipe-card--levantada' : ''}`}
      draggable
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
      onClick={onAbrir}
    >
      <span className="pipe-card-top">
        <span className="pipe-card-empresa">{empresa}</span>
        {urgente && <span className="chip chip-p1">P1</span>}
      </span>

      {proximo ? (
        <span className="pipe-card-paso">{proximo.detalle || proximo.accion || 'Tarea pendiente'}</span>
      ) : (
        <span className="pipe-card-paso pipe-card-paso--vacio">Sin próximo paso</span>
      )}

      {(proximo?.fecha_vencimiento || total > 0) && (
        <span className="pipe-card-pie">
          {proximo?.fecha_vencimiento && (
            <span className={`pipe-card-fecha ${vencida ? 'pipe-card-fecha--vencida' : ''}`}>
              {vencida ? 'Vencida ' : ''}{fechaCorta(proximo.fecha_vencimiento)}
            </span>
          )}
          {total > 0 && (
            <span
              className={`pipe-card-check ${hechos === total ? 'pipe-card-check--completo' : ''}`}
              title={`Para tener: ${hechos} de ${total}`}
            >
              <span className="pipe-card-barra" aria-hidden="true">
                <span style={{ transform: `scaleX(${hechos / total})` }} />
              </span>
              <span className="pipe-card-check-texto">{hechos}/{total}</span>
            </span>
          )}
        </span>
      )}
    </button>
  );
}

function FormAlta({ sugerencias, onGuardar, onCancelar }) {
  const [empresa, setEmpresa] = useState('');
  const [error, setError] = useState(null);
  const [guardando, setGuardando] = useState(false);

  async function enviar(e) {
    e.preventDefault();
    if (!empresa.trim()) return onCancelar();
    setGuardando(true);
    try {
      await onGuardar(empresa.trim());
    } catch (err) {
      setError(err.message);
      setGuardando(false);
    }
  }

  return (
    <form className="pipe-alta" onSubmit={enviar}>
      <input
        autoFocus
        value={empresa}
        onChange={(e) => { setEmpresa(e.target.value); setError(null); }}
        onKeyDown={(e) => e.key === 'Escape' && onCancelar()}
        onBlur={() => !empresa.trim() && onCancelar()}
        placeholder="Nombre de la empresa"
        aria-label="Nombre de la empresa"
        list="pipe-sin-ubicar"
        disabled={guardando}
      />
      <datalist id="pipe-sin-ubicar">
        {sugerencias.map((e) => <option key={e} value={e} />)}
      </datalist>
      {error && <p className="pipe-alta-error">{error}</p>}
    </form>
  );
}

// Primero los que tienen el próximo paso vencido o P1; después por fecha;
// los que no tienen tareas pendientes van al final, por nombre.
function ordenCliente(a, b) {
  if (a.proximo && !b.proximo) return -1;
  if (!a.proximo && b.proximo) return 1;
  if (a.proximo && b.proximo) return porUrgencia(a.proximo, b.proximo);
  return a.empresa.localeCompare(b.empresa);
}
