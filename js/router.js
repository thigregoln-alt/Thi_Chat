/* =============================================================================
   router.js · Troca de páginas pelo endereço (#/, #/chat, #/privacidade)
   -----------------------------------------------------------------------------
   Usamos o "#" do endereço para o site funcionar com duplo clique no ficheiro,
   sem precisar de servidor.
   ============================================================================= */
window.THI = window.THI || {};

(function () {
  "use strict";
  const { $, $$ } = THI.UI;
  const S = THI.state;

  const ROUTES = { "": "entrada", "chat": "chat", "privacidade": "privacidade" };
  let current = null;
  let busy = false;

  function pageFromHash() {
    const h = location.hash.replace(/^#\/?/, "");
    // âncoras normais da página de entrada (ex.: #entrar) não mudam de página
    if (!(h in ROUTES)) return null;
    return ROUTES[h];
  }

  function show(page) {
    $$(".page").forEach(p => { p.hidden = p.dataset.page !== page; });
    document.body.dataset.page = page;
    $("#header-cta").hidden = page !== "entrada";
    $$("[data-menu-link]").forEach(a => a.classList.toggle("is-current", a.getAttribute("href") === "#/" + (page === "entrada" ? "" : page)));

    if (current === "entrada" && page !== "entrada") THI.Motion.destroyEntrada();
    THI.Background.setCalm(page === "entrada" ? 0 : 1);

    current = page;
    S.view = page;
    renderHeaderCenter();
    if (page === "entrada") { THI.Motion.initEntrada(); }
    if (page === "chat") THI.Chat.show();
    if (page === "privacidade") THI.Privacidade.show();
  }

  /* Estado da ligação no meio do cabeçalho (só no chat e na privacidade) */
  function renderHeaderCenter() {
    const el = $("#header-center");
    if (current === "entrada" || !S.me) { el.innerHTML = ""; return; }
    const map = {
      online: ["", "LIGADO"],
      connecting: ["is-wait", "A LIGAR…"],
      reconnecting: ["is-wait", "A RELIGAR…"],
      offline: ["is-off", "DESLIGADO"]
    };
    const [cls, txt] = map[S.status] || map.offline;
    el.innerHTML = `<span class="status-dot ${cls}"></span><span>${txt} · ${THI.UI.esc(S.me.toUpperCase())}</span>`;
  }

  async function go(first) {
    let page = pageFromHash();
    if (page === null) { if (!first) return; page = "entrada"; }   // âncora interna
    if (page !== "entrada" && !S.me) {            // sem nome, volta à entrada
      history.replaceState(null, "", "#/");
      page = "entrada";
    }
    if (page === current || busy) return;
    if (first || THI.UI.reduced()) { show(page); return; }
    busy = true;
    await THI.Motion.curtain(() => show(page));
    busy = false;
  }

  function navigate(hash) {
    if (location.hash === hash) go();
    else location.hash = hash;
  }

  window.addEventListener("hashchange", () => go());

  THI.Router = { go, navigate, renderHeaderCenter, current: () => current };
})();
