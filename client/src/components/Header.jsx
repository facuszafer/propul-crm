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
          <Stat
            label="P1 pendientes"
            valor={stats.p1_pendientes}
            clase="alerta"
            destacada={Boolean(stats.p1_pendientes)}
          />
          <Stat label="En curso" valor={stats.en_curso} clase="curso" />
          <Stat label="Completadas" valor={stats.completadas} clase="ok" />
          <Stat label="Tareas" valor={stats.total} />
          <Stat label="Clientes" valor={stats.clientes} />
        </div>
      </div>
    </header>
  );
}

function Stat({ label, valor, clase = '', destacada = false }) {
  return (
    <div className={`stat ${destacada ? 'stat-urgente' : ''}`}>
      {destacada && <span className="stat-punto" aria-hidden="true" />}
      <div className={`stat-numero ${clase}`}>{valor ?? '–'}</div>
      <div className="stat-label">{label}</div>
    </div>
  );
}
