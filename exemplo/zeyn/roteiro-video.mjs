// Roteiro do vídeo horizontal (≈74 s) que está em docs/:
//   node skills/apresentacao-html/scripts/record-deck-video.mjs exemplo/zeyn/index.html video.mp4 --steps exemplo/zeyn/roteiro-video.mjs
// Os números são a ordem no modo filme: 1 é a abertura "O PowerPoint morreu".
export default async ({ go, wait, move, click, press }) => {
  await go(1); // O PowerPoint morreu.
  await wait(4300);

  await go(2); // capa: o mouse passeia e as camadas se mexem
  await wait(1300);
  await move(".cap-phone", { dur: 1400 });
  await move("#s-capa .win", { dur: 1600 });
  await wait(1200);

  await go(3); // as mensagens da madrugada e a Lia respondendo
  await wait(6400);

  await go(5); // conversa por ramo: muda de aba no meio
  await wait(4600);
  await click('[data-tabs="uses"] button:nth-child(3)', { dur: 900 });
  await wait(5600);

  await go(7); // caixa de entrada: clica e amplia a gravação
  await wait(2600);
  await click("#s-inbox .win", { dur: 900 });
  await wait(2600);
  await press("Escape");
  await wait(900);

  await go(9); // negócios
  await wait(4200);
  await go(10); // automações
  await wait(3600);
  await go(11); // origem do anúncio
  await wait(4400);

  await go(14); // copiloto
  await wait(4400);
  await go(15); // tudo num lugar
  await wait(3000);

  await go(17); // planos
  await wait(4200);
  await go(18); // fim
  await wait(3400);
  await go(19); // como foi feito
  await wait(4800);
};
