/* =============================================================================
   protocol.js · O "idioma" entre o site e o servidor Python
   -----------------------------------------------------------------------------
   Este ficheiro só traduz texto. Não liga a nada, não envia nada.

   Formato proposto (ver "Contexto projeto chat.md"). Cada linha acaba em \n.

   Cliente → servidor
     Thiago                 1.ª linha: o nome
     olá a todos            mensagem para todos
     /msg Ana olá           mensagem privada para a Ana
     exit                   sair

   Servidor → cliente
     Ana: olá               mensagem normal
     [PRIVADO] Ana: olá     mensagem privada
     [SISTEMA] Ana entrou   aviso de entrada/saída
     [BLOQUEADO] ...        alerta de dados pessoais
     [ONLINE] Ana,Hugo      lista de quem está ligado

   Quando o formato for confirmado com o servidor, só este ficheiro muda.
   ============================================================================= */
window.THI = window.THI || {};

(function () {
  "use strict";

  // Tipos de dados pessoais. A palavra-chave serve para perceber,
  // pelo texto do [BLOQUEADO], que tipo de dado foi encontrado.
  const DATA_TYPES = {
    email:    { label: "Email",              icon: "i-mail",  keys: ["email", "e-mail", "mail"] },
    phone:    { label: "Telefone",           icon: "i-phone", keys: ["telefone", "telemóvel", "telemovel", "número de telefone"] },
    ip:       { label: "Endereço IP",        icon: "i-globe", keys: [" ip", "endereço ip", "ip "] },
    name:     { label: "Nome completo",      icon: "i-id",    keys: ["nome completo", "nome"] },
    birth:    { label: "Data de nascimento", icon: "i-cake",  keys: ["data de nascimento", "nascimento", "data"] },
    card:     { label: "Cartão de crédito",  icon: "i-card",  keys: ["cartão", "cartao", "crédito"] },
    personal: { label: "Dados pessoais",     icon: "i-shield", keys: [] }
  };

  /** Lê uma linha que veio do servidor e devolve um objeto fácil de usar. */
  function parse(raw) {
    const line = String(raw).replace(/\r?\n$/, "");

    if (line.startsWith("[ONLINE]")) {
      const list = line.slice(8).trim();
      return { type: "online", users: list ? list.split(",").map(s => s.trim()).filter(Boolean) : [] };
    }
    if (line.startsWith("[SISTEMA]")) {
      return { type: "system", text: line.slice(9).trim() };
    }
    if (line.startsWith("[BLOQUEADO]")) {
      const text = line.slice(11).trim();
      return { type: "blocked", text, dataType: guessDataType(text) };
    }
    if (line.startsWith("[PRIVADO]")) {
      const rest = line.slice(9).trim();
      const i = rest.indexOf(":");
      if (i > 0) return { type: "private", from: rest.slice(0, i).trim(), text: rest.slice(i + 1).trim() };
      return { type: "unknown", text: line };
    }
    const i = line.indexOf(":");
    if (i > 0 && i < 40 && !line.slice(0, i).includes(" ")) {
      return { type: "message", from: line.slice(0, i).trim(), text: line.slice(i + 1).trim() };
    }
    return { type: "unknown", text: line };
  }

  /** Tenta adivinhar o tipo de dado a partir do texto do aviso. */
  function guessDataType(text) {
    const t = " " + text.toLowerCase() + " ";
    const order = ["email", "phone", "ip", "card", "birth", "name"];
    for (const key of order) {
      if (DATA_TYPES[key].keys.some(k => t.includes(k))) return key;
    }
    return "personal";
  }

  /** O que o utilizador escreveu na caixa → linha para enviar ao servidor. */
  function fromComposer(input, activeConversation) {
    const text = input.trim();
    if (!text) return null;
    if (text.toLowerCase() === "exit") return { kind: "exit", line: "exit" };

    // "/msg Nome texto" escrito à mão
    const m = text.match(/^\/msg\s+(\S+)\s+([\s\S]+)$/i);
    if (m) return { kind: "private", to: m[1], text: m[2], line: `/msg ${m[1]} ${m[2]}` };

    // Numa conversa direta, o site acrescenta o /msg por nós
    if (activeConversation && activeConversation.type === "dm") {
      return { kind: "private", to: activeConversation.name, text, line: `/msg ${activeConversation.name} ${text}` };
    }
    return { kind: "broadcast", text, line: text };
  }

  THI.Protocol = { parse, fromComposer, guessDataType, DATA_TYPES };
})();
