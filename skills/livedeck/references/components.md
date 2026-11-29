# Componentes

Todos já estilizados em `deck.css`. Copie o trecho, troque o conteúdo. O palco tem 1600×900 e a folha tem 96 px de margem lateral (`.slide{padding:76px 96px 60px}`).

## Sumário
- Slide e seções
- Vitrine (app sobre fundo)
- Recurso com vitrine no canto (`.feat`)
- Cartão flutuante (`.over`)
- Celular e conversa
- Abas e painéis
- Números
- Grade (bento)
- Planos
- Janela de código
- Ícones
- Tokens de cor

## Slide e seções

```html
<section class="slide" id="s-recurso" data-title="Título curto no índice" data-section="Capítulo" data-dur="6">
  …
</section>
```

- `id` serve para `Deck.scene`. `data-title` aparece no índice e na barra. `data-section` agrupa a barra de progresso e dispara a cortina de capítulo (com `<body data-wipe>`).
- `data-dur` é quanto o slide fica na tela no modo filme sem roteiro.
- Variações: `slide mid` (conteúdo centralizado na vertical), `slide dark` (fundo tinta), `slide tone` (fundo do painel).
- `data-film="only"`: só aparece no vídeo (`?filme`). `data-film="skip"`: some do vídeo.

Cabeçalho padrão:

```html
<div class="head">
  <span class="eyebrow" data-r><i style="--c:var(--green)"></i>Rótulo curto</span>
  <h2 class="t-l split">O título é uma frase completa.</h2>
</div>
```

Tamanhos: `t-hero` (84), `t-xl` (70), `t-l` (54), `t-m` (42), `t-s` (26). `lead` para o parágrafo de apoio, `src` para fonte de dado.

## Vitrine (app sobre fundo)

O efeito da landing page: um fundo pintado (ou gradiente), a janela do navegador por cima com sombra longa, e ela se levanta em perspectiva quando o slide entra.

```html
<figure class="show" style="height:560px">
  <img class="show-bg" src="media/backdrops/tinta.webp" alt="" data-depth="1">
  <!-- ou, sem foto: <div class="show-bg mesh m3" data-depth="1"></div> -->
  <div class="show-in"><div class="win-wrap" data-depth="2"><div class="win" data-zoom>
    <div class="win-bar"><div class="lights"><i></i><i></i><i></i></div>
      <div class="url"><svg class="ic"><use href="#i-lock"/></svg>app.produto.com</div><div class="sp"></div></div>
    <video muted playsinline loop preload="none" data-src="media/film/inbox.mp4" poster="media/film/inbox.webp"></video>
    <div class="win-prog"><b></b></div>
  </div></div></div>
</figure>
```

- `data-src` (não `src`): o motor só carrega o vídeo quando o slide chega, e pré-carrega o próximo. No primeiro slide use `preload="auto"`.
- A barrinha `.win-prog` mostra o progresso do vídeo.
- Para imagem parada: `<img class="shot" src="…">` no lugar do `<video>`.
- Recorte do vídeo: `style="--ar:1104/616"` no vídeo muda a proporção; `--pos` move o enquadramento.
- `.mesh.m1` a `.m5`: lavanda, pêssego, menta, areia, noite.

## Recurso com vitrine no canto (`.feat`)

O slide de recurso mais forte: texto à esquerda, vitrine ancorada no canto inferior direito, sangrando para fora da folha. Os estilos `.feat` estão no `<style>` do template (copie se montar do zero).

```html
<section class="slide" id="s-x" data-title="…" data-section="…">
  <div class="feat">            <!-- .feat.rev inverte os lados -->
    <div class="txt">
      <span class="eyebrow" data-r><i style="--c:var(--orange)"></i>Recurso</span>
      <h2 class="t-m split mt16">O que resolve.</h2>
      <ul class="bul"><li data-r><span><b>Destaque</b> e o resto.</span></li></ul>
    </div>
    <figure class="show"> … vitrine sem height … </figure>
  </div>
</section>
```

Alterne `.feat` e `.feat.rev` entre slides seguidos.

## Cartão flutuante (`.over`)

O "acontecimento" da tela, por cima da vitrine. Posição absoluta no slide; flutua devagar com `data-float`.

```html
<div class="over" style="left:470px;top:640px" data-r="left" data-delay="0.8">
  <div data-float class="row g12" style="align-items:center">
    <img class="face" src="media/people/ana.webp" alt="">   <!-- ou <span class="ico">…</span> ou <div class="orb" style="--sz:30px"></div> -->
    <div>Transferido para Vendas<small>com o resumo da conversa</small></div>
  </div>
</div>
```

Coloque onde não cubra o que a gravação mostra. Confira na captura.

## Celular e conversa

