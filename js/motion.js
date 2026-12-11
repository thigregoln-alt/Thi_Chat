/* =============================================================================
   motion.js · Animações (GSAP + ScrollTrigger + Lenis)
   -----------------------------------------------------------------------------
   intro()        abertura com o logótipo e a contagem 0–100
   curtain(fn)    cortina lima + verde entre páginas (fn corre a meio)
   heroIn()       entrada das linhas do título
   initEntrada()  animações de scroll da página de entrada
   ============================================================================= */
window.THI = window.THI || {};

(function () {
  "use strict";
  const { $, $$, splitWords, reduced } = THI.UI;
  gsap.registerPlugin(ScrollTrigger);

  let lenis = null;
  let rafFn = null;
  let triggers = [];

  /* ---------- Abertura ---------- */
  function intro(onReveal) {
    return new Promise(resolve => {
      const el = $("#intro");
      if (!el) return resolve();
      if (reduced()) { el.remove(); onReveal && onReveal(); return resolve(); }
      const count = $("#intro-count");
      const n = { v: 0 };
      const tl = gsap.timeline({ onComplete: () => { el.remove(); resolve(); } });
      tl.fromTo(".intro__logo span", { y: 0, yPercent: 110 }, { yPercent: 0, duration: 1, ease: "expo.out", stagger: 0.12 }, 0.1)
        .to(n, { v: 100, duration: 1.5, ease: "power2.inOut", onUpdate: () => { count.textContent = Math.round(n.v); } }, 0)
        .to(".intro__logo span", { yPercent: -110, duration: 0.6, ease: "expo.in", stagger: 0.06 }, 1.6)
        .to(el, { clipPath: "inset(0 0 100% 0)", duration: 0.9, ease: "expo.inOut" }, 1.95)
        .add(() => onReveal && onReveal(), 2.15);
      gsap.set(el, { clipPath: "inset(0 0 0% 0)" });
    });
  }

  /* ---------- Cortina entre páginas ---------- */
  function curtain(midway) {
    return new Promise(resolve => {
      const c = $("#curtain");
      if (reduced()) { midway && midway(); return resolve(); }
      const panels = $$(".curtain__panel", c);
      const word = $(".curtain__word", c);
      c.classList.add("is-on");
      gsap.set(panels, { y: 0, yPercent: 100 });
      gsap.set(word, { opacity: 0, y: 30 });
      const tl = gsap.timeline({
        onComplete: () => { c.classList.remove("is-on"); gsap.set(panels, { yPercent: 100 }); resolve(); }
      });
      // a lima sobe primeiro, o verde por cima
      tl.to(panels[1], { yPercent: 0, duration: 0.55, ease: "expo.inOut" }, 0)
        .to(panels[0], { yPercent: 0, duration: 0.6, ease: "expo.inOut" }, 0.1)
        .to(word, { opacity: 1, y: 0, duration: 0.4, ease: "expo.out" }, 0.45)
        .add(() => { midway && midway(); window.scrollTo(0, 0); }, 0.75)
        .to(word, { opacity: 0, y: -20, duration: 0.3, ease: "power2.in" }, 0.95)
        .to(panels[0], { yPercent: -100, duration: 0.7, ease: "expo.inOut" }, 1.05)
        .to(panels[1], { yPercent: -100, duration: 0.7, ease: "expo.inOut" }, 1.12);
    });
  }

  /* ---------- Entrada do título ---------- */
  function heroIn() {
    const lines = $$(".hero__title .mask > *");
    const rest = $$(".tag-card, .hero__lead, .hero__scroll, .header .logo, .header__right");
    if (reduced()) { gsap.set(lines.concat(rest), { clearProps: "all" }); return; }
    gsap.fromTo(lines, { yPercent: 110 }, { yPercent: 0, duration: 1.2, ease: "expo.out", stagger: 0.09, clearProps: "transform" });
    gsap.fromTo(rest, { opacity: 0, y: 20 }, { opacity: 1, y: 0, duration: 1, ease: "expo.out", stagger: 0.07, delay: 0.4, clearProps: "opacity,transform" });
  }

  /* ---------- Página de entrada: scroll ---------- */
  const DEMO = "Manda-me os apontamentos para thiago.aluno@exemplo.pt até amanhã";
  const HIT = "thiago.aluno@exemplo.pt";

  function renderDemo(chars, state) {
    const typed = $("#demo-typed");
    const shown = DEMO.slice(0, chars);
    const i = DEMO.indexOf(HIT);
    if (chars <= i) { typed.textContent = shown; return; }
    const before = DEMO.slice(0, i);
    const hit = shown.slice(i, i + HIT.length);
    const after = shown.slice(i + HIT.length);
    typed.innerHTML = "";
    typed.append(before);
    const s = document.createElement("span");
    s.className = "hit" + (state === 2 ? " is-blocked" : state === 1 ? " is-found" : "");
    s.textContent = hit;
    typed.append(s, after);
  }

  function finalState() {
    renderDemo(DEMO.length, 2);
    $$("#story-steps li").forEach(li => li.classList.add("is-on"));
    gsap.set("#demo-block", { clipPath: "inset(0 0 0 0% round 16px)" });
    gsap.set(".story__title .w", { opacity: 1 });
  }

  function initEntrada() {
    destroyEntrada();
    const words = splitWords($(".story__title"));

    if (reduced()) { finalState(); return; }

    // Scroll suave
    if (window.Lenis) {
      lenis = new Lenis({ duration: 1.15, smoothWheel: true });
      lenis.on("scroll", ScrollTrigger.update);
      rafFn = t => lenis && lenis.raf(t * 1000);
      gsap.ticker.add(rafFn);
      gsap.ticker.lagSmoothing(0);
    }

    // Linhas do título afastam-se ao fazer scroll
    const dir = [-1, 1, -1, 1];
    $$(".hero__title .mask").forEach((m, i) => {
      triggers.push(gsap.to(m, {
        xPercent: dir[i] * 8, ease: "none",
        scrollTrigger: { trigger: "#hero", start: "top top", end: "bottom top", scrub: true }
      }).scrollTrigger);
    });
    triggers.push(gsap.to(".tag-card, .hero__lead", {
      y: -80, opacity: 0, ease: "none",
      scrollTrigger: { trigger: "#hero", start: "30% top", end: "bottom top", scrub: true }
    }).scrollTrigger);

    // História fixa: a mensagem escreve-se e é travada
    const steps = $$("#story-steps li");
    renderDemo(0, 0);
    gsap.set("#demo-block", { clipPath: "inset(0 0 0 100% round 16px)" });
    gsap.set(words, { opacity: 0.14 });
    const st = ScrollTrigger.create({
      id: "story",
      trigger: "#story",
      start: "top top",
      end: () => "+=" + Math.round(window.innerHeight * 2.2),
      pin: ".story__pin",
      scrub: true,
      onUpdate: self => {
        const p = self.progress;
        const typed = Math.min(1, p / 0.42);
        renderDemo(Math.round(DEMO.length * typed), p > 0.62 ? 2 : p > 0.45 ? 1 : 0);
        const on = p < 0.25 ? 1 : p < 0.45 ? 2 : p < 0.66 ? 3 : 4;
        steps.forEach((li, i) => li.classList.toggle("is-on", i < on));
        const lit = Math.round(words.length * Math.min(1, p / 0.6));
        words.forEach((w, i) => { w.style.opacity = i < lit ? 1 : 0.14; });
        const r = Math.max(0, Math.min(1, (p - 0.68) / 0.12));
        $("#demo-block").style.clipPath = `inset(0 0 0 ${(1 - r) * 100}% round 16px)`;
      }
    });
    triggers.push(st);

    // Lista "o que faz": cada linha sobe
    $$(".frow").forEach(row => {
      triggers.push(gsap.fromTo(row.children, { yPercent: 60, opacity: 0 }, {
        yPercent: 0, opacity: 1, duration: 1, ease: "expo.out", stagger: 0.06,
        scrollTrigger: { trigger: row, start: "top 88%" }
      }).scrollTrigger);
    });

    // Entrar
    triggers.push(gsap.fromTo(".join__title .mask > *", { yPercent: 110 }, {
      yPercent: 0, duration: 1.2, ease: "expo.out", stagger: 0.1,
      scrollTrigger: { trigger: ".join", start: "top 75%" }
    }).scrollTrigger);
    triggers.push(gsap.fromTo(".join__form > *", { y: 30, opacity: 0 }, {
      y: 0, opacity: 1, duration: 1, ease: "expo.out", stagger: 0.08,
      scrollTrigger: { trigger: ".join__form", start: "top 90%" }
    }).scrollTrigger);

    ScrollTrigger.refresh();
  }

  function destroyEntrada() {
    triggers.forEach(t => t && t.kill(true));
    triggers = [];
    if (rafFn) gsap.ticker.remove(rafFn);
    rafFn = null;
    if (lenis) { lenis.destroy(); lenis = null; }
    gsap.set(".hero__title .mask, .tag-card, .hero__lead, .frow > *, .join__title .mask > *, .join__form > *", { clearProps: "all" });
  }

  function scrollTo(target) {
    if (lenis) lenis.scrollTo(target, { duration: 1.6 });
    else { const el = typeof target === "string" ? $(target) : target; el && el.scrollIntoView({ behavior: reduced() ? "auto" : "smooth" }); }
  }

  /* Chat: mensagens novas entram de baixo */
  function msgIn(el) {
    if (reduced() || !el) return;
    gsap.fromTo(el, { y: 18, opacity: 0 }, { y: 0, opacity: 1, duration: 0.6, ease: "expo.out", clearProps: "transform,opacity" });
  }

  THI.Motion = { intro, curtain, heroIn, initEntrada, destroyEntrada, scrollTo, msgIn };
})();
