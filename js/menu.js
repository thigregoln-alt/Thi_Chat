/* =============================================================================
   menu.js · Menu de ecrã inteiro (páginas + algumas opções)
   ============================================================================= */
window.THI = window.THI || {};

(function () {
  "use strict";
  const { $, $$, esc, reduced } = THI.UI;
  const S = THI.state;
  let isOpen = false;

  function open() {
    if (isOpen) return; isOpen = true;
    const m = $("#menu");
    syncOpts(); renderConn();
    m.classList.add("is-open");
    m.setAttribute("aria-hidden", "false");
    document.body.classList.add("menu-open", "lock");
    $("#menu-open").setAttribute("aria-expanded", "true");
    $("#menu-open").innerHTML = `<svg><use href="#i-x"/></svg>`;
    $("#menu-open").setAttribute("aria-label", "Fechar menu");
    const d = reduced() ? 0.01 : 1;
    gsap.fromTo(m, { clipPath: "circle(0% at calc(100% - 64px) 48px)" }, { clipPath: "circle(150% at calc(100% - 64px) 48px)", duration: 0.9 * d, ease: "expo.inOut" });
    gsap.fromTo(".menu__links li > *", { yPercent: 100 }, { yPercent: 0, duration: 0.9 * d, ease: "expo.out", stagger: 0.06, delay: 0.3 * d, clearProps: "transform" });
    gsap.fromTo(".menu__opts > *", { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: 0.7 * d, ease: "expo.out", stagger: 0.03, delay: 0.45 * d, clearProps: "opacity,transform" });
  }

  function close(instant) {
    if (!isOpen) return; isOpen = false;
    const m = $("#menu");
    m.setAttribute("aria-hidden", "true");
    document.body.classList.remove("menu-open", "lock");
    $("#menu-open").setAttribute("aria-expanded", "false");
    $("#menu-open").innerHTML = `<svg><use href="#i-menu"/></svg>`;
    $("#menu-open").setAttribute("aria-label", "Abrir menu");
    const done = () => m.classList.remove("is-open");
    if (instant || reduced()) { gsap.set(m, { clipPath: "circle(0% at calc(100% - 64px) 48px)" }); done(); return; }
    gsap.to(m, { clipPath: "circle(0% at calc(100% - 64px) 48px)", duration: 0.7, ease: "expo.inOut", onComplete: done });
  }

  function syncOpts() {
    $$("[data-opt]").forEach(i => {
      const k = i.dataset.opt;
      i.checked = k === "motion" ? S.settings.motion === "reduced" : !!S.settings[k];
    });
  }

  function renderConn() {
    const el = $("#menu-conn");
    if (!S.me) { el.innerHTML = `Ainda não entraste no chat.`; return; }
    const st = { online: "ligado", connecting: "a ligar", reconnecting: "a religar", offline: "desligado" }[S.status] || S.status;
    el.innerHTML = `Ligado como <b>${esc(S.me)}</b> a <b>${esc(S.server || "127.0.0.1:5000")}</b> · ${st}.<br>Servidor simulado (demonstração).<br><button id="menu-drop">Simular queda de ligação</button>`;
    $("#menu-drop").addEventListener("click", () => { close(); THI.Connection.simulateDrop(); });
  }

  function init() {
    $("#menu-open").addEventListener("click", () => isOpen ? close() : open());
    document.addEventListener("keydown", e => { if (e.key === "Escape" && isOpen && !THI.UI.isModalOpen()) close(); });

    $$("#menu a[data-menu-link]").forEach(a => a.addEventListener("click", e => {
      e.preventDefault();
      const href = a.getAttribute("href");
      close(true);
      THI.Router.navigate(href);
    }));
    $("#menu-exit").addEventListener("click", () => {
      close();
      if (!S.me) return;
      THI.UI.modal({
        title: "SAIR <em>do chat?</em>",
        html: `<p>O cliente envia <code>exit</code> ao servidor e a ligação fecha.</p>`,
        actions: [{ label: "FICAR" }, { label: "SAIR", primary: true, onClick: () => THI.App.logout() }]
      });
    });

    $$("[data-opt]").forEach(i => i.addEventListener("change", () => {
      const k = i.dataset.opt;
      if (k === "motion") S.settings.motion = i.checked ? "reduced" : "full";
      else S.settings[k] = i.checked;
      THI.State.saveSettings();
      THI.App.applySettings();
      if (k === "showSystem" || k === "redact") THI.Chat.refresh();
    }));
  }

  THI.Menu = { init, open, close, renderConn };
})();
