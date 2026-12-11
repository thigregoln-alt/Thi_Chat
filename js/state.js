/* =============================================================================
   state.js · Estado da interface (o que está aberto, mensagens, definições)
   ============================================================================= */
window.THI = window.THI || {};

(function () {
  "use strict";

  const SETTINGS_KEY = "thi.settings.v1";
  const defaults = {
    motion: "full",          // full | reduced
    sound: false,            // som curto nos avisos
    toasts: true,            // avisos no ecrã
    prewarn: true,           // pré-aviso local enquanto se escreve
    redact: true,            // esconder dados nas mensagens bloqueadas
    showSystem: true         // mostrar entradas/saídas no #geral
  };

  function loadSettings() {
    try { return { ...defaults, ...JSON.parse(localStorage.getItem(SETTINGS_KEY) || "{}") }; }
    catch { return { ...defaults }; }
  }

  let seq = 0;
  const uid = () => "m" + (++seq) + "_" + Math.random().toString(36).slice(2, 6);

  const state = {
    me: null,
    status: "offline",
    view: "chat",
    activeConv: "geral",
    online: [],
    conversations: {},
    order: [],
    typing: {},            // conv → Set de nomes
    notifications: [],
    privacyEvents: [],
    stats: { analysed: 0, blocked: 0, warnings: 0, byType: {} },
    settings: loadSettings(),
    replyTo: null,
    uid
  };

  function saveSettings() {
    try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(state.settings)); } catch {}
  }

  function ensureConv(id, type) {
    if (!state.conversations[id]) {
      state.conversations[id] = {
        id, type,
        name: type === "channel" ? id : id,
        messages: [],
        unread: 0,
        muted: false
      };
      state.order.push(id);
    }
    return state.conversations[id];
  }

  /** Carrega o histórico de demonstração. */
  function seedFromMock(meName) {
    const M = THI.Mock;
    state.conversations = {}; state.order = [];
    ensureConv("geral", "channel");
    Object.keys(M.history).forEach(k => { if (k !== "geral") ensureConv(k, "dm"); });

    Object.entries(M.history).forEach(([k, list]) => {
      const c = state.conversations[k];
      c.messages = list.map(m => ({
        id: uid(),
        kind: m.kind || "message",
        from: m.from === "me" ? meName : m.from,
        text: m.text,
        ts: m.ts,
        status: "sent",
        reactions: JSON.parse(JSON.stringify(m.reactions || {})),
        demo: true
      }));
    });
    state.conversations.Ana.unread = 1;
    state.conversations.Hugo.unread = 1;

    state.privacyEvents = M.privacyEvents.map(e => ({ ...e, id: uid(), demo: true }));
    state.stats = {
      analysed: 128, blocked: 2, warnings: 1,
      byType: { email: 1, phone: 1, ip: 0, name: 0, birth: 0, card: 0 }
    };
  }

  function lastMessage(conv) {
    for (let i = conv.messages.length - 1; i >= 0; i--) {
      if (conv.messages[i].kind !== "system") return conv.messages[i];
    }
    return conv.messages[conv.messages.length - 1];
  }

  THI.state = state;
  THI.State = { saveSettings, ensureConv, seedFromMock, lastMessage, defaults };
})();
