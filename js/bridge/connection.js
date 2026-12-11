/* =============================================================================
   connection.js · O ÚNICO PONTO DE CONTACTO entre a interface e o "servidor"
   -----------------------------------------------------------------------------
   A interface nunca fala com o transporte diretamente: fala com THI.Connection.

   Hoje:   THI.Connection usa o MockTransport (servidor simulado).
   Depois: troca-se por um transporte com WebSocket que fale com a ponte Python.
           Esse transporte só precisa de ter os mesmos métodos:
             connect(nome) · send(linha) · close() · on(evento, função)
           e de emitir: "open", "line", "status", "close".
   Nada mais na interface precisa de mudar.

   Eventos extra que só existem na demo (o protocolo não os tem):
     "typing", "delivered", "suspicious"
   ============================================================================= */
window.THI = window.THI || {};

(function () {
  "use strict";

  const listeners = {};
  let transport = null;

  function on(event, fn) { (listeners[event] ||= []).push(fn); }
  function emit(event, data) { (listeners[event] || []).forEach(fn => fn(data)); }

  function createTransport() {
    // Ponto de troca futuro: aqui entra o transporte real.
    return new THI.MockTransport();
  }

  function connect(name) {
    transport = createTransport();
    transport
      .on("status", s => emit("status", s))
      .on("open", () => emit("open"))
      .on("close", () => emit("close"))
      .on("sent", line => emit("raw", { dir: "out", line }))
      .on("line", line => {
        emit("raw", { dir: "in", line });
        emit("event", THI.Protocol.parse(line));
      })
      // Só na demo:
      .on("typing", t => emit("typing", t))
      .on("delivered", d => emit("delivered", d))
      .on("suspicious", s => emit("suspicious", s));
    return transport.connect(name);
  }

  function send(line) { return transport ? transport.send(line) : false; }
  function close() { if (transport) transport.close(); }
  function simulateDrop() { if (transport && transport.simulateDrop) transport.simulateDrop(); }

  THI.Connection = { on, connect, send, close, simulateDrop, isDemo: true };
})();
