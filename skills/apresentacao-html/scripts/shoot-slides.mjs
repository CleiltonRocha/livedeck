#!/usr/bin/env node
// shoot-slides.mjs — fotografa cada slide de uma apresentação depois que as
// animações assentam, e lista os erros do console. É assim que se confere o
// layout: abrir as imagens e olhar, slide a slide.
//
//   node shoot-slides.mjs caminho/index.html saida/ [1,4,7] [--wait 3500] [--film]
//
// Sem lista, fotografa todos. --film abre no modo filme (sem barra, slides
// data-film="only" incluídos, avanço manual). Precisa do Playwright no projeto.
import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { pathToFileURL } from "node:url";

const require = createRequire(pathToFileURL(path.join(process.cwd(), "noop.js")));
let chromium;
try {
  ({ chromium } = require("playwright"));
} catch {
  ({ chromium } = require("@playwright/test"));
}

const args = process.argv.slice(2);
const flag = (name) => {
  const i = args.indexOf(name);
  return i >= 0 ? args.splice(i, 2)[1] : undefined;
};
const wait = Number(flag("--wait") ?? 3500);
const film = args.includes("--film");
if (film) args.splice(args.indexOf("--film"), 1);
const [deckPath, out = "slides", only = ""] = args;
if (!deckPath) {
  console.error("uso: node shoot-slides.mjs index.html saida/ [1,2,3] [--wait ms] [--film]");
  process.exit(1);
}
const pick = only.split(",").filter(Boolean).map(Number);
fs.mkdirSync(out, { recursive: true });
const url = pathToFileURL(path.resolve(deckPath)).href + (film ? "?filme&manual" : "");
const browser = await chromium.launch({ channel: process.env.PW_CHANNEL ?? "chrome" });
const page = await browser.newPage({ viewport: film ? { width: 1600, height: 900 } : { width: 1600, height: 980 } });
const errors = [];
page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
page.on("pageerror", (e) => errors.push(String(e)));
await page.goto(`${url}#1`);
await page.waitForFunction(() => window.Deck && window.Deck.cur >= 0, null, { timeout: 15000 });
const n = await page.evaluate(() => window.Deck.slides.length);
for (let i = 1; i <= n; i++) {
  if (pick.length && !pick.includes(i)) continue;
  await page.goto(`${url}#${i}`);
  await page.reload();
  await page.waitForFunction(() => window.Deck && window.Deck.cur >= 0, null, { timeout: 15000 });
  await page.waitForTimeout(wait);
  await page.screenshot({ path: path.join(out, `s${String(i).padStart(2, "0")}.png`) });
  console.log(`slide ${i}/${n}`);
}
console.log(errors.length ? `erros no console:\n${errors.slice(0, 20).join("\n")}` : "sem erros no console");
await browser.close();
