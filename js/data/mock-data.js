/* =============================================================================
   mock-data.js · DADOS DE DEMONSTRAÇÃO
   -----------------------------------------------------------------------------
   Tudo o que está aqui é inventado, só para a interface ter vida nesta fase.
   O servidor Python real NÃO envia histórico, perfis, nem reações:
   quando houver ligação a sério, este ficheiro deixa de ser usado.
   ============================================================================= */
window.THI = window.THI || {};

(function () {
  "use strict";

  const MIN = 60 * 1000;
  const now = Date.now();
  const ago = m => now - m * MIN;

  // Pessoas "ligadas" ao servidor simulado. hue = cor do avatar.
  const users = {
    Ana:   { name: "Ana",   hue: 205, role: "Turma TPSI · Palmela", bio: "Gosto de regex. A sério.", status: "online" },
    Hugo:  { name: "Hugo",  hue: 265, role: "Turma TPSI · Palmela", bio: "O cliente do terminal é o meu.", status: "online" },
    Rita:  { name: "Rita",  hue: 165, role: "Turma TPSI · Palmela", bio: "Logs ou não aconteceu.", status: "online" },
    Marta: { name: "Marta", hue: 335, role: "Turma TPSI · Palmela", bio: "Threads > filas de espera.", status: "online" },
    Bruno: { name: "Bruno", hue: 28,  role: "Turma TPSI · Palmela", bio: "Também a fazer a ponte.", status: "offline" },
    Formador: { name: "Formador", hue: 220, role: "Formador · Python", bio: "Lembrem-se do README.md.", status: "offline" }
  };

  // Histórico inventado. kind: message | system | blocked
  const history = {
    geral: [
      { kind: "system",  text: "Ana entrou no chat", ts: ago(52) },
      { kind: "system",  text: "Hugo entrou no chat", ts: ago(50) },
      { from: "Ana",  text: "Bom dia! Alguém já tem o servidor a aceitar vários clientes?", ts: ago(48) },
      { from: "Hugo", text: "Eu tenho. Uma thread por cliente, com threading.Thread(target=...)", ts: ago(47) },
      { from: "Hugo", text: "O truque é guardar os sockets numa lista e percorrer a lista para enviar a todos.", ts: ago(46) },
      { kind: "system",  text: "Rita entrou no chat", ts: ago(40) },
      { from: "Rita", text: "E os logs? Estou a usar logging.basicConfig com um ficheiro.", ts: ago(38), reactions: { "👍": ["Ana", "Hugo"] } },
      { from: "Ana",  text: "Boa. Eu escrevo também quando alguém sai.", ts: ago(37) },
      { kind: "system",  text: "Marta entrou no chat", ts: ago(22) },
      { from: "Marta", text: "Testei a deteção com um email e foi bloqueado. Funciona 🎉", ts: ago(20), reactions: { "🎉": ["Rita"], "🔥": ["Hugo", "Ana"] } },
      { from: "Rita", text: "Mostra-nos amanhã na aula?", ts: ago(18) },
      { from: "Marta", text: "Claro. Levo o portátil.", ts: ago(17) }
    ],
    Ana: [
      { from: "Ana", text: "Olá! Viste o enunciado novo?", ts: ago(120) },
      { from: "me",  text: "Vi, temos duas semanas.", ts: ago(118) },
      { from: "Ana", text: "Fazemos a apresentação juntos?", ts: ago(30) }
    ],
    Hugo: [
      { from: "Hugo", text: "O cliente do terminal já aceita o exit 👌", ts: ago(75) },
      { from: "me",   text: "Fixe, o meu também.", ts: ago(74) },
      { from: "Hugo", text: "Vens amanhã?", ts: ago(9) }
    ],
    Rita: [
      { from: "Rita", text: "Tens a regex do telefone?", ts: ago(200) },
      { from: "me",   text: "Ainda estou a testar com números de 9 dígitos.", ts: ago(198) }
    ],
    Marta: []
  };

  // Respostas automáticas das pessoas simuladas (escolhidas ao acaso).
  const replies = {
    generic: [
      "Faz sentido 👍",
      "Boa, isso funciona.",
      "Vou testar já aqui.",
      "Concordo.",
      "Ahah, verdade.",
      "Amanhã mostramos ao formador.",
      "Também tive esse problema no início."
    ],
    Ana:   ["Combinado!", "Já te digo alguma coisa.", "Ótimo, obrigada 🙂"],
    Hugo:  ["Sim, lá estarei.", "Manda quando puderes.", "Fixe 👌"],
    Rita:  ["Vou ver no log.", "Ok, anotado.", "Perfeito."],
    Marta: ["Siga!", "Gosto disso.", "Combinado então."]
  };

  // Conversas "de fundo" que vão aparecendo sozinhas no #geral.
  const ambient = [
    { from: "Ana",   text: "Alguém sabe porque o recv às vezes devolve b''?" },
    { from: "Hugo",  text: "Quer dizer que o cliente fechou a ligação. Tens de sair do ciclo." },
    { from: "Rita",  text: "Lembrem-se de pôr o README.md no GitHub privado." },
    { from: "Marta", text: "Já agora: o encode('utf-8') resolve os acentos." },
    { from: "Ana",   text: "A regex do IP apanha 999.999.999.999 😅" },
    { from: "Hugo",  text: "Põe \\b no início e no fim, ajuda bastante." }
  ];

  // Eventos de privacidade inventados, para o ecrã de privacidade não começar vazio.
  const privacyEvents = [
    { level: "info",    title: "Deteção ativa", text: "Ligação ao servidor com filtro de dados pessoais.", ts: ago(60) },
    { level: "blocked", title: "Email bloqueado", dataType: "email", text: "Mensagem com um email não foi enviada.", sample: "o meu mail é ████████@████.pt", ts: ago(44) },
    { level: "warning", title: "Pré-aviso local", dataType: "phone", text: "Escreveste algo parecido com um telefone. Apagaste antes de enviar.", ts: ago(33) },
    { level: "blocked", title: "Telefone bloqueado", dataType: "phone", text: "Mensagem com um número de telefone não foi enviada.", sample: "liga-me para ███ ███ ███", ts: ago(25) },
    { level: "info",    title: "Política atualizada", text: "Cartões de crédito passam a ser verificados.", ts: ago(12) }
  ];

  THI.Mock = { users, history, replies, ambient, privacyEvents };
})();
