// ---------------------------------------------------------------------------
// ClienteAdjuntos.jsx — Acordeón "Archivos" + "Links" dentro de cada card de
// la vista Clientes. Vive adentro de un <div onClick={stopPropagation}> en
// VistaClientes para no disparar el onClick de la card (que abre el drawer).
//
// Cada sección es independiente: se puede tener las dos abiertas a la vez,
// y el estado de apertura se persiste en localStorage por empresa.
// ---------------------------------------------------------------------------

import { useEffect, useRef, useState } from 'react';
import { api } from '../api.js';
import { detectarTipoUrl, extraerMail, formatBytes } from '../utils.js';
import {
  IconCopy, IconEdit, IconExternal, IconPlay, IconPlus, IconTrash, IconX,
  iconoPorTipoLink,
} from './icons.jsx';
import ArchivoPreviewModal from './ArchivoPreviewModal.jsx';

const LIMITE_BYTES = 20 * 1024 * 1024;
const ACCEPT_ARCHIVOS = 'image/*,video/*,application/pdf,.ppt,.pptx,.doc,.docx';
const BADGE_DOC = { pdf: 'PDF', ppt: 'PPT', word: 'DOC', document: 'DOC' };
const TIPOS_LINK = [
  { valor: 'whatsapp', etiqueta: 'WhatsApp' },
  { valor: 'mail', etiqueta: 'Mail' },
  { valor: 'drive', etiqueta: 'Drive' },
  { valor: 'web', etiqueta: 'Web' },
  { valor: 'otro', etiqueta: 'Otro' },
];
const AYUDA_TIPO = {
  whatsapp: 'Formato: https://wa.me/549XXXXXXXXXX',
  mail: 'Formato: mailto:nombre@empresa.com',
};

function leerAcordeon(empresa) {
  try {
    const raw = localStorage.getItem(`propul-acordeon-${empresa}`);
    return raw ? JSON.parse(raw) : { archivos: false, links: false };
  } catch {
    return { archivos: false, links: false };
  }
}

function guardarAcordeon(empresa, estado) {
  localStorage.setItem(`propul-acordeon-${empresa}`, JSON.stringify(estado));
}

