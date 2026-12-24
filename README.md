<div align="center">

# livedeck

### O PowerPoint morreu. Apresentações agora são vivas.

**livedeck** é uma skill para o [Claude](https://claude.com/claude-code) que monta apresentações como **páginas HTML animadas com GSAP**: com as telas reais do produto, fundos pintados com a interface por cima e conversas que se digitam sozinhas. No fim, ela ainda grava o vídeo da apresentação rodando, pronto para as redes.

[**▶ Ver o exemplo ao vivo**](https://cleiltonrocha.github.io/livedeck/) &nbsp;·&nbsp; [Baixar a skill](https://github.com/CleiltonRocha/livedeck/releases/latest) &nbsp;·&nbsp; [Assistir ao vídeo](docs/zeyn-instagram-1920x1080.mp4)

<a href="https://cleiltonrocha.github.io/livedeck/"><img src="docs/preview.gif" alt="A apresentação da Zeyn rodando: títulos que entram linha a linha, a janela do app em perspectiva sobre fundo pintado, um celular digitando a conversa" width="100%"></a>

**Sem instalar nada:** no [site do Live Deck](https://livedeck.cleiltonrocha.dev/?utm_source=github&amp;utm_medium=readme&amp;utm_campaign=skill) a IA cria a apresentação no navegador. A primeira é grátis.

</div>

---

## Por que não slides

Slide é uma imagem parada com um texto em cima. Esta apresentação é uma página: o título sobe linha a linha, a gravação do produto toca dentro de uma janela que se levanta em perspectiva, o celular digita a conversa enquanto uma lista mostra o que acontece por trás, e o clique amplia o vídeo. Quem assiste percebe nos primeiros dois segundos que não é PowerPoint.

E você não arrasta caixinha nenhuma. Conta ao Claude o que quer apresentar, manda o site ou o material, e ele escreve o roteiro, grava as telas, monta os slides, fotografa cada um para conferir e entrega.

## O que você recebe

| | |
|---|---|
| **Pasta editável** | `index.html`, `deck.css`, `deck.js` e `media/`. É HTML: dá para ajustar qualquer coisa. |
| **Um arquivo só** | Tudo embutido (GSAP, fonte, imagens, vídeos). Abre em qualquer navegador, de um anexo de e-mail ou de um pen drive, **sem internet**. |
| **Vídeo** (se pedir) | A apresentação rodando, em MP4 liso a 60 quadros por segundo: 1920×1080, 1080×1350 ou 1080×1920. |

## Instalar

**Claude Code, como plugin** (recomendado):

```
/plugin marketplace add CleiltonRocha/livedeck
/plugin install livedeck@livedeck
```

**Claude Code, à mão:** copie a pasta `skills/livedeck` para `~/.claude/skills/`.

```bash
git clone https://github.com/CleiltonRocha/livedeck.git
cp -r livedeck/skills/livedeck ~/.claude/skills/
```

```powershell
git clone https://github.com/CleiltonRocha/livedeck.git
Copy-Item -Recurse livedeck\skills\livedeck "$env:USERPROFILE\.claude\skills\"
```

**claude.ai:** baixe o `livedeck.skill` da [página de releases](https://github.com/CleiltonRocha/livedeck/releases/latest) e envie na área de Skills das configurações. No claude.ai ela monta a apresentação; gravar as telas e o vídeo precisa rodar no seu computador, pelo Claude Code.

**O que precisa estar instalado** para gravar telas, conferir slides e gravar o vídeo: Node 18 ou mais novo, [ffmpeg](https://ffmpeg.org/download.html), Google Chrome e o Playwright (`npm i -D playwright` na pasta onde for trabalhar).

## Usar

É só pedir. A skill começa perguntando o que falta: **o site ou o material** (basta um) e **para quem é a apresentação, e o que essa pessoa deve decidir no fim**.

> Faz uma apresentação do meu produto: https://meusite.com.br. É para donos de clínica e eu quero que eles marquem uma demonstração.

> Transforma esse PDF de proposta numa apresentação animada, com a nossa marca.

> Grava um vídeo de 60 segundos dessa apresentação para o Instagram, horizontal, abrindo com uma frase forte.

Com o site, o Claude lê as páginas (o que o produto faz, planos, perguntas), puxa logo e cores, e grava as telas públicas. Com prints e gravações, usa os seus. Sem nada ainda, monta com uma interface de exemplo e fundos em gradiente, e avisa que é ilustração.

## Como é por dentro

```
skills/livedeck/
├── SKILL.md                      o fluxo: pedir material, roteiro, montar, conferir, entregar
├── assets/template/              o ponto de partida de toda apresentação
│   ├── index.html                um exemplo de cada tipo de slide
│   ├── deck.css                  palco, tipografia, vitrine, celular, abas, grade, gradientes
│   └── deck.js                   o motor (GSAP + SplitText)
├── references/
│   ├── components.md             cada peça, pronta para copiar
│   ├── motion.md                 como o movimento funciona e receitas
│   └── exemplo-zeyn-empresas.html
└── scripts/
    ├── record-screens.mjs        grava telas reais do produto (cursor desenhado na página)
    ├── shoot-slides.mjs          fotografa cada slide e lista erros do console
    ├── build-portable.mjs        junta tudo num HTML só (--cdn embute GSAP e fonte)
    └── record-deck-video.mjs     renderiza o vídeo da apresentação, quadro a quadro
```

O HTML só descreve os slides. Quase tudo é um atributo:

| Para | Use |
|---|---|
| Título que entra linha a linha | `class="split"` |
| Bloco que entra subindo ou de lado | `data-r` (`left`, `right`, `scale`, `fade`) |
| Número que conta | `data-count="64" data-suffix="%"` |
| Barra que cresce | `data-w="64"` |
| Camadas que seguem o mouse | `data-depth="1..4"` |
| Janela do app em perspectiva sobre fundo pintado | `.show` › `.show-bg` + `.win` |
| Clique amplia o vídeo | `data-zoom` |
| Abas que trocam sozinhas | `data-tabs="x" data-auto="5"` |
| Conversa de WhatsApp tocada por roteiro | `data-chat="id"` + um JSON com as falas |
| Cortina entre capítulos | `<body data-wipe>` |

Teclas: **→** avança, **G** abre o índice, **F** tela cheia (os controles só aparecem quando o mouse se mexe). Respeita `prefers-reduced-motion`.

## Por que o vídeo sai liso

Gravar a tela "ao vivo" perde quadros sempre que o navegador atrasa, e o vídeo sai travado. O `record-deck-video.mjs` não grava em tempo real: ele **controla o relógio da página**. A cada quadro, avança exatamente 1/60 de segundo, deixa o GSAP, os timers, as animações CSS e os vídeos internos se posicionarem nesse instante, fotografa e manda para o ffmpeg. Todo quadro existe, mesmo que leve meio segundo para ser feito.

## O exemplo: Zeyn para empresas

[`exemplo/zeyn/`](exemplo/zeyn/) é uma apresentação real de 17 slides da [Zeyn](https://zeyn.app.br), agentes de IA no WhatsApp para pequenas empresas. Tem as telas gravadas do produto sobre fundos pintados, uma conversa por ramo (salão, imobiliária, delivery, clínica) com o que o agente faz por trás, notificações chegando de madrugada, a origem do anúncio indo até o CRM, uma grade com tudo, planos e o fecho. No modo vídeo (`?filme`), ganha a abertura "O PowerPoint morreu." e o fecho que mostra o código.

[**Abrir ao vivo**](https://cleiltonrocha.github.io/livedeck/) ou, local, abra `exemplo/zeyn/index.html` no navegador.

O vídeo em [`docs/`](docs/) foi gerado assim:

```bash
node skills/livedeck/scripts/record-deck-video.mjs exemplo/zeyn/index.html video.mp4 \
  --steps exemplo/zeyn/roteiro-video.mjs
```

## Créditos

- Animação: [GSAP](https://gsap.com) e SplitText, gratuitos sob a licença padrão da GreenSock, carregados do jsDelivr.
- Fonte: [Instrument Sans](https://fonts.google.com/specimen/Instrument+Sans), SIL Open Font License.
- Fundos pintados e retratos do exemplo: [Unsplash](https://unsplash.com/license).
- Telas, marca e textos do exemplo: Zeyn, com dados fictícios.

## Licença

O código (a skill, o motor e os scripts) está sob a [licença MIT](LICENSE). A marca, as telas e os textos da Zeyn no exemplo continuam sendo da Zeyn: use como referência, não como material da sua empresa.

---

<div align="center">

Feito por [Cleilton Rocha](https://github.com/CleiltonRocha) com o Claude Code.

</div>

<details>
<summary><b>English</b></summary>

**livedeck** is a Claude skill that builds presentations as animated HTML pages (GSAP) instead of slides: real product recordings on painted backdrops, chats that type themselves, tabs, counters, zoom and a clean fullscreen. It delivers an editable folder, a single offline HTML file and, on request, a smooth 60 fps video of the deck playing (rendered frame by frame with a virtual clock). Install in Claude Code with `/plugin marketplace add CleiltonRocha/livedeck` and `/plugin install livedeck@livedeck`. The skill and its prompts are written in Portuguese; it works in any language you ask in.

</details>
