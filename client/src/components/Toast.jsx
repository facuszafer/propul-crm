// Confirmación transitoria (guardar/borrar/mover) — se autodescarta sola.
// role="status" + aria-live avisa a lectores de pantalla sin robar el foco.
export default function Toast({ mensaje }) {
  if (!mensaje) return null;
  return (
    <div className="toast-wrap" role="status" aria-live="polite">
      <div className="toast">
        <span className="toast-check" aria-hidden="true">
          <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
            <path d="m4 12 6 6L20 6" />
          </svg>
        </span>
        {mensaje}
      </div>
    </div>
  );
}
