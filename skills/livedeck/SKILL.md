---
name: livedeck
description: 'Cria apresentações de slides em HTML que substituem o PowerPoint — uma página animada com GSAP, com as telas reais do produto, fundos em gradiente com a interface por cima, conversas que se digitam sozinhas, abas, contadores, zoom e tela cheia sem controles. O entregável é sempre a apresentação em slides: a pasta editável e um arquivo .html único que abre offline. Use sempre que pedirem apresentação, deck, slides, pitch, demo de produto, proposta comercial visual, material de vendas, apresentação a partir de um site ou de um material enviado, "apresentação animada", "em HTML", "com GSAP" ou "no lugar do PowerPoint/Keynote/Canva" — mesmo que não digam "HTML". Só exporte vídeo quando a pessoa pedir um vídeo com essas palavras. Não use quando pedirem explicitamente um arquivo .pptx, .key ou Google Slides.'
---

# livedeck — apresentações vivas em HTML

O resultado é uma página, não um arquivo de slides: o texto entra linha a linha, a gravação do produto toca dentro de uma janela que se levanta em perspectiva, o celular digita a conversa e o clique amplia o vídeo. Quem assiste percebe que não é PowerPoint nos primeiros dois segundos, e essa é a função da skill.

A base está pronta em `assets/template/` (motor, estilos e um exemplo de cada tipo de slide). O trabalho é **conteúdo e composição**, não reescrever o motor.

## O que entregar

O resultado é **sempre uma apresentação de slides**. Não ofereça, não pergunte e não gere vídeo por conta própria: o MP4 é um extra que só existe quando a pessoa pede um vídeo com essas palavras.

1. Uma pasta editável: `index.html`, `deck.css`, `deck.js` e `media/` (GSAP e fonte vêm de CDN; para editar sem internet, baixe-os para `vendor/` e troque os links).
2. Um arquivo único (`scripts/build-portable.mjs … --cdn`) que abre sem internet: é o que a pessoa manda por e-mail ou leva num pen drive.
3. Só se a pessoa pedir vídeo explicitamente: um MP4 gravado da própria apresentação (`scripts/record-deck-video.mjs`, seção 8).

## Antes de começar

Para montar e conferir os slides bastam Node 18 ou mais novo, o Google Chrome e o Playwright. O ffmpeg só é necessário para gravar telas do produto ou exportar vídeo.

Os scripts precisam de Node 18 ou mais novo, do ffmpeg no PATH, do Google Chrome e do Playwright instalado na pasta onde eles rodam (`npm i -D playwright`; fora de um projeto, crie uma pasta de trabalho com `npm init -y` antes). Confira com `node -v` e `ffmpeg -version` e instale o que faltar antes de gravar.

Nos comandos abaixo, `<skill>` é a pasta desta skill (no Claude Code, `${CLAUDE_SKILL_DIR}`; instalada à mão, `~/.claude/skills/livedeck`).

## Fluxo

### 1. Pedir o site ou o material

Uma apresentação boa precisa de conteúdo verdadeiro e de telas reais, e isso vem de quem pediu. Se a pessoa ainda não mandou nada, peça numa mensagem só, curta, deixando claro que **basta uma das opções**:

- **O site** do produto ou da empresa. Você lê as páginas (o que faz, para quem, planos e preços, perguntas frequentes), tira dali o logo, as cores e a fonte, e grava ou fotografa as telas públicas com `scripts/record-screens.mjs`.
- **O material que ela já tem:** logo, prints ou gravações de tela do produto, a apresentação antiga (PDF ou PPTX), a página de preços, textos de venda, números com fonte.
- **O código do produto**, quando a conversa acontece dentro do projeto: leia o README e as telas, e grave o app rodando localmente.

E duas perguntas que nenhum material responde: **para quem** é a apresentação (cliente final, empresa, órgão público, investidor) e **o que essa pessoa deve decidir no fim** (comprar, marcar uma demonstração, aprovar um contrato).

Não pergunte se ela quer vídeo. Se ela não pediu vídeo, a entrega é só a apresentação.

