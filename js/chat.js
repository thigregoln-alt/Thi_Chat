/* =============================================================================
   chat.js · Página do chat: lista de conversas, mensagens e caixa de escrita
   -----------------------------------------------------------------------------
   Este ficheiro só desenha e reage a cliques. Para enviar, chama THI.App.send;
   o que chega do servidor entra por THI.Chat.receive / markBlocked / ...
   ============================================================================= */
window.THI = window.THI || {};

(function () {
  "use strict";
  const { $, $$, esc, icon, fmtTime, fmtRel, modal } = THI.UI;
  const S = THI.state;
  const QUICK = ["👍", "🔥", "😂", "🎉"];
  const GAP = 5 * 60 * 1000;          // mensagens com menos de 5 min juntam-se
  let pending = [];                    // as minhas mensagens à espera de resposta do servidor
  let searchTerm = "";
  let bound = false;

  /* ---------------------------------------------------------------- dados */
  const conv = id => S.conversations[id];
  const active = () => conv(S.activeConv) || conv("geral");
  const isOnline = name => S.online.includes(name);

  function addMessage(convId, msg) {
    const c = THI.State.ensureConv(convId, convId === "geral" ? "channel" : "dm");
    msg.id = msg.id || S.uid();
    msg.ts = msg.ts || Date.now();
    msg.reactions = msg.reactions || {};
    c.messages.push(msg);
    return { c, msg };
  }

  /* ------------------------------------------------------- lista lateral */
  function renderList() {
    const results = $("#search-results");
    if (searchTerm) { renderSearch(); return; }
    if (results) results.remove();
    $$(".side__block").forEach(b => b.hidden = false);

    $("#list-channels").innerHTML = chanRow(conv("geral"));

    // conversas diretas: as que existem + quem está ligado
    const names = new Set(S.order.filter(id => id !== "geral"));
    S.online.forEach(n => { if (n !== S.me) names.add(n); });
    const lastTs = n => { const c = conv(n); const m = c && c.messages.length && THI.State.lastMessage(c); return m ? m.ts : 0; };
    const list = Array.from(names).sort((a, b) => (isOnline(b) - isOnline(a)) || lastTs(b) - lastTs(a) || a.localeCompare(b));
    $("#list-dms").innerHTML = list.map(n => dmRow(conv(n) || { id: n, type: "dm", name: n, messages: [], unread: 0 })).join("");
    $("#dm-count").textContent = String(list.filter(isOnline).length).padStart(2, "0") + " LIGADAS";
    renderMe();
  }

  const typingDots = `<span class="tdots"><i></i><i></i><i></i></span>`;

  function preview(c) {
    const last = c.messages.length ? THI.State.lastMessage(c) : null;
    const typing = S.typing[c.id] && S.typing[c.id].size;
    if (typing) return { html: typingDots + (c.type === "channel" ? esc([...S.typing[c.id]][0]) + " A ESCREVER" : "A ESCREVER"), cls: "is-typing", last };
    if (last && last.kind === "blocked") return { html: "A TUA MENSAGEM", cls: "is-blocked", last };
    if (last && last.kind === "system") return { html: esc(last.text), cls: "", last };
    if (last) return { html: esc((last.from === S.me ? "Tu: " : c.type === "channel" ? last.from + ": " : "") + last.text), cls: "", last };
    return { html: isOnline(c.id) ? "Ligado agora · diz olá" : "Sem mensagens", cls: "", last };
  }

  function chanRow(c) {
    const p = preview(c);
    const faces = S.online.filter(n => n !== S.me).slice(0, 5).map(n => `<i>${esc(n[0])}</i>`).join("");
    return `<li><button class="chan ${c.id === S.activeConv ? "is-active" : ""}" data-conv="geral">
      <span class="chan__top"><span>CANAL · TODOS VEEM</span><time>${p.last ? fmtRel(p.last.ts).toUpperCase() : ""}</time></span>
      <span class="chan__name"><em>#</em>GERAL</span>
      <span class="chan__foot"><span class="faces">${faces}</span><span class="chan__prev ${p.cls}">${p.html}</span></span>
      ${c.unread && c.id !== S.activeConv ? `<b class="count">${c.unread}</b>` : ""}
    </button></li>`;
  }

  function dmRow(c) {
    const p = preview(c);
    const on = isOnline(c.id);
    const up = c.id.toUpperCase();
    return `<li><button class="dm ${c.id === S.activeConv ? "is-active" : ""}" data-conv="${esc(c.id)}" aria-label="${esc(c.id)}${on ? ", ligado" : ""}">
      <span class="av ${on ? "is-on" : ""}">${esc(c.id[0].toUpperCase())}<b></b></span>
      <span class="dm__body"><span class="dm__name" data-text="${esc(up)}">${esc(up)}</span><span class="dm__prev ${p.cls}">${p.html}</span></span>
      <span class="dm__side">${p.last ? `<time>${fmtRel(p.last.ts).toUpperCase()}</time>` : ""}${c.unread && c.id !== S.activeConv ? `<b class="count">${c.unread}</b>` : ""}</span>
    </button></li>`;
  }

  /* Eu, em baixo na barra: nome, estado e atalho para o menu */
  function renderMe() {
    const el = $("#side-me");
    if (!S.me) { el.innerHTML = ""; return; }
    const st = { online: "LIGADO", connecting: "A LIGAR", reconnecting: "A RELIGAR", offline: "DESLIGADO" }[S.status] || "";
    el.innerHTML = `<span class="av">${esc(S.me[0].toUpperCase())}<b></b></span>
      <div><em>${esc(S.me)}</em><small>${st} · ${esc(S.server || "127.0.0.1:5000")}</small></div>
      <button data-open-menu aria-label="Abrir menu">${icon("i-dots")}</button>`;
  }

  function renderSearch() {
    $$(".side__block").forEach(b => b.hidden = true);
    let box = $("#search-results");
    if (!box) { box = document.createElement("div"); box.id = "search-results"; box.className = "side__block"; $("#side").insertBefore(box, $(".side__search")); }
    const t = searchTerm.toLowerCase();
    const hits = [];
    S.order.forEach(id => conv(id).messages.forEach(m => {
      if (m.kind === "message" && m.text.toLowerCase().includes(t)) hits.push({ id, m });
    }));
    const people = Object.keys(THI.Mock.users).concat(S.online).filter((n, i, a) => a.indexOf(n) === i && n !== S.me && n.toLowerCase().includes(t));
    const mark = s => esc(s).replace(new RegExp("(" + t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + ")", "ig"), "<mark>$1</mark>");
    box.innerHTML = `<div class="side__head"><span class="label">RESULTADOS</span></div><ul>` +
      people.map(n => `<li><button class="result" data-conv="${esc(n)}"><small>PESSOA</small>${mark(n)}</button></li>`).join("") +
      hits.slice(-20).reverse().map(h => `<li><button class="result" data-conv="${esc(h.id)}" data-msg="${h.m.id}"><small>${h.id === "geral" ? "#GERAL" : esc(h.id.toUpperCase())} · ${esc(h.m.from === S.me ? "TU" : h.m.from.toUpperCase())}</small>${mark(h.m.text)}</button></li>`).join("") +
      `</ul>` + (!people.length && !hits.length ? `<p class="label" style="margin-top:12px">Nada encontrado.</p>` : "");
  }

  /* ------------------------------------------------------------ a sala */
  function renderHead() {
    const c = active();
    if (c.type === "channel") {
      $("#room-kind").textContent = "CANAL · TODOS VEEM";
      $("#room-title").innerHTML = `<em>#</em>GERAL`;
      $("#room-sub").innerHTML = `<b>${S.online.length}</b> ligados<br>${S.online.slice(0, 6).map(esc).join(", ")}`;
    } else {
      const u = THI.Mock.users[c.id];
      $("#room-kind").textContent = "MENSAGEM DIRETA · SÓ OS DOIS";
      $("#room-title").innerHTML = `${esc(c.id.toUpperCase())} <em>privado.</em>`;
      $("#room-sub").innerHTML = `<b>${isOnline(c.id) ? "Ligado" : "Desligado"}</b>${u ? "<br>" + esc(u.role) : ""}`;
    }
    $("#composer-input").placeholder = c.type === "channel" ? "Escreve para #geral" : `Escreve só para ${c.id}`;
  }

  function visible(c) {
    return c.messages.filter(m => m.kind !== "system" || S.settings.showSystem);
  }

  function renderRoom() {
    const c = active();
    const list = visible(c);
    const inner = $("#messages-inner");
    if (!list.length) {
      inner.innerHTML = `<div class="empty"><span class="label">CONVERSA NOVA</span><h3>AINDA NADA <em>por aqui.</em></h3><p>Escreve a primeira mensagem para ${esc(c.id)}. Só ${esc(c.id)} a vai ver.</p></div>`;
    } else {
      inner.innerHTML = list.map((m, i) => msgHTML(c, m, list[i - 1], i === lastMineIndex(list))).join("");
    }
    renderTyping();
    scrollDown(true);
  }

  function lastMineIndex(list) {
    for (let i = list.length - 1; i >= 0; i--) if (list[i].from === S.me && list[i].kind !== "system") return i;
    return -1;
  }

  function isFirst(m, prev) {
    return !prev || prev.kind === "system" || prev.from !== m.from || m.ts - prev.ts > GAP;
  }

  /* Nomes de pessoas e @menções aparecem na serifa; o meu nome fica marcado a lima */
  const escRe = n => n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  function richText(text, mine) {
    const names = new Set(Object.keys(THI.Mock.users).concat(S.online, S.me ? [S.me] : []));
    const alts = [...names].sort((a, b) => b.length - a.length).map(escRe).join("|");
    const re = new RegExp("(@?)\\b(" + alts + ")\\b", "gi");
    let out = "", at = 0, m;
    while ((m = re.exec(text))) {
      out += esc(text.slice(at, m.index));
      const isMe = S.me && m[2].toLowerCase() === S.me.toLowerCase();
      out += `<em class="${isMe && !mine ? "mention" : "kw"}">${esc(m[0])}</em>`;
      at = m.index + m[0].length;
    }
    return out + esc(text.slice(at));
  }

  /* Esconde os dados encontrados (só imitação; quem decide é o servidor) */
  function redactedText(text) {
    if (!S.settings.redact) return esc(text);
    const ranges = [];
    THI.demoPatterns.forEach(p => {
      const re = new RegExp(p.re.source, "g");
      let m;
      while ((m = re.exec(text))) { ranges.push([m.index, m.index + m[0].length]); if (!m[0].length) re.lastIndex++; }
    });
    ranges.sort((a, b) => a[0] - b[0]);
    let out = "", at = 0;
    ranges.forEach(([a, b]) => {
      if (a < at) return;
      out += esc(text.slice(at, a)) + `<span class="redacted" aria-label="dado escondido">${esc(text.slice(a, b))}</span>`;
      at = b;
    });
    return out + esc(text.slice(at));
  }

  function msgHTML(c, m, prev, isLastMine) {
    if (m.kind === "system") return `<div class="sys" data-id="${m.id}">${esc(m.text)}</div>`;
    const mine = m.from === S.me;
    const first = isFirst(m, prev);
    const blocked = m.kind === "blocked";
    const cls = ["msg", mine ? "msg--me" : "", first ? "is-first" : "", blocked ? "is-blocked" : "", m.status === "pending" ? "is-pending" : "", m.fresh ? "is-new-block" : ""].join(" ");
    const who = mine ? `<em>Tu</em>` : `<button data-user="${esc(m.from)}"><em>${esc(m.from)}</em></button>`;
    const priv = c.type === "dm" ? `<span class="priv">PRIVADA</span>` : "";
    const quote = m.replyTo ? `<span class="bubble__quote">${esc(m.replyTo.from)}: ${esc(m.replyTo.text)}</span>` : "";
    const body = blocked ? redactedText(m.text) : richText(m.text, mine);
    const reacts = Object.entries(m.reactions).filter(([, a]) => a.length).map(([e, a]) =>
      `<button class="react ${a.includes(S.me) ? "is-mine" : ""}" data-react="${e}" title="${esc(a.join(", "))}">${e}<span>${a.length}</span></button>`).join("");
    let status = "";
    if (mine && !blocked) {
      if (m.status === "pending") status = `<span class="msg__status">A enviar…</span>`;
      else if (isLastMine) status = `<span class="msg__status">${icon("i-check")}Enviada${c.type === "dm" ? " só para " + esc(c.id) : ""}</span>`;
    }
    const note = blocked ? `<button class="block-note" data-explain="${m.id}"><b>BLOQUEADA</b><span>${esc(m.blockText || "Tinha dados pessoais. Não foi enviada.")}</span></button>` : "";
    const actions = blocked ? "" : `<div class="actions">${QUICK.map(e => `<button data-react="${e}" aria-label="Reagir ${e}">${e}</button>`).join("")}<button data-reply aria-label="Responder">${icon("i-reply")}</button></div>`;
    return `<div class="${cls}" data-id="${m.id}">
      <div class="msg__meta">${who}${priv}<time>${fmtTime(m.ts)}</time></div>
      <div class="bubble">${quote}${body}</div>${note}
      ${reacts ? `<div class="reacts">${reacts}</div>` : ""}${status}${actions}
    </div>`;
  }

  /* Volta a desenhar só uma mensagem (estado, reações) */
  function updateMsg(convId, id) {
    if (convId !== S.activeConv || S.view !== "chat") return;
    const c = active(), list = visible(c);
    const i = list.findIndex(m => m.id === id);
    const el = $(`#messages-inner [data-id="${id}"]`);
    if (i < 0 || !el) return;
    const tmp = document.createElement("div");
    tmp.innerHTML = msgHTML(c, list[i], list[i - 1], i === lastMineIndex(list));
    el.replaceWith(tmp.firstElementChild);
    // "Enviada" só aparece na última das minhas: atualiza a anterior também
    $$("#messages-inner .msg--me .msg__status").forEach(s => {
      const mid = s.closest(".msg").dataset.id;
      if (mid !== id && !s.textContent.startsWith("A enviar")) s.remove();
    });
  }

  function appendToRoom(c, m) {
    if (c.id !== S.activeConv || S.view !== "chat") return;
    if (m.kind === "system" && !S.settings.showSystem) return;
    const list = visible(c);
    const inner = $("#messages-inner");
    if ($(".empty", inner)) { renderRoom(); return; }
    const near = nearBottom();
    $$(".typing", inner).forEach(t => t.remove());
    if (m.from === S.me) $$(".msg--me .msg__status", inner).forEach(s => { if (!s.textContent.startsWith("A enviar")) s.remove(); });
    const tmp = document.createElement("div");
    tmp.innerHTML = msgHTML(c, m, list[list.length - 2], m.from === S.me);
    const el = tmp.firstElementChild;
    inner.appendChild(el);
    THI.Motion.msgIn(el);
    renderTyping();
    if (near || m.from === S.me) scrollDown();
  }

  function renderTyping() {
    const inner = $("#messages-inner");
    $$(".typing", inner).forEach(t => t.remove());
    const set = S.typing[S.activeConv];
    if (!set || !set.size) return;
    const names = [...set];
    const d = document.createElement("div");
    d.className = "typing";
    d.innerHTML = `<span class="typing__dots"><i></i><i></i><i></i></span><span>${esc(names.join(" e "))} ${names.length > 1 ? "estão" : "está"} a escrever</span>`;
    inner.appendChild(d);
    if (nearBottom(160)) scrollDown();
  }

  const box = () => $("#messages");
  const nearBottom = (px = 120) => { const b = box(); return b.scrollHeight - b.scrollTop - b.clientHeight < px; };
  function scrollDown(instant) {
    const b = box();
    if (instant || THI.UI.reduced()) b.scrollTop = b.scrollHeight;
    else gsap.to(b, { scrollTop: b.scrollHeight, duration: 0.6, ease: "expo.out" });
  }

  /* ------------------------------------------------------ abrir conversa */
  function open(id, msgId) {
    if (id === S.me) return;
    THI.State.ensureConv(id, id === "geral" ? "channel" : "dm");
    S.activeConv = id;
    conv(id).unread = 0;
    S.replyTo = null;
    renderExtra();
    renderHead(); renderList(); renderRoom();
    if (msgId) {
      const el = $(`#messages-inner [data-id="${msgId}"]`);
      if (el) { el.scrollIntoView({ block: "center" }); gsap.fromTo(el.querySelector(".bubble"), { boxShadow: "0 0 0 4px #D4FF00" }, { boxShadow: "0 0 0 0px #D4FF00", duration: 1.6, delay: 0.3 }); }
    }
    if (THI.Router.current() !== "chat") THI.Router.navigate("#/chat");
    if (matchMedia("(hover: hover)").matches) $("#composer-input").focus({ preventScroll: true });
  }

  /* ------------------------------------------------------ caixa de escrita */
  function autoresize() {
    const t = $("#composer-input");
    t.style.height = "auto";
    t.style.height = Math.min(t.scrollHeight, 150) + "px";
  }

  /* Faixa por cima da caixa: pré-aviso, /msg ou resposta */
  function renderExtra() {
    const t = $("#composer-input").value;
    const ex = $("#composer-extra"), boxEl = $("#composer-box");
    const raw = t.match(/^\/msg\s+(\S+)\s+([\s\S]*)$/i);
    const text = raw ? raw[2] : t;
    const found = S.settings.prewarn && text.trim() ? THI.demoDetect(text) : null;
    boxEl.classList.toggle("is-warn", !!found);
    ex.classList.toggle("is-warn", !!found);
    if (found) {
      const label = THI.Protocol.DATA_TYPES[found.type].label.toLowerCase();
      ex.innerHTML = `<b>ATENÇÃO</b><span>Isto parece ${found.type === "email" ? "um" : "um(a)"} ${esc(label)}. O servidor vai bloquear a mensagem.</span>`;
      ex.hidden = false;
      if (!ex._warned) { ex._warned = true; S.stats.warnings++; THI.App.privacyEvent({ level: "warning", title: "Pré-aviso local", dataType: found.type, text: `Escreveste algo parecido com ${label}.` }); }
      return;
    }
    ex._warned = false;
    if (raw) {
      ex.innerHTML = `<span>Mensagem direta para <b style="background:none;color:inherit;font-size:inherit">${esc(raw[1])}</b>. Só essa pessoa vê.</span>`;
      ex.hidden = false; return;
    }
    if (S.replyTo) {
      ex.innerHTML = `<span>A responder a <b style="background:none;color:inherit;font-size:inherit">${esc(S.replyTo.from)}</b>: ${esc(S.replyTo.text.slice(0, 60))}</span><button data-cancel-reply aria-label="Cancelar">${icon("i-x")}</button>`;
      ex.hidden = false; return;
    }
    ex.hidden = true; ex.innerHTML = "";
  }

  function submit() {
    const input = $("#composer-input");
    const text = input.value;
    if (!text.trim()) return;
    const parsed = THI.Protocol.fromComposer(text, active());
    if (!parsed) return;

    if (parsed.kind === "exit") { confirmExit(); return; }
    if (S.status !== "online") {
      THI.UI.toast({ title: "Sem ligação", text: "Espera que a ligação volte para enviar.", kind: "block" });
      return;
    }
    if (parsed.kind === "private" && parsed.to === S.me) {
      THI.UI.toast({ title: "Mensagem para ti?", text: "Não dá para mandar uma mensagem direta a ti próprio." });
      return;
    }

    const convId = parsed.kind === "private" ? parsed.to : "geral";
    const { c, msg } = addMessage(convId, {
      kind: "message", from: S.me, text: parsed.text, status: "pending",
      replyTo: S.replyTo ? { from: S.replyTo.from, text: S.replyTo.text.slice(0, 80) } : null
    });
    const entry = { convId, id: msg.id, line: parsed.line, at: Date.now() };
    pending.push(entry);
    // Se o servidor não disser nada, passa a "enviada" (o protocolo não confirma entregas)
    entry.timer = setTimeout(() => { if (msg.status === "pending") { msg.status = "sent"; updateMsg(convId, msg.id); } }, 1600);

    input.value = ""; S.replyTo = null; autoresize(); renderExtra();
    $("#send").disabled = true;

    if (convId !== S.activeConv) open(convId);
    else { appendToRoom(c, msg); renderList(); }

    THI.App.send(parsed.line);
  }

  function confirmExit() {
    modal({
      title: "SAIR <em>do chat?</em>",
      html: `<p>O cliente envia <code>exit</code> ao servidor e a ligação fecha. Os outros veem que saíste.</p>`,
      actions: [{ label: "FICAR" }, { label: "SAIR", primary: true, onClick: () => THI.App.logout() }]
    });
  }

  /* ------------------------------------------------- respostas do servidor */
  function receive(convId, msg) {
    const { c } = addMessage(convId, msg);
    const here = S.view === "chat" && S.activeConv === convId && !document.hidden;
    if (!here && msg.kind === "message") c.unread++;
    appendToRoom(c, msg);
    renderList();
    if (S.view === "chat" && S.activeConv === convId) renderHead();
    return c;
  }

  /* O protocolo só diz "[BLOQUEADO] texto": aplicamos à minha mensagem
     mais antiga ainda sem resposta (ou à última enviada há < 5 s). */
  function markBlocked(text) {
    let e = pending.find(p => conv(p.convId).messages.some(m => m.id === p.id && m.status !== "blocked"));
    if (!e) return null;
    pending = pending.filter(p => p !== e);
    clearTimeout(e.timer);
    const c = conv(e.convId);
    const m = c.messages.find(x => x.id === e.id);
    m.kind = "blocked"; m.status = "blocked"; m.blockText = text; m.fresh = true;
    updateMsg(e.convId, m.id);
    setTimeout(() => { m.fresh = false; }, 800);
    renderList();
    return { conv: c, msg: m };
  }

  function markDelivered(line) {
    const e = pending.find(p => p.line === line);
    if (!e) return;
    pending = pending.filter(p => p !== e);
    clearTimeout(e.timer);
    const m = conv(e.convId).messages.find(x => x.id === e.id);
    if (m && m.status === "pending") { m.status = "sent"; updateMsg(e.convId, m.id); }
  }

  // limpa as entradas antigas (já não podem ser bloqueadas)
  setInterval(() => { const t = Date.now() - 5000; pending = pending.filter(p => p.at > t); }, 2000);

  function setTyping(convId, from, on) {
    const set = S.typing[convId] || (S.typing[convId] = new Set());
    on ? set.add(from) : set.delete(from);
    if (S.view === "chat" && convId === S.activeConv) renderTyping();
    renderList();
  }

  function explain(msgId) {
    const m = active().messages.find(x => x.id === msgId);
    const type = THI.demoDetect(m.text);
    const label = type ? THI.Protocol.DATA_TYPES[type.type].label : "Dados pessoais";
    modal({
      title: "PORQUE FOI <em>bloqueada?</em>",
      html: `<p>O servidor encontrou <b>${esc(label.toLowerCase())}</b> na tua mensagem e não a enviou a ninguém. Só tu recebeste o aviso:</p>
             <p style="margin-top:12px"><code>[BLOQUEADO] ${esc(m.blockText || "")}</code></p>
             <p style="margin-top:12px">Escreve de novo sem esse dado. Se quiseres partilhar um contacto, combina por outro meio seguro.</p>`,
      actions: [{ label: "VER PRIVACIDADE", dark: true, onClick: () => THI.Router.navigate("#/privacidade") }, { label: "PERCEBI", primary: true }]
    });
  }

  /* -------------------------------------------------------------- eventos */
  function bind() {
    if (bound) return; bound = true;
    const input = $("#composer-input");

    $("#side").addEventListener("click", e => {
      if (e.target.closest("[data-open-menu]")) return THI.Menu.open();
      const b = e.target.closest("[data-conv]");
      if (!b) return;
      if (b.dataset.msg) { searchTerm = ""; $("#search").value = ""; }
      open(b.dataset.conv, b.dataset.msg);
    });
    $("#search").addEventListener("input", e => { searchTerm = e.target.value.trim(); renderList(); });
    $("#search").addEventListener("keydown", e => { if (e.key === "Escape") { e.target.value = ""; searchTerm = ""; renderList(); e.target.blur(); } });
    // "/" vai para a pesquisa (como em muitas apps de chat)
    document.addEventListener("keydown", e => {
      if (e.key === "/" && S.view === "chat" && !/INPUT|TEXTAREA/.test(document.activeElement.tagName)) { e.preventDefault(); $("#search").focus(); }
    });

    $("#messages").addEventListener("click", e => {
      const msgEl = e.target.closest(".msg");
      const user = e.target.closest("[data-user]");
      if (user) return open(user.dataset.user);
      const ex = e.target.closest("[data-explain]");
      if (ex) return explain(ex.dataset.explain);
      if (!msgEl) return;
      const m = active().messages.find(x => x.id === msgEl.dataset.id);
      if (!m) return;
      const r = e.target.closest("[data-react]");
      if (r) {
        const arr = m.reactions[r.dataset.react] || (m.reactions[r.dataset.react] = []);
        const i = arr.indexOf(S.me);
        i >= 0 ? arr.splice(i, 1) : arr.push(S.me);
        updateMsg(S.activeConv, m.id);
        const nr = $(`#messages-inner [data-id="${m.id}"] .react[data-react="${r.dataset.react}"]`);
        nr && nr.classList.add("is-new");
        return;
      }
      if (e.target.closest("[data-reply]")) {
        S.replyTo = { from: m.from === S.me ? "ti" : m.from, text: m.text };
        renderExtra(); input.focus();
      }
    });

    $("#composer-extra").addEventListener("click", e => {
      if (e.target.closest("[data-cancel-reply]")) { S.replyTo = null; renderExtra(); input.focus(); }
    });

    input.addEventListener("input", () => {
      autoresize();
      $("#send").disabled = !input.value.trim();
      renderExtra();
    });
    input.addEventListener("keydown", e => {
      if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); submit(); }
      if (e.key === "Escape" && S.replyTo) { S.replyTo = null; renderExtra(); }
    });
    $("#send").addEventListener("click", submit);

    // tempos relativos ("2 min") atualizam sozinhos
    setInterval(() => { if (S.view === "chat" && !searchTerm) renderList(); }, 30000);
  }

  function show() {
    bind();
    const c = active();
    if (c) c.unread = 0;
    renderHead(); renderList(); renderRoom(); renderExtra();
    if (!THI.UI.reduced()) {
      gsap.fromTo(".room__title", { yPercent: 40, opacity: 0 }, { yPercent: 0, opacity: 1, duration: 1, ease: "expo.out", delay: 0.2, clearProps: "transform,opacity" });
      gsap.fromTo("#side li, .side__me", { x: -20, opacity: 0 }, { x: 0, opacity: 1, duration: 0.8, ease: "expo.out", stagger: 0.04, delay: 0.25, clearProps: "transform,opacity" });
    }
  }

  function reset() { pending.forEach(p => clearTimeout(p.timer)); pending = []; searchTerm = ""; }

  THI.Chat = {
    show, open, receive, markBlocked, markDelivered, setTyping, reset,
    refresh: () => { if (S.view === "chat") { renderHead(); renderList(); renderRoom(); } else renderList(); },
    refreshList: renderList, refreshHead: () => { if (S.view === "chat") renderHead(); }
  };
})();