```html
<div class="phone"><div class="scr">
  <div class="ph-top"><div class="ph-av">S</div><div><b>Studio Navalha</b><small>Duda · agente de IA</small></div></div>
  <div class="ph-body" data-chat="chat-salao"></div>
  <div class="ph-in"><span>Mensagem</span><i></i></div>
</div></div>

<ol class="trail" data-trail>
  <li><span class="no">1</span><div><b>Consultando a agenda</b><small>9:00 e 10:30 livres</small></div></li>
</ol>

<script type="application/json" id="chat-salao">[
  {"who":"me","text":"Tem horário sábado?","time":"21:14","gap":0.3},
  {"who":"typing","dur":0.9,"step":0},
  {"who":"them","text":"Tem sim: 9h ou 10h30.","time":"21:14"},
  {"who":"them","text":"Posso ajudar com mais algo?","buttons":["Sim","Não"]},
  {"who":"tap","text":"Sim"},
  {"who":"them","doc":{"name":"guia.pdf","meta":"PDF · 1 página"},"html":"Guia emitida."},
  {"who":"event","text":"Horário marcado · sábado, 10:30"}
]</script>
```

- `who`: `me` (cliente, verde à direita), `them` (empresa), `typing` (três pontos por `dur` s), `tap` (marca um botão), `event` (faixa amarela no meio).
- Extras em `them`: `list` (botão "Ver opções"), `buttons`, `doc` (cartão de PDF), `html` em vez de `text`.
- `gap` é o intervalo antes da linha; `step` acende o item N do `[data-trail]` mais próximo.
- A conversa toca quando o slide (ou a aba) entra. `data-chat-replay` num botão repete.
- Mostrar só balões estáticos: escreva `<div class="b in">…<span class="tm">09:41</span></div>` direto no `.ph-body`.

## Abas e painéis

```html
<div class="tabs" data-tabs="ramos" data-auto="8"><button>Salão</button><button>Clínica</button></div>
<div class="panels" data-panels="ramos" style="height:600px">
  <div>painel 1</div>
  <div>painel 2</div>
</div>
```

`data-auto` troca sozinho a cada N s até alguém clicar. O painel ativo toca os vídeos e a conversa dele; os outros pausam. Dê altura fixa ao `.panels`.

## Números

```html
<div class="stat" data-r>
  <span class="n" data-count="64" data-suffix="%">0%</span>
  <div class="bar"><b data-w="64"></b></div>
  <p class="small">das prefeituras já atendem por WhatsApp.</p>
</div>
<p class="src">Fonte: TIC Governo 2025 (CGI.br), 3.253 prefeituras, jul/2026.</p>
```

`.stat` está no template. O conteúdo inicial ("0%") é o que aparece com movimento reduzido antes de contar; o motor escreve o final.

## Grade (bento)

```html
<div class="bento">
  <div class="tile big" data-r="scale">…</div>   <!-- 2×2, fundo tinta -->
  <div class="tile wide">…</div>                 <!-- 2×1 -->
  <div class="tile">…</div>
  <div class="tile mesh m4">…</div>              <!-- com gradiente -->
</div>
```

Some as células para fechar a grade (4 colunas): um `big` (4) + `wide` (2) + seis simples (6) = 3 linhas cheias.

## Planos

`.plans` + `.plan` (e `.plan.hi` para o destacado, em tinta). Preço com `data-count` e `data-prefix="R$ "` conta ao entrar.

## Janela de código

Para o slide "como foi feito" do vídeo:

```html
<div class="code" data-r="scale"><div class="code-bar"><i></i><i></i><i></i><span>index.html</span></div>
<div class="code-in">
  <div data-r="left" data-delay="0.5"><span class="tg">&lt;section</span> <span class="at">class</span>=<span class="st">"slide"</span><span class="tg">&gt;</span></div>
</div></div>
```

Cores: `.tg` tag, `.at` atributo, `.st` valor, `.cm` comentário. Cada linha com `data-r="left"` e delay crescente parece digitada. (Os estilos `.code` estão no exemplo da Zeyn; copie de lá.)

## Ícones

Símbolos SVG no topo do `<body>`, usados com `<svg class="ic"><use href="#i-check"/></svg>`. Traço 1.7, `currentColor`. Tamanhos: `.ic` 20, `.ic.s` 16, `.ic.l` 24. Desenhe ícones simples de 24×24; evite misturar bibliotecas.

## Tokens de cor

Em `:root` do `deck.css`. Para adaptar à marca, mude `--accent` (ação principal) e `--accent-ink` (texto sobre ele); o resto é neutro de propósito. Cores de ponto: `--violet --green --orange --blue --teal --pink --red --amber`, usadas como `style="--c:var(--green)"` em `.eyebrow i`, `.chip i` e `.dotc`.