Se a primeira mensagem já trouxe o site, os arquivos ou o público, não pergunte de novo: comece com o que tem e peça só o que faltar. Produto atrás de login: peça que a pessoa mande prints ou grave as telas; nunca peça senha. Sem site e sem material (produto ainda em ideia): monte com a interface de exemplo (`.mock`) e os fundos `.mesh`, e diga que as telas são ilustração até chegar a real.

### 2. Entender o que vai ser contado

Com o material em mãos, separe o que é verdade hoje:
- **O que o produto faz.** Cada frase da apresentação precisa ser verdadeira agora. Recurso planejado entra como planejado, ou não entra.
- **Números com fonte.** Dado de mercado só com quem mediu e quando; preço só da página oficial ou do arquivo de preços. Sem fonte, sem número.
- **A marca:** logo, cor principal e fonte, tirados do site ou do material. Confirme com a pessoa se não estiver óbvio.

### 3. Roteiro antes de slide

Escreva o roteiro como lista de títulos — cada título é uma frase completa que se sustenta sozinha ("Quem responde primeiro leva o cliente.", não "Problema"). Um arco que funciona:

abertura forte → o problema de quem assiste → como o produto resolve (um recurso por slide, com a tela real) → prova (números, comparação, o que já funciona) → preço/plano → próximo passo.

12 a 20 slides. (Só se pedirem vídeo: 8 a 12 cenas para 60 s.)

### 4. Material visual

A apresentação vive das telas reais, mostradas dentro dos slides. Em ordem de preferência:
1. **O que a pessoa mandou:** prints e gravações dela (converta vídeo para MP4 H.264 sem áudio com ffmpeg), imagens da landing page, a pasta de mídia do projeto.
2. **Captura estática** das telas com `scripts/record-screens.mjs --stills`: é o padrão para montar os slides.
3. **Gravação curta de uma tela** (o mesmo script, sem `--stills`; Playwright + ffmpeg, cursor desenhado na página) só quando um recurso precisa de movimento para ser entendido, e sempre como uma janela dentro de um slide, nunca como o entregável. Um fluxo de 12 a 25 s por recurso; veja o cabeçalho do script para o formato das cenas.
4. **Interface de exemplo em CSS** (`.mock` no template) só enquanto não há a tela real; diga ao usuário que é ilustração.

Fundos: foto de tinta/textura se houver; senão as malhas `.mesh.m1` a `.m5` (gradiente com grão), que já leem como tinta.

### 5. Montar

Copie `assets/template/` para a pasta do projeto e edite `index.html`. Leia `references/components.md` para as peças (vitrine, celular, abas, grade, preço, código) e `references/motion.md` para os atributos de animação. `references/exemplo-zeyn-empresas.html` é uma apresentação real completa (17 slides + abertura e fecho de vídeo), útil para ver como as peças se combinam.

Regras de composição que fazem a diferença:
- **Uma ideia por slide.** Título + no máximo 3 pontos + uma imagem. Se precisa de mais, são dois slides.
- **A tela real é a heroína.** Use a vitrine (`.show` + `.win`) ancorada no canto, sangrando para fora da folha; o texto fica à esquerda com ~420 px.
- **Algo flutua por cima** da vitrine: um cartão `.over` com o acontecimento da tela ("Transferido para Vendas · com o resumo"). É o que dá profundidade.
- **Alterne o lado** da vitrine entre slides (`.feat` / `.feat.rev`) e quebre o ritmo com um slide escuro (`.slide.dark`) ou uma grade.
- **Movimento com propósito:** cada animação mostra algo acontecendo (a mensagem chegando, o número contando, o cartão mudando de coluna). Nada gira à toa.
- **Cor só no ponto.** Fundo neutro, o acento (`--accent`) em poucos lugares: a ação principal e um destaque por slide.
- Adapte `--accent`, a fonte e o logo (`<symbol id="logo">`) à marca do usuário. Se o projeto tem design system, siga-o.

### 6. Conferir — não pule

Fotografe todos os slides e olhe cada imagem:

```bash
node <skill>/scripts/shoot-slides.mjs pasta/index.html /tmp/slides --wait 4000
```

