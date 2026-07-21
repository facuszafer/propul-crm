// ---------------------------------------------------------------------------
// ArchivoPreviewModal.jsx — Modal de vista previa de PDFs dentro de la app
// (iframe con Content-Disposition: inline). Si tarda más de 8s en cargar,
// cae a un mensaje con las mismas acciones (abrir en pestaña / descargar).
// ---------------------------------------------------------------------------

import { useEffect, useRef, useState } from 'react';
import { IconDownload, IconExternal, IconX } from './icons.jsx';

const TIMEOUT_MS = 8000;

export default function ArchivoPreviewModal({ archivo, urlInline, urlDescarga, onClose }) {
  const [cargado, setCargado] = useState(false);
  const [agotado, setAgotado] = useState(false);
  const timeoutRef = useRef(null);

  useEffect(() => {
    timeoutRef.current = setTimeout(() => setAgotado(true), TIMEOUT_MS);
    return () => clearTimeout(timeoutRef.current);
  }, []);

  function handleLoad() {
    clearTimeout(timeoutRef.current);
    setCargado(true);
  }

  function abrirNuevaPestana(e) {
    e.stopPropagation();
    window.open(urlInline, '_blank', 'noopener');
  }

  function descargar(e) {
    e.stopPropagation();
    window.open(urlDescarga, '_blank', 'noopener');
  }

  return (
    <div className="preview-overlay" onClick={onClose}>
      <div className="preview-modal" onClick={(e) => e.stopPropagation()}>
        <div className="preview-header">
          <span className="preview-nombre">{archivo.nombre_archivo}</span>
          <div className="preview-header-acciones">
            <button type="button" className="preview-btn" onClick={abrirNuevaPestana} aria-label="Abrir en nueva pestaña">
              <IconExternal size={16} />
            </button>
            <button type="button" className="preview-btn preview-btn-descargar" onClick={descargar} aria-label="Descargar">
              <IconDownload size={16} /> Descargar
            </button>
            <button type="button" className="preview-btn preview-btn-cerrar" onClick={onClose} aria-label="Cerrar">
              <IconX size={16} />
            </button>
          </div>
        </div>

        <div className="preview-body">
          {!cargado && !agotado && (
            <div className="preview-cargando">
              <div className="preview-spinner" />
              <span>Cargando...</span>
            </div>
          )}

          {agotado && !cargado ? (
            <div className="preview-error">
              <p>No se pudo previsualizar. Podés abrirlo en nueva pestaña o descargarlo.</p>
              <div className="preview-error-acciones">
                <button type="button" className="btn-secundario" onClick={abrirNuevaPestana}>
                  Abrir en nueva pestaña
                </button>
                <button type="button" className="btn-primario" onClick={descargar}>
                  Descargar
                </button>
              </div>
            </div>
          ) : (
            <iframe
              src={urlInline}
              title={archivo.nombre_archivo}
              onLoad={handleLoad}
              className="preview-iframe"
            />
          )}
        </div>
      </div>
    </div>
  );
}
