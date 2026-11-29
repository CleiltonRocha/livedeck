// Exemplo de cenas para o gravador de telas da skill (scripts/record-screens.mjs).
// Esta gravou a tela de Automações da Zeyn num servidor de desenvolvimento local,
// com dados de exemplo. Para o seu produto: troque origin, url e os passos de run.
const hideDev = `const st=document.createElement("style");st.textContent="nextjs-portal{display:none!important}";(document.head?document.head.appendChild(st):addEventListener("DOMContentLoaded",()=>document.head.appendChild(st)));localStorage.setItem("theme","light");`;

export default {
  origin: process.env.ORIGIN ?? "http://localhost:3000",
  out: "exemplo/zeyn/media/film",
  viewport: { width: 1280, height: 800 },
  scale: 1.25,
  init: hideDev,
  scenes: {
    automations: {
      url: "/dev/ui-review/review?view=automations&demo=1",
      start: [1000, 640],
      posterAt: 0.75,
      async run({ page, move, click, sleep }) {
        await sleep(900);
        await move(page.getByText("Promoção por palavra-chave").first(), { dur: 900 });
        await sleep(700);
        await move(page.getByText("38").first(), { dur: 800 });
        await sleep(700);
        await click(page.getByText("Quem vem do anúncio").nth(1), { dur: 900 });
        await sleep(1700);
        await move(page.getByText("qualquer anúncio").first(), { dur: 800 });
        await sleep(1000);
        await move(page.getByText(/Que bom que você chamou/).first(), { dur: 800 });
        await sleep(1100);
        await click(page.getByRole("button", { name: "Quero agendar" }).last(), { dur: 1000 });
        await sleep(1900);
        await page.evaluate(() => document.getElementById("app-sheet")?.scrollBy({ top: 420, behavior: "smooth" }));
        await sleep(1800);
        await move(page.getByText(/objetivo/i).first(), { dur: 900 });
        await sleep(1800);
      },
    },
  },
  stills: {
    "auto-list": { url: "/dev/ui-review/review?view=automations&demo=1" },
    "auto-ad": { url: "/dev/ui-review/review?view=automations&id=auto_ad&demo=1" },
  },
};
