# Movimento

O motor (`deck.js`) usa GSAP 3.15 com SplitText. Tudo o que é comum já é atributo; só escreva GSAP numa cena própria quando o slide conta algo que nenhum atributo conta.

## O que acontece ao entrar num slide

1. O slide anterior sai subindo 12 px e some (0,3 s).
2. Se mudou de `data-section` e o `<body>` tem `data-wipe`, uma cortina escura sobe com "Capítulo N · nome" e desce (≈1,1 s).
3. Linhas de `.split` sobem de trás de uma máscara (expo.out, 1 s, 75 ms entre linhas).
4. `[data-r]` entram em sequência (0,8 s, 50 ms entre cada, mais `data-delay`).
5. Vitrines: o fundo assenta de 110% para 100% em 2,8 s; a janela vem de baixo, inclinada 14° em X, e se endireita (1,3 s).
6. Contadores, barras, máquina de escrever, conversas e abas automáticas começam.
7. `Deck.scene(id).enter(slide)` roda por último.

Ao sair: vídeos pausam, conversas e abas automáticas param, `leave(slide)` roda. Mate ali tudo o que a cena começou (timelines, `delayedCall`, `repeat:-1`), senão continua rodando escondido.

## Escrevendo uma cena

```js
Deck.scene("s-problema", {
  enter(s) {
    this.tl?.kill();
    this.tl = gsap.timeline({ delay: Deck.rm ? 0 : 0.8 });
    // … o que acontece
  },
  leave() {
    this.tl?.kill();
  },
});
```

- Sempre respeite `Deck.rm` (movimento reduzido): duração 0, sem loops.
- Comece do estado inicial com `gsap.set`/`fromTo`, porque a cena roda de novo toda vez que se volta ao slide.
- `Deck.on("tab", ({name, i}) => …)`, `Deck.on("slide", ({i, slide}) => …)` e `Deck.on("chat:step", ({n}) => …)` para reagir a eventos.

## Receitas que funcionam

**Notificações chegando** (o problema): crie os elementos num `tl.call`, a cada 0,75 s, entrando de cima com `fromTo({y:-16, autoAlpha:0, scale:.97}, …)`; atualize um relógio e um contador; no fim, marque cada uma como resolvida em sequência.

**Ponto viajando por um caminho** (origem → destino): um trilho com um ponto; `tl.to(dot, {left:"50%"})` entre a entrada de um cartão e do próximo.

**Risco numa palavra** (abertura de vídeo): `.strike::after` com `transform:scaleX(var(--k))` e `gsap.fromTo(el, {"--k":0}, {"--k":1})`.

**Linha desenhando** (diagramas): `path.getTotalLength()`, `strokeDasharray` e `strokeDashoffset` de L para 0.

**Cartões trocando de coluna** (kanban): `stagger: {each: .25, repeat: -1, yoyo: true, from: "random"}` na cor; reverta em `leave` com `tween.revert()`.

## Durações e curvas

- Entrada de conteúdo: 0,6 a 1 s, `power3.out` ou `expo.out`.
- Troca de estado (aba, pílula, cor): 0,3 a 0,45 s.
- Loops discretos: flutuação de 6 a 12 px em 2,6 a 4 s, `sine.inOut`, yoyo.
- Deslocamento de entrada: 14 a 28 px. Mais que isso parece PowerPoint.
- Nada gira, pula ou pisca sem significar alguma coisa.

## Modo filme (`?filme`)

- Sem barra, sem cursor do sistema; slides `data-film="only"` entram, `data-film="skip"` saem.
- Sem `&manual`, avança sozinho por `data-dur` de cada slide.
- `&hold` espera `Deck.start()` — o gravador de vídeo usa isso para começar a filmar antes da primeira animação.
