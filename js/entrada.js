/* =============================================================================
   entrada.js · Formulário "Entra na conversa" e botões que fazem scroll
   ============================================================================= */
window.THI = window.THI || {};

(function () {
  "use strict";
  const { $, $$ } = THI.UI;

  /* Regras do nome. O servidor usa o nome no início de cada linha
     ("Nome: texto"), por isso não pode ter espaços, ":" , "," nem "[ ]". */
  function checkName(v) {
    if (!v) return "Escreve o teu nome.";
    if (v.length < 2) return "Pelo menos 2 letras.";
    if (/\s/.test(v)) return "Sem espaços (o servidor separa pelo espaço).";
    if (/[:,\[\]]/.test(v)) return "Sem : , [ ] (fazem parte do protocolo).";
    if (!/^[\p{L}\d._-]+$/u.test(v)) return "Só letras, números, ponto, hífen e _.";
    if (["Ana", "Hugo", "Rita", "Marta"].some(n => n.toLowerCase() === v.toLowerCase())) return "Esse nome já está ligado. Escolhe outro.";
    return "";
  }

  function checkServer(v) {
    const m = v.match(/^([\w.-]+):(\d{2,5})$/);
    if (!m || +m[2] > 65535) return "Formato IP:porta, ex.: 127.0.0.1:5000";
    return "";
  }

  function setError(input, msg) {
    const field = input.closest(".field");
    field.classList.remove("is-error");
    $(".field__msg", field).textContent = msg;
    if (msg) { void field.offsetWidth; field.classList.add("is-error"); }
  }

  function init() {
    const form = $("#join-form"), name = $("#join-name"), server = $("#join-server");

    name.addEventListener("input", () => { if (name.closest(".field").classList.contains("is-error")) setError(name, checkName(name.value.trim())); });
    server.addEventListener("input", () => { if (server.closest(".field").classList.contains("is-error")) setError(server, checkServer(server.value.trim())); });

    form.addEventListener("submit", e => {
      e.preventDefault();
      const n = name.value.trim(), s = server.value.trim();
      const en = checkName(n), es = checkServer(s);
      setError(name, en); setError(server, es);
      if (en) return name.focus();
      if (es) return server.focus();
      THI.App.login(n, s);
      THI.Router.navigate("#/chat");
    });

    // Botões/links que fazem scroll dentro da entrada (ex.: ENTRAR no topo)
    $$("[data-scrollto]").forEach(a => a.addEventListener("click", e => {
      e.preventDefault();
      const target = a.getAttribute("href");
      if (THI.Router.current() !== "entrada") { THI.Router.navigate("#/"); return; }
      THI.Motion.scrollTo(target);
      setTimeout(() => $("#join-name").focus({ preventScroll: true }), 1400);
    }));
  }

  THI.Entrada = { init, checkName };
})();
