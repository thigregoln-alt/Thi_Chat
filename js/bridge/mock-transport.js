/* =============================================================================
   mock-transport.js · SERVIDOR SIMULADO (só para demonstração)
   -----------------------------------------------------------------------------
   Finge ser o servidor Python, dentro do navegador, para se poder testar a
   interface sem nada instalado. Fala exatamente o mesmo "idioma" (protocol.js):
   recebe linhas de texto e devolve linhas de texto.

   ATENÇÃO: nada sai do navegador. A deteção a sério é feita pelo servidor
   Python (deteccao.py). A versão abaixo é uma imitação simples para a demo.
   ============================================================================= */
window.THI = window.THI || {};

(function () {
  "use strict";

  const pick = arr => arr[Math.floor(Math.random() * arr.length)];
  const wait = ms => new Promise(r => setTimeout(r, ms));

  // Imitação simples dos padrões, só para a demo reagir.
  const DEMO_PATTERNS = [
    { type: "email", re: /[\w.+-]+@[\w-]+\.[\w.]+/,                                 msg: "A tua mensagem tem um email. Não foi enviada." },
    { type: "card",  re: /\b(?:\d[ -]?){13,16}\b/,                                   msg: "A tua mensagem tem um cartão de crédito. Não foi enviada." },
    { type: "ip",    re: /\b(?:\d{1,3}\.){3}\d{1,3}\b/,                              msg: "A tua mensagem tem um endereço IP. Não foi enviada." },
    { type: "phone", re: /(?:\+351\s?)?\b[29]\d{2}\s?\d{3}\s?\d{3}\b/,               msg: "A tua mensagem tem um telefone. Não foi enviada." },
    { type: "birth", re: /\b\d{1,2}[/-]\d{1,2}[/-](?:19|20)\d{2}\b/,                 msg: "A tua mensagem tem uma data de nascimento. Não foi enviada." },
    { type: "name",  re: /\b[A-ZÁÉÍÓÚÂÊÔÃÕÇ][a-záéíóúâêôãõç]+(?:\s+(?:de|da|do|dos|das)\s+|\s+)[A-ZÁÉÍÓÚÂÊÔÃÕÇ][a-záéíóúâêôãõç]+\s+[A-ZÁÉÍÓÚÂÊÔÃÕÇ][a-záéíóúâêôãõç]+\b/, msg: "A tua mensagem tem um nome completo. Não foi enviada." }
  ];
  const SUSPICIOUS = /password|palavra[- ]passe|c[óo]digo de verifica|\bpin\b|dados banc|iban/i;

  function demoDetect(text) {
    for (const p of DEMO_PATTERNS) {
      const m = text.match(p.re);
      if (m) return { type: p.type, match: m[0], message: p.msg };
    }
    return null;
  }

  class MockTransport {
    constructor() {
      this.handlers = {};
      this.name = null;
      this.online = [];
      this.timers = [];
      this.connected = false;
    }

    on(event, fn) { (this.handlers[event] ||= []).push(fn); return this; }
    emit(event, data) { (this.handlers[event] || []).forEach(fn => fn(data)); }

    /** O servidor manda uma linha ao cliente. */
    serverSays(line) { if (this.connected) this.emit("line", line); }

    async connect(name) {
      this.emit("status", "connecting");
      await wait(900 + Math.random() * 500);
      this.name = name;
      this.connected = true;
      this.online = ["Ana", "Hugo", "Rita", "Marta", name];
      this.emit("open");
      this.emit("status", "online");
      // A 1.ª linha que o cliente envia é o nome:
      this.emit("sent", name);
      this.serverSays(`[SISTEMA] Bem-vindo ao chat, ${name}!`);
      this.serverSays(`[ONLINE] ${this.online.join(",")}`);
      this.startAmbient();
    }

    /** O cliente envia uma linha ao servidor. */
    send(line) {
      if (!this.connected) return false;
      this.emit("sent", line);

      if (line.trim().toLowerCase() === "exit") {
        this.close();
        return true;
      }

      let target = null, text = line;
      const m = line.match(/^\/msg\s+(\S+)\s+([\s\S]+)$/i);
      if (m) { target = m[1]; text = m[2]; }

      const found = demoDetect(text);
      setTimeout(() => {
        if (found) {
          this.serverSays(`[BLOQUEADO] ${found.message}`);
          return;
        }
        if (SUSPICIOUS.test(text)) this.emit("suspicious", { text });
        if (target && !this.online.includes(target)) {
          this.serverSays(`[SISTEMA] ${target} não está ligado.`);
          return;
        }
        this.emit("delivered", { line });
        this.scheduleReply(target, text);
      }, 260 + Math.random() * 240);
      return true;
    }

    scheduleReply(target, text) {
      const M = THI.Mock;
      if (target) {
        if (target === this.name) return;
        const delay = 900 + Math.random() * 1400;
        this.later(() => this.emit("typing", { from: target, conv: target, on: true }), 500);
        this.later(() => {
          this.emit("typing", { from: target, conv: target, on: false });
          this.serverSays(`[PRIVADO] ${target}: ${pick(M.replies[target] || M.replies.generic)}`);
        }, 500 + delay);
        return;
      }
      if (Math.random() < 0.7) {
        const who = pick(this.online.filter(n => n !== this.name));
        if (!who) return;
        const delay = 1200 + Math.random() * 1800;
        this.later(() => this.emit("typing", { from: who, conv: "geral", on: true }), 600);
        this.later(() => {
          this.emit("typing", { from: who, conv: "geral", on: false });
          this.serverSays(`${who}: ${pick(M.replies.generic)}`);
        }, 600 + delay);
      }
    }

    // Acontecimentos aleatórios: entradas, saídas, mensagens de outros.
    startAmbient() {
      const M = THI.Mock;
      let i = 0;
      const tick = () => {
        if (!this.connected) return;
        const r = Math.random();
        if (r < 0.22) {
          const out = !this.online.includes("Bruno");
          if (out) {
            this.online.push("Bruno");
            this.serverSays("[SISTEMA] Bruno entrou no chat");
          } else {
            this.online = this.online.filter(n => n !== "Bruno");
            this.serverSays("[SISTEMA] Bruno saiu do chat");
          }
          this.serverSays(`[ONLINE] ${this.online.join(",")}`);
        } else if (r < 0.38) {
          const who = pick(["Ana", "Hugo", "Rita", "Marta"].filter(n => this.online.includes(n)));
          this.emit("typing", { from: who, conv: who, on: true });
          this.later(() => {
            this.emit("typing", { from: who, conv: who, on: false });
            this.serverSays(`[PRIVADO] ${who}: ${pick(["Tens um minuto?", "Já viste o log do servidor?", "Vou subir o README agora.", "Amanhã às 9h?"])}`);
          }, 1800);
        } else {
          const a = M.ambient[i++ % M.ambient.length];
          if (this.online.includes(a.from)) {
            this.emit("typing", { from: a.from, conv: "geral", on: true });
            this.later(() => {
              this.emit("typing", { from: a.from, conv: "geral", on: false });
              this.serverSays(`${a.from}: ${a.text}`);
            }, 1600);
          }
        }
        this.later(tick, 14000 + Math.random() * 16000);
      };
      this.later(tick, 9000);
    }

    later(fn, ms) { const t = setTimeout(fn, ms); this.timers.push(t); return t; }

    /** Simula uma queda de ligação (para testar o indicador de estado). */
    async simulateDrop() {
      if (!this.connected) return;
      this.connected = false;
      this.timers.forEach(clearTimeout); this.timers = [];
      this.emit("status", "reconnecting");
      await wait(2600);
      this.connected = true;
      this.emit("status", "online");
      this.serverSays(`[SISTEMA] Ligação restabelecida.`);
      this.serverSays(`[ONLINE] ${this.online.join(",")}`);
      this.startAmbient();
    }

    close() {
      this.connected = false;
      this.timers.forEach(clearTimeout); this.timers = [];
      this.emit("status", "offline");
      this.emit("close");
    }
  }

  THI.MockTransport = MockTransport;
  THI.demoDetect = demoDetect;
  THI.demoPatterns = DEMO_PATTERNS;
  THI.demoSuspicious = text => SUSPICIOUS.test(text);
})();