Procure: texto cortado ou sobreposto, vitrine cobrindo o título, slide com metade vazia, cartão flutuante em cima de algo importante, vídeo preto. O script também lista erros do console. Corrija e fotografe de novo até ficar limpo. Teste os interativos (abas, zoom, tela cheia) clicando de verdade.

### 7. Arquivo único

```bash
node <skill>/scripts/build-portable.mjs pasta/index.html "pasta/Nome da apresentação.html" --cdn
```

`--cdn` baixa e embute o GSAP e a fonte; sem ele, o arquivo precisa de internet para animar. Vídeos deixam o arquivo grande (10 a 20 MB é normal); avise se passar de 25 MB, o limite comum de anexo.

### 8. Vídeo (só quando pedirem explicitamente)

Pule esta seção se a pessoa não pediu um vídeo com essas palavras. A apresentação já está entregue nos passos 1 a 7.

A apresentação tem um **modo filme** (`?filme`): sem barra, sem cursor do sistema, com os slides `data-film="only"` incluídos. Para redes sociais, abra com um slide `data-film="only"` que prende em 3 s (uma frase provocativa) e feche com outro que diga o que é aquilo.

Escreva um roteiro (`roteiro-video.mjs`) que vai de slide em slide e faz uma ou duas interações visíveis (trocar uma aba, ampliar um vídeo) e grave:

```bash
node <skill>/scripts/record-deck-video.mjs pasta/index.html video.mp4 --steps roteiro-video.mjs --size 1920x1080
```

Tamanhos: `1920x1080` horizontal (YouTube, Instagram horizontal, LinkedIn), `1080x1350` retrato do feed, `1080x1920` Reels/Stories (para os dois últimos, aumente as fontes ou crie slides próprios, porque o palco é horizontal). A saída já vem em H.264 yuv420p, que o Instagram aceita. Gere uma imagem de capa com `ffmpeg -ss 2.5 -i video.mp4 -frames:v 1 capa.jpg`. Música e narração ficam por conta do usuário ou de outra ferramenta; o vídeo sai mudo.

## O motor em uma tela

| Precisa de | Use |
|---|---|
| Título que entra linha a linha | `class="split"` |
| Bloco que entra subindo/de lado | `data-r` (`""`, `left`, `right`, `scale`, `fade`) e `data-delay` |
| Número que conta | `data-count="64" data-suffix="%"` (`data-dec`, `data-prefix`) |
| Barra que cresce | `data-w="64"` |
| Camadas que seguem o mouse | `data-depth="1..4"` |
| Algo flutuando | `data-float` |
| Janela do app entrando em perspectiva | `.show` > `.show-bg` + `.win` |
| Clique amplia | `data-zoom` |
| Abas que trocam sozinhas | `data-tabs="x" data-auto="5"` + `data-panels="x"` |
| Texto digitado | `data-type` |
| Conversa de WhatsApp | `data-chat="id-do-roteiro"` + `<script type="application/json" id="…">` |
| Lista que acende com a conversa | `data-trail` (passos com `step` no roteiro) |
| Cortina entre capítulos | `<body data-wipe>` + `data-section` em cada slide |
| Cena própria | `Deck.scene("id-do-slide", { enter(s) {}, leave(s) {} })` |

Teclas: setas/espaço avançam, `G` índice, `F` tela cheia (a barra só aparece quando o mouse se mexe), clique no vídeo amplia. `prefers-reduced-motion` desliga as animações sozinho.

## Erros comuns

- **Inventar recurso ou número** para o slide ficar bonito. Uma frase falsa derruba a apresentação inteira na frente do cliente.
- **Texto demais.** Se o slide tem parágrafo, vira dois slides ou vira fala.
- **Não fotografar.** Layout de 1600×900 escalado engana; só a captura mostra o que sobrepõe.
- **Vídeo com fundo branco atrás do app.** A janela branca some na folha branca; ponha sempre um fundo (foto ou `.mesh`).
- **Esquecer o arquivo único.** A pasta não abre direito se a pessoa mover só o `index.html`.