export default function ClienteAdjuntos({ empresa }) {
  const [abierto, setAbierto] = useState(() => leerAcordeon(empresa));

  const [archivos, setArchivos] = useState([]);
  const [archivosCargados, setArchivosCargados] = useState(false);
  const [subiendo, setSubiendo] = useState(null); // { progreso } | null
  const [errorArchivo, setErrorArchivo] = useState(null);
  const [lightbox, setLightbox] = useState(null);
  const [preview, setPreview] = useState(null);
  const inputRef = useRef(null);
  const appUrlRef = useRef(null);

  const [links, setLinks] = useState([]);
  const [linksCargados, setLinksCargados] = useState(false);
  const [mostrarFormLink, setMostrarFormLink] = useState(false);
  const [editandoId, setEditandoId] = useState(null);
  const [formLink, setFormLink] = useState({ etiqueta: '', url: '', tipo: 'web' });
  const [errorLink, setErrorLink] = useState(null);
  const [copiadoId, setCopiadoId] = useState(null);

  useEffect(() => {
    if (abierto.archivos && !archivosCargados) {
      api.getArchivos(empresa).then(setArchivos).finally(() => setArchivosCargados(true));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [abierto.archivos]);

  useEffect(() => {
    if (abierto.links && !linksCargados) {
      api.getLinks(empresa).then(setLinks).finally(() => setLinksCargados(true));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [abierto.links]);

  function toggle(seccion, e) {
    e.stopPropagation();
    const nuevo = { ...abierto, [seccion]: !abierto[seccion] };
    setAbierto(nuevo);
    guardarAcordeon(empresa, nuevo);
  }

  // --- Archivos --------------------------------------------------------

  function abrirSelectorArchivo(e) {
    e.stopPropagation();
    setErrorArchivo(null);
    inputRef.current?.click();
  }

  async function handleFileChange(e) {
    const file = e.target.files?.[0];
    e.target.value = ''; // permite volver a elegir el mismo archivo después
    if (!file) return;

    if (file.size > LIMITE_BYTES) {
      setErrorArchivo('El archivo supera el límite de 20MB.');
      return;
    }

    setErrorArchivo(null);
    setSubiendo({ progreso: 0 });
    try {
      const nuevo = await api.subirArchivo(empresa, file, (progreso) => setSubiendo({ progreso }));
      setArchivos((prev) => [nuevo, ...prev]);
    } catch (err) {
      setErrorArchivo(err.message);
    } finally {
      setSubiendo(null);
    }
  }

  async function eliminarArchivo(e, archivo) {
    e.stopPropagation();
    if (!confirm(`¿Eliminar ${archivo.nombre_archivo}?`)) return;
    try {
      await api.borrarArchivo(empresa, archivo.id);
      setArchivos((prev) => prev.filter((a) => a.id !== archivo.id));
    } catch (err) {
      setErrorArchivo(err.message);
    }
  }

  // Cachea el appUrl (o el origin actual) para no pedir /api/config en cada click.
  async function obtenerAppUrl() {
    if (appUrlRef.current) return appUrlRef.current;
    try {
      const config = await api.getConfig();
      appUrlRef.current = config.appUrl || window.location.origin;
    } catch {
      appUrlRef.current = window.location.origin;
    }
    return appUrlRef.current;
  }

  async function abrirEnVisorGoogle(archivo) {
    const base = await obtenerAppUrl();
    const urlArchivo = `${base}${api.archivoUrl(empresa, archivo.id, true)}`;
    const urlVisor = `https://docs.google.com/viewer?url=${encodeURIComponent(urlArchivo)}&embedded=false`;
    window.open(urlVisor, '_blank', 'noopener');
  }

  function abrirArchivo(e, archivo) {
    e.stopPropagation();
    if (archivo.tipo === 'image') {
      setLightbox({ url: api.archivoUrl(empresa, archivo.id, true), nombre: archivo.nombre_archivo });
      return;
    }
    if (archivo.tipo === 'pdf') {
      setPreview(archivo);
      return;
    }
    if (archivo.tipo === 'ppt' || archivo.tipo === 'word') {
      abrirEnVisorGoogle(archivo);
      return;
    }
    window.open(api.archivoUrl(empresa, archivo.id, true), '_blank', 'noopener');
  }

  // --- Links -------------------------------------------------------------

  function abrirFormNuevo(e) {
    e.stopPropagation();
    setEditandoId(null);
    setFormLink({ etiqueta: '', url: '', tipo: 'web' });
    setErrorLink(null);
    setMostrarFormLink(true);
  }

  function abrirFormEditar(e, link) {
    e.stopPropagation();
    setEditandoId(link.id);
    setFormLink({ etiqueta: link.etiqueta, url: link.url, tipo: link.tipo || 'web' });
    setErrorLink(null);
    setMostrarFormLink(true);
  }

  function onUrlChange(e) {
    const url = e.target.value;
    const tipoDetectado = detectarTipoUrl(url);
    setFormLink((f) => ({ ...f, url, tipo: tipoDetectado || f.tipo }));
  }

  async function guardarLink(e) {
    e.preventDefault();
    e.stopPropagation();
    if (!formLink.etiqueta.trim() || !formLink.url.trim()) {
      setErrorLink('Completá etiqueta y URL.');
      return;
    }
    try {
      if (editandoId) {
        const actualizado = await api.editarLink(empresa, editandoId, formLink);
        setLinks((prev) => prev.map((l) => (l.id === editandoId ? actualizado : l)));
      } else {
        const creado = await api.crearLink(empresa, formLink);
        setLinks((prev) => [creado, ...prev]);
      }
      setMostrarFormLink(false);
      setEditandoId(null);
      setErrorLink(null);
    } catch (err) {
      setErrorLink(err.message);
    }
  }

  async function eliminarLink(e, link) {
    e.stopPropagation();
    if (!confirm(`¿Eliminar "${link.etiqueta}"?`)) return;
    try {
      await api.borrarLink(empresa, link.id);
      setLinks((prev) => prev.filter((l) => l.id !== link.id));
    } catch (err) {
      setErrorLink(err.message);
    }
  }

  async function copiarUrl(e, link) {
    e.stopPropagation();
    try {
      const texto = link.tipo === 'mail' ? extraerMail(link.url) : link.url;
      await navigator.clipboard.writeText(texto);
      setCopiadoId(link.id);
      setTimeout(() => setCopiadoId((actual) => (actual === link.id ? null : actual)), 2000);
    } catch {
      // portapapeles no disponible (permiso denegado, contexto no seguro, etc.) — no rompemos la UI
    }
  }

  function abrirUrl(e, link) {
    e.stopPropagation();
    if (link.tipo === 'mail') {
      const destinatario = extraerMail(link.url);
      window.open(`https://mail.google.com/mail/?view=cm&to=${encodeURIComponent(destinatario)}`, '_blank', 'noopener');
      return;
    }
    window.open(link.url, '_blank', 'noopener');
  }

  return (
    <div className="cliente-adjuntos" onClick={(e) => e.stopPropagation()}>
      {/* --- Sección Archivos --- */}
      <div className="acordeon-seccion">
        <button type="button" className="acordeon-header" onClick={(e) => toggle('archivos', e)}>
          <span>📎 Archivos ({archivos.length})</span>
          <span className={`acordeon-chevron ${abierto.archivos ? 'abierto' : ''}`}>▾</span>
        </button>
        <div className={`acordeon-body ${abierto.archivos ? 'abierto' : ''}`}>
          <div className="acordeon-body-inner">
            {errorArchivo && <p className="adjuntos-error">⚠️ {errorArchivo}</p>}

            <div className="archivos-grid">
              {archivos.map((archivo) => (
                <div className="archivo-thumb" key={archivo.id} onClick={(e) => abrirArchivo(e, archivo)}>
                  <button
                    type="button"
                    className="archivo-thumb-borrar"
                    onClick={(e) => eliminarArchivo(e, archivo)}
                    aria-label={`Eliminar ${archivo.nombre_archivo}`}
                  >
                    <IconX size={11} />
                  </button>

                  {archivo.tipo === 'image' && (
                    <img src={api.archivoUrl(empresa, archivo.id, true)} alt={archivo.nombre_archivo} loading="lazy" />
                  )}

                  {archivo.tipo === 'video' && (
                    <div className="archivo-thumb-video">
                      <IconPlay />
                      <span className="archivo-thumb-nombre">{archivo.nombre_archivo}</span>
                    </div>
                  )}

                  {(archivo.tipo === 'pdf' || archivo.tipo === 'ppt' || archivo.tipo === 'word' || archivo.tipo === 'document') && (
                    <div className={`archivo-thumb-doc archivo-thumb-doc-${archivo.tipo}`}>
                      <span className="archivo-thumb-badge">{BADGE_DOC[archivo.tipo] || 'DOC'}</span>
                      <span className="archivo-thumb-nombre">{archivo.nombre_archivo}</span>
                      <span className="archivo-thumb-peso">{formatBytes(archivo.tamanio)}</span>
                    </div>
                  )}
                </div>
              ))}

              <div className="archivo-upload">
                <button
                  type="button"
                  className="archivo-upload-btn"
                  onClick={abrirSelectorArchivo}
                  disabled={!!subiendo}
                  aria-label="Subir archivo"
                >
                  <IconPlus />
                </button>
                {subiendo && (
                  <div className="archivo-upload-progreso">
                    <div className="archivo-upload-barra" style={{ width: `${subiendo.progreso}%` }} />
                  </div>
                )}
              </div>
              <input
                ref={inputRef}
                type="file"
                accept={ACCEPT_ARCHIVOS}
                onChange={handleFileChange}
                onClick={(e) => e.stopPropagation()}
                hidden
              />
            </div>
          </div>
        </div>
      </div>

      {/* --- Sección Links --- */}
      <div className="acordeon-seccion">
        <button type="button" className="acordeon-header" onClick={(e) => toggle('links', e)}>
          <span>🔗 Links ({links.length})</span>
          <span className={`acordeon-chevron ${abierto.links ? 'abierto' : ''}`}>▾</span>
        </button>
        <div className={`acordeon-body ${abierto.links ? 'abierto' : ''}`}>
          <div className="acordeon-body-inner">
            {errorLink && <p className="adjuntos-error">⚠️ {errorLink}</p>}

            <ul className="links-lista">
              {links.map((link) => {
                const urlCorta = link.url.length > 40 ? `${link.url.slice(0, 40)}...` : link.url;
                return (
                  <li className="link-item" key={link.id}>
                    <span className="link-icono">{iconoPorTipoLink(link.tipo)}</span>
                    <div className="link-info">
                      <span className="link-etiqueta">{link.etiqueta}</span>
                      <span className="link-url">{urlCorta}</span>
                    </div>
                    <div className="link-acciones">
                      <span className="link-tooltip-wrap">
                        <button type="button" className="link-btn" onClick={(e) => copiarUrl(e, link)} aria-label="Copiar URL">
                          <IconCopy />
                        </button>
                        {copiadoId === link.id && <span className="link-tooltip">¡Copiado!</span>}
                      </span>
                      <button type="button" className="link-btn" onClick={(e) => abrirUrl(e, link)} aria-label="Abrir link">
                        <IconExternal />
                      </button>
                      <button type="button" className="link-btn" onClick={(e) => abrirFormEditar(e, link)} aria-label="Editar link">
                        <IconEdit />
                      </button>
                      <button type="button" className="link-btn link-btn-borrar" onClick={(e) => eliminarLink(e, link)} aria-label="Eliminar link">
                        <IconTrash />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>

            {mostrarFormLink ? (
              <form className="link-form" onSubmit={guardarLink} onClick={(e) => e.stopPropagation()}>
                <input
                  value={formLink.etiqueta}
                  onChange={(e) => setFormLink((f) => ({ ...f, etiqueta: e.target.value }))}
                  placeholder="Ej: Propuesta julio, WA Contacto..."
                />
                <input
                  value={formLink.url}
                  onChange={onUrlChange}
                  placeholder={formLink.tipo === 'mail' ? 'Ej: contacto@empresa.com' : 'https://...'}
                />
                <select
                  value={formLink.tipo}
                  onChange={(e) => setFormLink((f) => ({ ...f, tipo: e.target.value }))}
                >
                  {TIPOS_LINK.map((t) => (
                    <option key={t.valor} value={t.valor}>{t.etiqueta}</option>
                  ))}
                </select>
                {AYUDA_TIPO[formLink.tipo] && <p className="link-form-ayuda">{AYUDA_TIPO[formLink.tipo]}</p>}
                <div className="link-form-acciones">
                  <button type="button" className="btn-secundario" onClick={(e) => { e.stopPropagation(); setMostrarFormLink(false); }}>
                    Cancelar
                  </button>
                  <button type="submit" className="btn-primario">{editandoId ? 'Guardar' : 'Agregar'}</button>
                </div>
              </form>
            ) : (
              <button type="button" className="link-form-abrir" onClick={abrirFormNuevo}>
                + Agregar link
              </button>
            )}
          </div>
        </div>
      </div>

      {lightbox && (
        <div className="lightbox-overlay" onClick={() => setLightbox(null)}>
          <button type="button" className="lightbox-cerrar" onClick={() => setLightbox(null)} aria-label="Cerrar">
            <IconX size={20} />
          </button>
          <img src={lightbox.url} alt={lightbox.nombre} onClick={(e) => e.stopPropagation()} />
        </div>
      )}

      {preview && (
        <ArchivoPreviewModal
          archivo={preview}
          urlInline={api.archivoUrl(empresa, preview.id, true)}
          urlDescarga={api.archivoUrl(empresa, preview.id, false)}
          onClose={() => setPreview(null)}
        />
      )}
    </div>
  );
}
