#!/usr/bin/env node
// record-screens.mjs — grava telas reais de um produto como vídeos curtos para
// a apresentação: navegador controlado pelo Playwright, cursor desenhado na
// própria página (o screencast do Chrome não tem cursor), quadros capturados
// pelo CDP e montados no ffmpeg. Cada cena é um passeio curto por um fluxo.
//
//   node record-screens.mjs cenas.mjs              # todas as cenas
//   node record-screens.mjs cenas.mjs mapa caixa   # algumas
//   node record-screens.mjs cenas.mjs --stills     # só as imagens paradas
//
// cenas.mjs (no projeto) exporta:
//   export default {
//     origin: "http://localhost:3000",         // ou env ORIGIN
//     out: "apresentacao/media/film",           // ou env OUT
//     viewport: { width: 1440, height: 900 }, scale: 1.25,
//     init: "/* JS injetado antes de cada página, ex.: esconder overlay de dev */",
//     scenes: { nome: { url: "/caminho", start: [x, y], posterAt: 0.8,
//                       crop: "w:h:x:y", prepare: async (page) => {}, run: async (api) => {} } },
//     stills: { nome: { url: "/caminho", prepare: async (page) => {} } },
//   }
//
// api dentro de run: page, sleep(ms), move(locator), click(locator), type(texto),
// press(tecla), scrollTo(seletor, y). Um passo que não acha o alvo é pulado e a
// gravação segue. Precisa do Playwright no projeto (npm i -D playwright) e do
// ffmpeg no PATH. Saída: <out>/<nome>.mp4 (H.264, sem áudio) e <nome>.webp.

import { spawnSync } from "node:child_process";
import fs from "node:fs";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";

const require = createRequire(pathToFileURL(path.join(process.cwd(), "noop.js")));
let chromium;
try {
  ({ chromium } = require("playwright"));
} catch {
  ({ chromium } = require("@playwright/test"));
}

const [cfgPath, ...rest] = process.argv.slice(2);
if (!cfgPath) {
  console.error("uso: node record-screens.mjs cenas.mjs [cena...] [--stills]");
  process.exit(1);
}
const cfg = (await import(pathToFileURL(path.resolve(cfgPath)).href)).default;
const ORIGIN = process.env.ORIGIN ?? cfg.origin ?? "http://localhost:3000";
const OUT = process.env.OUT ?? cfg.out ?? "media/film";
const VIEWPORT = cfg.viewport ?? { width: 1440, height: 900 };
const SCALE = cfg.scale ?? 1.25;
const OUT_W = Math.round((VIEWPORT.width * SCALE) / 2) * 2;
const OUT_H = Math.round((VIEWPORT.height * SCALE) / 2) * 2;
fs.mkdirSync(OUT, { recursive: true });

const CURSOR = `
  const c = document.createElement("div");
  c.style.cssText = "position:fixed;left:0;top:0;z-index:2147483647;pointer-events:none;width:22px;height:22px;transform:translate(-100px,-100px);transition:scale .09s ease-out;transform-origin:3px 2px;filter:drop-shadow(0 2px 3px rgba(0,0,0,.28))";
  c.innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22"><path d="M4 2.5v17.2l4.7-4.4 3 6.9 2.8-1.2-3-6.8h6.4L4 2.5z" fill="#111" stroke="#fff" stroke-width="1.4" stroke-linejoin="round"/></svg>';
  const mount = () => document.documentElement.appendChild(c);
  document.documentElement ? mount() : addEventListener("DOMContentLoaded", mount);
  addEventListener("mousemove", (e) => { c.style.transform = "translate(" + (e.clientX - 3) + "px," + (e.clientY - 2) + "px)"; }, true);
  addEventListener("mousedown", () => { c.style.scale = "0.86"; }, true);
  addEventListener("mouseup", () => { c.style.scale = "1"; }, true);
`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const ease = (k) => (k < 0.5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2);
const ff = (args) => {
  const r = spawnSync("ffmpeg", ["-y", "-loglevel", "error", ...args], { stdio: "inherit" });
  if (r.status !== 0) throw new Error(`ffmpeg falhou: ${args.join(" ")}`);
};

async function open(def, cursor) {
  const browser = await chromium.launch({
    channel: process.env.PW_CHANNEL ?? "chrome",
    args: [`--force-device-scale-factor=${SCALE}`, "--hide-scrollbars"],
  });
  const ctx = await browser.newContext({
    viewport: VIEWPORT,
    deviceScaleFactor: SCALE,
    colorScheme: cfg.colorScheme ?? "light",
    locale: cfg.locale ?? "pt-BR",
    timezoneId: cfg.timezoneId ?? "America/Sao_Paulo",
  });
  if (cfg.init) await ctx.addInitScript(cfg.init);
  if (cursor) await ctx.addInitScript(CURSOR);
  const page = await ctx.newPage();
  const url = /^https?:/.test(def.url) ? def.url : `${ORIGIN}${def.url}`;
  await page.goto(url, { waitUntil: "networkidle", timeout: 180_000 });
  await page.evaluate(() => document.fonts.ready);
  await sleep(1200);
  if (def.prepare) await def.prepare(page);
  return { browser, ctx, page };
}

