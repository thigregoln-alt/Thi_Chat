/* ui.js · pequenas ferramentas usadas em todo o site */
window.THI = window.THI || {};

(function () {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const icon = id => `<svg><use href="#${id}"/></svg>`;
  const fmtTime = ts => new Date(ts).toLocaleTimeString("pt-PT", { hour: "2-digit", minute: "2-digit" });
  function fmtRel(ts) {
    const d = (Date.now() - ts) / 1000;
    if (d < 45) return "agora";
    if (d < 3600) return Math.round(d / 60) + " min";
    if (d < 86400) return Math.round(d / 3600) + " h";
    return new Date(ts).toLocaleDateString("pt-PT", { day: "2-digit", month: "short" });
  }
  const mq = matchMedia("(prefers-reduced-motion: reduce)");
  const reduced = () => mq.matches || (THI.state && THI.state.settings.motion === "reduced");

  /* Aviso no canto (fecha sozinho; para quando o rato está por cima) */
  function toast({ title, text = "", kind = "", duration = 4500, onClick } = {}) {
    const S = THI.state;
    if (S && !S.settings.toasts && kind !== "block") return;
    const box = $("#toasts");
    const t = document.createElement("div");
    t.className = "toast" + (kind ? " toast--" + kind : "");
    t.setAttribute("role", kind === "block" ? "alert" : "status");
    t.innerHTML = `<div><b>${esc(title)}</b>${text ? `<p>${esc(text)}</p>` : ""}</div><button class="toast__x" aria-label="Fechar">${icon("i-x")}</button><span class="toast__bar"></span>`;
    box.appendChild(t);
    while (box.children.length > 3) box.firstElementChild.remove();
    const close = () => {
      if (t._c) return; t._c = true;
      gsap.to(t, { opacity: 0, x: 40, duration: 0.35, ease: "power2.in", onComplete: () => t.remove() });
    };
    t.querySelector(".toast__x").addEventListener("click", e => { e.stopPropagation(); close(); });
    t.addEventListener("click", () => { onClick && onClick(); close(); });
    gsap.fromTo(t, { y: 30, opacity: 0 }, { y: 0, opacity: 1, duration: reduced() ? 0.01 : 0.6, ease: "expo.out" });
    const bar = gsap.fromTo(t.querySelector(".toast__bar"), { scaleX: 1 }, { scaleX: 0, duration: duration / 1000, ease: "none", onComplete: close });
    t.addEventListener("pointerenter", () => bar.pause());
    t.addEventListener("pointerleave", () => bar.resume());
    if (S && S.settings.sound) beep(kind === "block");
  }

  let actx;
  function beep(low) {
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      const o = actx.createOscillator(), g = actx.createGain();
      o.frequency.value = low ? 300 : 820;
      g.gain.setValueAtTime(0.0001, actx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.07, actx.currentTime + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, actx.currentTime + 0.25);
      o.connect(g).connect(actx.destination); o.start(); o.stop(actx.currentTime + 0.3);
    } catch {}
  }

  /* Janela simples */
  let closeTop = null;
  function modal({ title, html = "", actions = [] }) {
    const root = $("#modal-root");
    root.innerHTML = `<div class="modal-bg"></div><div class="modal" role="dialog" aria-modal="true"><h3>${title}</h3><div>${html}</div>
      <div class="modal__actions">${actions.map((a, i) => `<button class="btn btn--sm ${a.primary ? "btn--lime" : a.dark ? "btn--dark" : "btn--line"}" data-i="${i}"><span class="btn__roll" data-text="${esc(a.label)}">${esc(a.label)}</span></button>`).join("")}</div></div>`;
    root.classList.add("is-open");
    const m = $(".modal", root), bg = $(".modal-bg", root);
    const close = () => {
      closeTop = null;
      gsap.to(m, { opacity: 0, y: 20, duration: 0.25 });
      gsap.to(bg, { opacity: 0, duration: 0.25, onComplete: () => { root.innerHTML = ""; root.classList.remove("is-open"); } });
    };
    closeTop = close;
    bg.addEventListener("click", close);
    $$(".modal__actions button", m).forEach(b => b.addEventListener("click", () => { const a = actions[+b.dataset.i]; close(); a.onClick && a.onClick(); }));
    gsap.fromTo(bg, { opacity: 0 }, { opacity: 1, duration: 0.3 });
    gsap.fromTo(m, { opacity: 0, y: 40 }, { opacity: 1, y: 0, duration: reduced() ? 0.01 : 0.6, ease: "expo.out" });
    const first = $(".btn--lime, .btn--dark", m); first && first.focus();
  }
  document.addEventListener("keydown", e => { if (e.key === "Escape" && closeTop) closeTop(); });

  /* Parte um texto em palavras, para as animar uma a uma */
  function splitWords(el) {
    if (el.dataset.split) return $$(".w", el);
    el.dataset.split = "1";
    const walk = node => Array.from(node.childNodes).forEach(n => {
      if (n.nodeType === 3) {
        const frag = document.createDocumentFragment();
        n.textContent.split(/(\s+)/).forEach(p => {
          if (!p) return;
          if (/^\s+$/.test(p)) frag.appendChild(document.createTextNode(p));
          else { const s = document.createElement("span"); s.className = "w"; s.textContent = p; frag.appendChild(s); }
        });
        n.replaceWith(frag);
      } else if (n.nodeType === 1) walk(n);
    });
    walk(el);
    return $$(".w", el);
  }

  THI.UI = { $, $$, esc, icon, fmtTime, fmtRel, toast, modal, splitWords, reduced, isModalOpen: () => !!closeTop };
})();
