// ---------------------------------------------------------------------------
// events.js — Hub de Server-Sent Events para avisar a los clientes conectados
// que algo cambió (tarea, interacción, link o archivo), sin pisar la lógica
// de cada ruta: escriben en la base como siempre y al final llaman a
// broadcast(tipo) para notificar.
// ---------------------------------------------------------------------------

const clientes = new Set();

export function sseHandler(req, res) {
  res.set({
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    Connection: 'keep-alive',
  });
  res.flushHeaders();
  res.write(':ok\n\n');

  clientes.add(res);
  req.on('close', () => clientes.delete(res));
}

export function broadcast(tipo) {
  const payload = `data: ${JSON.stringify({ tipo })}\n\n`;
  for (const res of clientes) res.write(payload);
}
