// Header con branding Propul y stats en vivo.
export default function Header({ stats }) {
  return (
    <header className="header">
      <div className="header-top">
        <div>
          <div className="wordmark">
            Propul<span className="punto">.</span>
          </div>
          <div className="wordmark-sub">Seguimiento comercial</div>
        </div>

        <div className="stats">
          <Stat label="Tareas" valor={stats.total} />
          <Stat label="Clientes" valor={stats.clientes} />
          <Stat label="P1 pend." valor={stats.p1_pendientes} clase="alerta" />
          <Stat label="En curso" valor={stats.en_curso} clase="curso" />
          <Stat label="Completadas" valor={stats.completadas} clase="ok" />
        </div>
      </div>
    </header>
  );
}

function Stat({ label, valor, clase = '' }) {
  return (
    <div className="stat">
      <div className={`stat-numero ${clase}`}>{valor ?? '–'}</div>
      <div className="stat-label">{label}</div>
    </div>
  );
}
