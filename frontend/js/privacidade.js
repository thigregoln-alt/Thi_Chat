/* =============================================================================
   privacidade.js · Página de privacidade: números, tipos, testador e registo
   ============================================================================= */
window.THI = window.THI || {};

(function () {
  "use strict";
  const { $, $$, esc, fmtRel, reduced } = THI.UI;
  const S = THI.state;

  const TYPES = [
    { key: "email", ex: "ana@exemplo.pt" },
    { key: "phone", ex: "912 345 678" },
    { key: "ip",    ex: "192.168.1.20" },
    { key: "name",  ex: "Ana Maria Silva" },
    { key: "birth", ex: "14/03/2004" },
    { key: "card",  ex: "4111 1111 1111 1111" }
  ];
  const SAMPLES = [
    "o meu email é ana@exemplo.pt",
    "liga-me: 912 345 678",
    "o servidor está em 192.168.1.20",
    "amanhã às 9h na sala 3"
  ];
  const LEVELS = { info: "INFO", warning: "AVISO", blocked: "BLOQUEADO", suspicious: "SUSPEITO" };
  let filter = "all";
  let built = false;

  function build() {
    built = true;
    $("#priv").innerHTML = `
      <span class="label">PRIVACIDADE · RGPD</span>
      <h1 class="priv__title"><span class="mask"><span>OS TEUS DADOS</span></span><span class="mask"><em>ficam contigo.</em></span></h1>
      <p class="priv__lead">Antes de reenviar uma mensagem, o servidor procura dados pessoais. Se encontrar, não a envia a ninguém e avisa só quem a escreveu.</p>

      <div class="nums">
        <div class="num reveal"><b data-num="analysed">0</b><span>MENSAGENS ANALISADAS</span></div>
        <div class="num num--block reveal"><b data-num="blocked">0</b><span>BLOQUEADAS</span></div>
        <div class="num reveal"><b data-num="warnings">0</b><span>PRÉ-AVISOS ENQUANTO ESCREVIAS</span></div>
      </div>

      <section class="psec reveal">
        <div class="psec__head"><h2>O QUE É <em>travado</em></h2><span class="label">6 TIPOS</span></div>
        <div class="types" id="priv-types">
          ${TYPES.map(t => `<div class="type" data-type="${t.key}"><b>${esc(THI.Protocol.DATA_TYPES[t.key].label)}</b><span>${esc(t.ex)}</span><i data-count="${t.key}">0</i></div>`).join("")}
        </div>
      </section>

      <section class="psec reveal">
        <div class="psec__head"><h2>EXPERIMENTA <em>uma frase</em></h2><span class="label">NADA É ENVIADO</span></div>
        <div class="tester">
          <div>
            <textarea id="tester-in" placeholder="Escreve aqui para ver o que seria bloqueado…" aria-label="Frase para testar"></textarea>
            <div class="tester__samples">${SAMPLES.map(s => `<button class="chip" data-sample="${esc(s)}">${esc(s)}</button>`).join("")}</div>
          </div>
          <div>
            <div class="tester__out" id="tester-out"></div>
            <p class="tester__verdict" id="tester-verdict"></p>
          </div>
        </div>
      </section>

      <section class="psec reveal">
        <div class="psec__head"><h2>REGISTO <em>de avisos</em></h2>
          <div class="chips" id="priv-filter">
            <button class="chip is-on" data-f="all">Tudo</button>
            <button class="chip" data-f="blocked">Bloqueios</button>
            <button class="chip" data-f="warning">Avisos</button>
            <button class="chip" data-f="info">Info</button>
          </div>
        </div>
        <ul class="events" id="priv-events"></ul>
      </section>
      <p class="label" style="margin-top:40px">A deteção desta demonstração é uma imitação. A verdadeira é feita pelo servidor Python.</p>`;

    $("#tester-in").addEventListener("input", test);
    $$("[data-sample]").forEach(b => b.addEventListener("click", () => { $("#tester-in").value = b.dataset.sample; test(); }));
    $("#priv-filter").addEventListener("click", e => {
      const b = e.target.closest("[data-f]"); if (!b) return;
      filter = b.dataset.f;
      $$("#priv-filter .chip").forEach(c => c.classList.toggle("is-on", c === b));
      renderEvents();
    });
  }

  /* Testador: marca o que seria apanhado */
  function test() {
    const text = $("#tester-in").value;
    const out = $("#tester-out"), v = $("#tester-verdict");
    if (!text.trim()) { out.innerHTML = `<span style="color:var(--faint)">O resultado aparece aqui.</span>`; v.className = "tester__verdict"; v.textContent = ""; return; }
    const ranges = [];
    THI.demoPatterns.forEach(p => {
      const re = new RegExp(p.re.source, "g"); let m;
      while ((m = re.exec(text))) { ranges.push([m.index, m.index + m[0].length, p.type]); if (!m[0].length) re.lastIndex++; }
    });
    ranges.sort((a, b) => a[0] - b[0]);
    let h = "", at = 0; const types = new Set();
    ranges.forEach(([a, b, t]) => { if (a < at) return; h += esc(text.slice(at, a)) + `<mark>${esc(text.slice(a, b))}</mark>`; at = b; types.add(t); });
    out.innerHTML = h + esc(text.slice(at));
    if (types.size) {
      v.className = "tester__verdict is-block";
      v.textContent = "Encontrado: " + [...types].map(t => THI.Protocol.DATA_TYPES[t].label.toLowerCase()).join(", ");
    } else {
      v.className = "tester__verdict is-ok";
      v.textContent = "Nenhum dado pessoal encontrado.";
    }
  }

  function renderNums(animate) {
    $$("[data-num]").forEach(el => {
      const to = S.stats[el.dataset.num] || 0;
      if (animate && !reduced()) {
        const o = { v: 0 };
        gsap.to(o, { v: to, duration: 1.6, ease: "expo.out", delay: 0.3, onUpdate: () => { el.textContent = Math.round(o.v); } });
      } else el.textContent = to;
    });
    $$("[data-count]").forEach(el => { el.textContent = S.stats.byType[el.dataset.count] || 0; });
  }

  function renderEvents(newId) {
    const list = S.privacyEvents.slice().sort((a, b) => b.ts - a.ts).filter(e => filter === "all" || e.level === filter || (filter === "warning" && e.level === "suspicious"));
    $("#priv-events").innerHTML = list.length ? list.map(e => `
      <li class="${e.id === newId ? "is-new" : ""}">
        <span class="lvl lvl--${e.level}">${LEVELS[e.level] || e.level.toUpperCase()}</span>
        <div><b>${esc(e.title)}</b><p>${esc(e.text)}</p>${e.sample ? `<span class="sample">${esc(e.sample)}</span>` : ""}</div>
        <time>${fmtRel(e.ts)}</time>
      </li>`).join("") : `<li class="events__empty">Nada neste filtro.</li>`;
  }

  function show() {
    if (!built) build();
    renderNums(true); renderEvents(); test();
    if (reduced()) { gsap.set(".priv .reveal", { opacity: 1, y: 0 }); return; }
    gsap.fromTo(".priv__title .mask > *", { yPercent: 110 }, { yPercent: 0, duration: 1.2, ease: "expo.out", stagger: 0.1, delay: 0.15, clearProps: "transform" });
    gsap.fromTo(".priv .reveal", { y: 30, opacity: 0 }, { y: 0, opacity: 1, duration: 1, ease: "expo.out", stagger: 0.08, delay: 0.35 });
  }

  /* Chamado pela App quando há um evento novo */
  function update(ev) {
    if (!built || S.view !== "privacidade") return;
    renderNums(false);
    renderEvents(ev && ev.id);
    if (ev && ev.dataType) {
      const cell = $(`.type[data-type="${ev.dataType}"]`);
      if (cell && ev.level === "blocked") { cell.classList.remove("is-hit"); void cell.offsetWidth; cell.classList.add("is-hit"); }
    }
  }

  THI.Privacidade = { show, update };
})();