async function still(name) {
  const def = cfg.stills[name];
  const { browser, page } = await open(def, false);
  await sleep(800);
  const png = path.join(os.tmpdir(), `still-${name}.png`);
  await page.screenshot({ path: png });
  await browser.close();
  ff(["-i", png, "-vf", `scale=${OUT_W}:${OUT_H}`, "-quality", "86", path.join(OUT, `${name}.webp`)]);
  console.log(`still ${name}`);
}

async function record(name) {
  const def = cfg.scenes[name];
  const { browser, ctx, page } = await open(def, true);
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), `rec-${name}-`));
  const frames = [];
  let pending = Promise.resolve();
  const cdp = await ctx.newCDPSession(page);
  cdp.on("Page.screencastFrame", (f) => {
    const file = path.join(tmp, `${String(frames.length).padStart(6, "0")}.jpg`);
    frames.push({ file, t: f.metadata.timestamp });
    pending = pending.then(() => fs.promises.writeFile(file, Buffer.from(f.data, "base64")));
    cdp.send("Page.screencastFrameAck", { sessionId: f.sessionId }).catch(() => {});
  });
  let pointer = { x: def.start?.[0] ?? VIEWPORT.width * 0.7, y: def.start?.[1] ?? VIEWPORT.height * 0.7 };
  await page.mouse.move(pointer.x, pointer.y);
  const box = async (target) => {
    const loc = typeof target === "string" ? page.locator(target).first() : target;
    await loc.waitFor({ state: "visible", timeout: 6000 });
    const b = await loc.boundingBox();
    if (!b) throw new Error("sem caixa");
    return b;
  };
  const api = {
    page,
    sleep,
    async move(target, { dur = 650 } = {}) {
      const b = await box(target);
      const x = b.x + Math.min(b.width * 0.5, 90);
      const y = b.y + b.height * 0.5;
      const from = { ...pointer };
      const t0 = Date.now();
      for (;;) {
        const k = Math.min(1, (Date.now() - t0) / dur);
        const e = ease(k);
        await page.mouse.move(from.x + (x - from.x) * e, from.y + (y - from.y) * e);
        if (k >= 1) break;
        await sleep(12);
      }
      pointer = { x, y };
    },
    async click(target, opts = {}) {
      await api.move(target, opts);
      await sleep(140);
      await page.mouse.down();
      await sleep(90);
      await page.mouse.up();
      await sleep(260);
    },
    type: (text) => page.keyboard.type(text, { delay: 42 }),
    press: (key) => page.keyboard.press(key),
    scrollTo: (selector, y) =>
      page.evaluate(([s, top]) => document.querySelector(s)?.scrollTo({ top, behavior: "smooth" }), [selector, y]),
  };
  const safe = Object.fromEntries(
    Object.entries(api).map(([k, fn]) => [
      k,
      typeof fn === "function"
        ? async (...a) => {
            try {
              return await fn(...a);
            } catch (err) {
              console.log(`  ${name}: pulei ${k} (${String(err.message).split("\n")[0]})`);
            }
          }
        : fn,
    ]),
  );
  await cdp.send("Page.startScreencast", { format: "jpeg", quality: 92, maxWidth: OUT_W, maxHeight: OUT_H });
  await page.mouse.move(pointer.x + 1, pointer.y);
  await sleep(250);
  await def.run(safe);
  await sleep(500);
  const endedAt = Date.now() / 1000;
  await cdp.send("Page.stopScreencast");
  await pending;
  await browser.close();

  const list = frames
    .map((f, i) => `file '${f.file.replace(/\\/g, "/")}'\nduration ${Math.max(1 / 120, (frames[i + 1]?.t ?? endedAt) - f.t).toFixed(5)}`)
    .join("\n");
  const listFile = path.join(tmp, "list.txt");
  fs.writeFileSync(listFile, `${list}\nfile '${frames.at(-1).file.replace(/\\/g, "/")}'\n`);
  const crop = def.crop ? `crop=${def.crop},` : "";
  const mp4 = path.join(OUT, `${name}.mp4`);
  ff(["-f", "concat", "-safe", "0", "-i", listFile, "-vf", `fps=30,scale=${OUT_W}:${OUT_H}:flags=lanczos,${crop}format=yuv420p`, "-c:v", "libx264", "-preset", "slow", "-crf", "23", "-movflags", "+faststart", "-an", mp4]);
  const poster = frames[Math.min(frames.length - 1, Math.floor(frames.length * (def.posterAt ?? 0.15)))];
  ff(["-i", poster.file, "-vf", `scale=${OUT_W}:${OUT_H}${def.crop ? `,crop=${def.crop}` : ""}`, "-quality", "86", path.join(OUT, `${name}.webp`)]);
  fs.rmSync(tmp, { recursive: true, force: true });
  console.log(`${name}: ${frames.length} quadros, ${(fs.statSync(mp4).size / 1e6).toFixed(2)} MB`);
}

const names = rest.filter((a) => !a.startsWith("--"));
if (rest.includes("--stills")) {
  for (const n of Object.keys(cfg.stills ?? {})) if (!names.length || names.includes(n)) await still(n);
} else {
  for (const n of Object.keys(cfg.scenes ?? {})) if (!names.length || names.includes(n)) await record(n);
}
