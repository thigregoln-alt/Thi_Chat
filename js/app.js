/* =============================================================================
   app.js · Junta tudo: liga a interface à THI.Connection e arranca o site
   -----------------------------------------------------------------------------
   Aqui chegam os eventos já traduzidos pelo protocol.js:
     online · system · blocked · private · message · unknown
   e decide-se o que mostrar (mensagens, avisos, registo de privacidade).
   ============================================================================= */
window.THI = window.THI || {};

(function () {
  "use strict";
  const { $, toast } = THI.UI;
  const S = THI.state;
  let leaving = false;
  let wasDropped = false;

  /* ---------------------------------------------------- entrar e sair */
  function login(name, server) {
    leaving = false;
    S.me = name;
    S.server = server;
    S.activeConv = "geral";
    S.typing = {};
    THI.State.seedFromMock(name);
    S.status = "connecting";
    THI.Connection.connect(name);
  }

  function logout() {
    leaving = true;
    THI.Connection.send("exit");
    THI.Chat.reset();
    S.me = null; S.online = []; S.status = "offline";
    THI.Router.navigate("#/");
    setTimeout(() => toast({ title: "Saíste do chat", text: "A ligação foi fechada. Até já!" }), 1300);
  }

  function send(line) {
    if (line.trim().toLowerCase() !== "exit") S.stats.analysed++;
    THI.Connection.send(line);
  }

  /* ------------------------------------------------- registo de privacidade */
  function privacyEvent(ev) {
    const e = { id: S.uid(), ts: Date.now(), ...ev };
    S.privacyEvents.push(e);
    THI.Privacidade.update(e);
    return e;
  }

  /* Aviso quando chega uma mensagem que não estás a ver */
  function notify(convId, from, text) {
    const here = S.view === "chat" && S.activeConv === convId && !document.hidden;
    if (here) return;
    toast({
      title: convId === "geral" ? `${from} · #geral` : `${from} · privada`,
      text: text.length > 90 ? text.slice(0, 90) + "…" : text,
      onClick: () => THI.Chat.open(convId)
    });
  }

  function updateOnlineCard() {
    const b = $("#online-card b");
    const n = S.me ? S.online.length : 4;
    if (b) b.textContent = `${n} ${n === 1 ? "pessoa" : "pessoas"}`;
  }

  /* --------------------------------------------- eventos da ligação */
  function bindConnection() {
    const C = THI.Connection;

    C.on("status", st => {
      const prev = S.status;
      S.status = st;
      THI.Router.renderHeaderCenter();
      THI.Chat.refreshList();
      if (st === "reconnecting") { wasDropped = true; toast({ title: "Ligação perdida", text: "A tentar ligar de novo…", kind: "block" }); }
      if (st === "online" && wasDropped && prev === "reconnecting") { wasDropped = false; toast({ title: "De volta", text: "A ligação voltou." }); }
    });

    C.on("event", ev => {
      if (!S.me) return;
      switch (ev.type) {
        case "online":
          S.online = ev.users;
          updateOnlineCard();
          THI.Chat.refreshList(); THI.Chat.refreshHead();
          break;

        case "system":
          THI.Chat.receive("geral", { kind: "system", text: ev.text });
          if (/não está ligado/i.test(ev.text)) toast({ title: "Não entregue", text: ev.text });
          break;

        case "blocked": {
          S.stats.blocked++;
          S.stats.byType[ev.dataType] = (S.stats.byType[ev.dataType] || 0) + 1;
          const r = THI.Chat.markBlocked(ev.text);
          const label = THI.Protocol.DATA_TYPES[ev.dataType].label;
          privacyEvent({
            level: "blocked", dataType: ev.dataType,
            title: `${label} bloqueado`,
            text: "A tua mensagem não foi enviada.",
            sample: r ? masked(r.msg.text) : ""
          });
          toast({
            title: "BLOQUEADA", text: ev.text, kind: "block", duration: 6000,
            onClick: () => r && THI.Chat.open(r.conv.id)
          });
          break;
        }

        case "private":
          if (ev.from === S.me) break;
          THI.Chat.receive(ev.from, { kind: "message", from: ev.from, text: ev.text });
          notify(ev.from, ev.from, ev.text);
          break;

        case "message":
          // Assumimos que o servidor não devolve ao remetente a própria mensagem.
          if (ev.from === S.me) break;
          THI.Chat.receive("geral", { kind: "message", from: ev.from, text: ev.text });
          if (S.me && new RegExp(`\\b${S.me}\\b`, "i").test(ev.text)) notify("geral", ev.from, ev.text);
          else if (S.view !== "chat") notify("geral", ev.from, ev.text);
          break;

        default:
          THI.Chat.receive("geral", { kind: "system", text: ev.text });
      }
    });

    C.on("typing", t => { if (S.me) THI.Chat.setTyping(t.conv, t.from, t.on); });
    C.on("delivered", d => THI.Chat.markDelivered(d.line));
    C.on("suspicious", () => {
      privacyEvent({ level: "suspicious", title: "Pedido suspeito", text: "A mensagem falava de palavras-passe ou dados bancários. Foi enviada, mas fica o aviso." });
      toast({ title: "Cuidado", text: "Nunca partilhes palavras-passe nem códigos no chat." });
    });
    C.on("close", () => {
      S.status = "offline";
      THI.Router.renderHeaderCenter();
      if (!leaving && S.me) toast({ title: "Desligado", text: "O servidor fechou a ligação.", kind: "block" });
    });
  }

  /* Versão escondida da mensagem para o registo (ex.: ████@████.pt) */
  function masked(text) {
    let out = text;
    THI.demoPatterns.forEach(p => { out = out.replace(new RegExp(p.re.source, "g"), m => m.replace(/[\p{L}\d]/gu, "█")); });
    return out.length > 70 ? out.slice(0, 70) + "…" : out;
  }

  /* -------------------------------------------------------- definições */
  function applySettings() {
    document.documentElement.classList.toggle("reduce-motion", S.settings.motion === "reduced");
    THI.Background.redraw();
  }

  /* ------------------------------------------------------------ arranque */
  async function boot() {
    applySettings();
    bindConnection();
    THI.Entrada.init();
    THI.Menu.init();
    THI.Router.go(true);
    document.body.classList.remove("is-loading");
    const onEntrada = THI.Router.current() === "entrada";
    if (onEntrada && !THI.UI.reduced()) gsap.set(".hero__title .mask > *", { yPercent: 110 });
    await THI.Motion.intro(() => { if (onEntrada) THI.Motion.heroIn(); });
  }

  /* Cabeçalho ganha fundo quando se desce na página */
  const onScroll = () => document.body.classList.toggle("is-scrolled", window.scrollY > 60 && THI.Router.current() !== "chat");
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("hashchange", () => setTimeout(onScroll, 1200));

  THI.App = { login, logout, send, privacyEvent, applySettings };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
