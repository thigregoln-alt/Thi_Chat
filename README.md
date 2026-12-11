# THI chat · site (frontend)

Site do projeto final de Python (ATEC Palmela): um chat para várias pessoas em que o
servidor trava dados pessoais antes de as mensagens chegarem a alguém.

## Como abrir

1. Descompacta a pasta `thi-chat`.
2. Dá **duplo clique em `index.html`**. Abre no Chrome, Edge ou Firefox.
3. Não precisa de internet nem de instalar nada: as bibliotecas e as letras estão na pasta.

## As páginas

| Endereço | Página | O que tem |
|---|---|---|
| `#/` | Entrada | Título animado, a secção que mostra uma mensagem a ser travada, a lista do que o chat faz e o formulário para entrar |
| `#/chat` | Chat | O canal `#geral`, as mensagens diretas, os avisos de bloqueio e a caixa de escrita |
| `#/privacidade` | Privacidade | Os números, os 6 tipos de dados, um testador de frases e o registo de avisos |

O menu (botão quadrado em cima à direita) tem as páginas e algumas opções: som, avisos,
pré-aviso, esconder dados, entradas e saídas, e movimento reduzido.

## Estrutura

```
thi-chat/
├─ index.html            as 3 páginas, o cabeçalho e o menu
├─ css/                  base (cores 60-30-10, letras), botões, uma folha por página, telemóvel
├─ js/
│  ├─ bridge/
│  │  ├─ protocol.js       traduz as linhas do servidor ("Ana: olá", "[BLOQUEADO] ...")
│  │  ├─ connection.js     ÚNICO ponto de contacto com o "servidor"
│  │  └─ mock-transport.js servidor simulado (só para a demonstração)
│  ├─ data/mock-data.js  pessoas, histórico e respostas inventadas
│  ├─ background.js      fundo: curvas de nível + manchas que seguem o rato (Canvas)
│  ├─ motion.js          animações (GSAP, ScrollTrigger, Lenis)
│  ├─ router.js          troca de páginas pelo "#"
│  ├─ entrada.js, chat.js, privacidade.js, menu.js
│  └─ app.js             junta tudo e arranca
└─ assets/               letras (Archivo, Instrument Serif, JetBrains Mono) e ícone
```

## O que é só demonstração

- Nesta fase **o servidor é simulado no navegador** (`mock-transport.js`). Nada sai do computador.
- As regex em JavaScript são **uma imitação** para a demo reagir. A deteção verdadeira é a do
  servidor Python (`deteccao.py`).
- O protocolo não tem histórico, reações, "a escrever…" nem confirmação de entrega.
  Isso existe só na demo, para a interface ter vida.
- Quando chega `[BLOQUEADO] ...`, o site marca como bloqueada a tua mensagem mais antiga que
  ainda não teve resposta (o protocolo não diz qual foi).

## Onde entra a ponte real

Em `js/bridge/connection.js`, na função `createTransport()`. Hoje devolve o `MockTransport`.
Depois devolve um transporte com WebSocket que fale com a ponte Python. Esse transporte só
precisa de `connect(nome)`, `send(linha)`, `close()` e `on(evento, função)`, e de emitir
`open`, `line`, `status` e `close`. O resto do site não muda.
