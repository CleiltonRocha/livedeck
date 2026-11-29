#!/usr/bin/env node
// record-deck-video.mjs — renderiza a apresentação rodando como vídeo liso,
// quadro a quadro, para redes sociais (horizontal 1920×1080 por padrão), no
// modo filme: sem barra, com os slides data-film="only" incluídos.
//
//   node record-deck-video.mjs index.html saida.mp4                 # avança por data-dur
//   node record-deck-video.mjs index.html saida.mp4 --steps roteiro.mjs
//   opções: --size 1920x1080 (ou 1080x1350, 1080x1920) --fps 60
//
// Por que quadro a quadro: gravar a tela "ao vivo" perde quadros sempre que
// o navegador atrasa, e o vídeo sai travado. Aqui o relógio da página é
// virtual: o script avança exatamente 1/fps de segundo, desenha, fotografa e
// repete. GSAP, timers, animações CSS e os vídeos dentro da apresentação
// seguem esse relógio, então todo quadro existe e o movimento sai contínuo,
// não importa quanto cada quadro leve para ser feito.
//
// roteiro.mjs exporta uma função assíncrona que conduz o filme:
//   export default async ({ go, wait, move, click, press, page }) => {
//     await go(1); await wait(4000);
//     await click('[data-tabs="uses"] button:nth-child(3)'); await wait(3000);
//   };
// go(n) vai para o slide n (1 = primeiro do filme); wait/move/click contam em
// tempo do vídeo. O cursor é desenhado na página. Precisa de Playwright e ffmpeg.
import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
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

const args = process.argv.slice(2);
const opt = (name, def) => {
  const i = args.indexOf(name);
  return i >= 0 ? args.splice(i, 2)[1] : def;
};
const [W, H] = opt("--size", "1920x1080").split("x").map(Number);
const FPS = Number(opt("--fps", 60));
const stepsPath = opt("--steps");
const [deckPath, outPath = "apresentacao.mp4"] = args;
if (!deckPath) {
  console.error("uso: node record-deck-video.mjs index.html saida.mp4 [--steps roteiro.mjs] [--size 1920x1080] [--fps 60]");
  process.exit(1);
}
const FRAME = 1000 / FPS;
const deckFile = path.resolve(deckPath);
const root = path.dirname(path.dirname(deckFile)); // um nível acima, para ../ funcionar
const urlPath = `/${path.basename(path.dirname(deckFile))}/${path.basename(deckFile)}`;

/* ── Servidor local: vídeos com keyframe a cada 4 quadros, para o seek de
 * cada quadro ser imediato (o arquivo original fica intacto). ───────────── */
const cache = fs.mkdtempSync(path.join(os.tmpdir(), "deck-gop-"));
const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".webp": "image/webp", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".gif": "image/gif", ".woff2": "font/woff2", ".woff": "font/woff", ".mp4": "video/mp4", ".webm": "video/webm" };
function seekable(file) {
  const out = path.join(cache, `${Buffer.from(file).toString("base64url")}.mp4`);
  if (!fs.existsSync(out)) {
    const r = spawnSync("ffmpeg", ["-y", "-loglevel", "error", "-i", file, "-c:v", "libx264", "-preset", "veryfast", "-crf", "16", "-g", "4", "-keyint_min", "4", "-bf", "0", "-pix_fmt", "yuv420p", "-movflags", "+faststart", "-an", out]);
    if (r.status !== 0) return file;
  }
  return out;
}
const server = http.createServer((req, res) => {
  let file = path.join(root, decodeURIComponent(new URL(req.url, "http://x").pathname));
  if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
    res.writeHead(404).end();
    return;
  }
  const ext = path.extname(file).toLowerCase();
  if (ext === ".mp4") file = seekable(file);
  const size = fs.statSync(file).size;
  const range = /bytes=(\d*)-(\d*)/.exec(req.headers.range || "");
  if (range) {
    const start = range[1] ? Number(range[1]) : 0;
    const end = range[2] ? Math.min(Number(range[2]), size - 1) : size - 1;
    res.writeHead(206, { "content-type": MIME[ext] || "application/octet-stream", "accept-ranges": "bytes", "content-range": `bytes ${start}-${end}/${size}`, "content-length": end - start + 1 });
    fs.createReadStream(file, { start, end }).pipe(res);
  } else {
    res.writeHead(200, { "content-type": MIME[ext] || "application/octet-stream", "accept-ranges": "bytes", "content-length": size });
    fs.createReadStream(file).pipe(res);
  }
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const ORIGIN = `http://127.0.0.1:${server.address().port}`;

/* ── Relógio virtual, injetado antes de qualquer script da página ──────── */
const VIRTUAL_TIME = `(() => {
  let now = 0;
  const epoch = Date.now();
  const realTimeout = window.setTimeout.bind(window);
  const raf = new Map(); let rafId = 0;
  const timers = new Map(); let timerId = 0;
  window.requestAnimationFrame = (cb) => { raf.set(++rafId, cb); return rafId; };
  window.cancelAnimationFrame = (id) => raf.delete(id);
  window.setTimeout = (fn, ms = 0, ...a) => { timers.set(++timerId, { fn, at: now + Math.max(0, +ms || 0), a }); return timerId; };
  window.setInterval = (fn, ms = 0, ...a) => { const every = Math.max(1, +ms || 0); timers.set(++timerId, { fn, at: now + every, every, a }); return timerId; };
  window.clearTimeout = window.clearInterval = (id) => timers.delete(id);
  performance.now = () => now;
  Date.now = () => epoch + now;

  // Vídeos: "tocar" só marca o início; cada quadro posiciona o vídeo no tempo certo.
  const P = HTMLMediaElement.prototype, pause = P.pause;
  P.play = function () { this.__on = true; this.__t0 = now - (this.currentTime || 0) * 1000; this.__mine = this.currentTime; pause.call(this); return Promise.resolve(); };
  P.pause = function () { this.__on = false; pause.call(this); };

  window.__vt = {
    get now() { return now; },
    async tick(ms) {
      now += ms;
      for (let guard = 0; guard < 1000; guard++) {
        let next = null;
        for (const [id, t] of timers) if (t.at <= now && (!next || t.at < next[1].at)) next = [id, t];
        if (!next) break;
        const [id, t] = next;
        if (t.every) t.at += t.every; else timers.delete(id);
        try { typeof t.fn === "function" ? t.fn(...t.a) : (0, eval)(t.fn); } catch (e) { console.error(e); }
      }
      const cbs = [...raf.values()]; raf.clear();
      for (const cb of cbs) { try { cb(now); } catch (e) { console.error(e); } }
      for (const an of document.getAnimations()) {
        if (an.__v0 == null) { an.__v0 = now - (an.currentTime || 0); an.pause(); }
        an.currentTime = now - an.__v0;
      }
      const seeks = [];
      for (const v of document.querySelectorAll("video")) {
        if (!v.__on || !(v.duration > 0) || !v.isConnected) continue;
        if (v.__mine != null && Math.abs(v.currentTime - v.__mine) > 0.08) v.__t0 = now - v.currentTime * 1000;
        const t = (((now - v.__t0) / 1000) % v.duration + v.duration) % v.duration;
        v.__mine = t;
        if (Math.abs(v.currentTime - t) < 0.0005) continue;
        if (!v.offsetParent && !v.closest(".deck-zoom")) { v.currentTime = t; continue; }
        seeks.push(new Promise((r) => { const done = () => { v.removeEventListener("seeked", done); r(); }; v.addEventListener("seeked", done); realTimeout(done, 400); v.currentTime = t; }));
      }
      await Promise.all(seeks);
    },
  };
})();`;

const CURSOR = `
  const c = document.createElement("div");
  c.style.cssText = "position:fixed;left:0;top:0;z-index:2147483647;pointer-events:none;width:26px;height:26px;transform:translate(-100px,-100px);transition:scale .09s ease-out;transform-origin:3px 2px;filter:drop-shadow(0 3px 5px rgba(0,0,0,.3))";
  c.innerHTML = '<svg viewBox="0 0 24 24" width="26" height="26"><path d="M4 2.5v17.2l4.7-4.4 3 6.9 2.8-1.2-3-6.8h6.4L4 2.5z" fill="#111" stroke="#fff" stroke-width="1.4" stroke-linejoin="round"/></svg>';
  addEventListener("DOMContentLoaded", () => document.body.appendChild(c));
  addEventListener("mousemove", (e) => { c.style.transform = "translate(" + (e.clientX - 3) + "px," + (e.clientY - 2) + "px)"; }, true);
  addEventListener("mousedown", () => { c.style.scale = "0.86"; }, true);
  addEventListener("mouseup", () => { c.style.scale = "1"; }, true);
`;
const ease = (k) => (k < 0.5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2);

const browser = await chromium.launch({ channel: process.env.PW_CHANNEL ?? "chrome", args: ["--hide-scrollbars", "--autoplay-policy=no-user-gesture-required", "--force-color-profile=srgb"] });
const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
await ctx.addInitScript(VIRTUAL_TIME);
if (stepsPath) await ctx.addInitScript(CURSOR);
const page = await ctx.newPage();
page.on("pageerror", (e) => console.log("erro na página:", e.message));
await page.goto(`${ORIGIN}${urlPath}?filme&hold${stepsPath ? "&manual" : ""}#1`);
await page.waitForFunction(() => window.Deck && typeof window.Deck.start === "function", null, { timeout: 30000 });
await page.evaluate(() => document.fonts.ready);
// Carrega todos os vídeos antes de começar, para nenhum quadro sair vazio.
await page.evaluate(async () => {
  const vids = [...document.querySelectorAll("video")];
  vids.forEach((v) => { if (!v.getAttribute("src") && v.dataset.src) { v.preload = "auto"; v.src = v.dataset.src; } });
  await Promise.all(vids.map((v) => (v.readyState >= 2 ? 0 : new Promise((r) => { v.addEventListener("loadeddata", r, { once: true }); v.addEventListener("error", r, { once: true }); }))));
});
console.log(`vídeos prontos; renderizando a ${FPS} quadros por segundo…`);

/* ── Saída: cada quadro vai direto para o ffmpeg, em ritmo constante ───── */
const ff = spawn("ffmpeg", ["-y", "-loglevel", "error", "-f", "image2pipe", "-framerate", String(FPS), "-c:v", "mjpeg", "-i", "-", "-vf", "scale=in_range=pc:out_range=tv,format=yuv420p", "-pix_fmt", "yuv420p", "-color_range", "tv", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-c:v", "libx264", "-preset", "slow", "-crf", "17", "-profile:v", "high", "-movflags", "+faststart", "-an", outPath], { stdio: ["pipe", "inherit", "inherit"] });
const cdp = await ctx.newCDPSession(page);
let frames = 0;
const t0 = Date.now();
async function frame() {
  await page.evaluate((ms) => window.__vt.tick(ms), FRAME);
  const { data } = await cdp.send("Page.captureScreenshot", { format: "jpeg", quality: 94 });
  if (!ff.stdin.write(Buffer.from(data, "base64"))) await new Promise((r) => ff.stdin.once("drain", r));
  if (++frames % FPS === 0) process.stdout.write(`\r  ${Math.round(frames / FPS)} s de vídeo`);
}
const render = async (ms) => {
  for (let n = Math.max(1, Math.round(ms / FRAME)); n > 0; n--) await frame();
};

let pointer = { x: W * 0.62, y: H * 0.72 };
await page.mouse.move(pointer.x, pointer.y);
const api = {
  page,
  wait: render,
  go: (n) => page.evaluate((i) => window.Deck.go(i - 1), n),
  async press(k) {
    await page.keyboard.press(k);
    await frame();
  },
  async move(sel, { dur = 700 } = {}) {
    const loc = page.locator(sel).first();
    await loc.waitFor({ state: "attached", timeout: 6000 });
    const b = await loc.boundingBox();
    if (!b) return render(dur);
    const to = { x: b.x + Math.min(b.width / 2, 120), y: b.y + b.height / 2 };
    const from = { ...pointer };
    const n = Math.max(1, Math.round(dur / FRAME));
    for (let i = 1; i <= n; i++) {
      const k = ease(i / n);
      await page.mouse.move(from.x + (to.x - from.x) * k, from.y + (to.y - from.y) * k);
      await frame();
    }
    pointer = to;
  },
  async click(sel, o) {
    await api.move(sel, o);
    await render(120);
    await page.mouse.down();
    await render(90);
    await page.mouse.up();
    await render(160);
  },
};

await page.evaluate(() => window.Deck.start());
if (stepsPath) {
  const steps = (await import(pathToFileURL(path.resolve(stepsPath)).href)).default;
  await steps(api);
} else {
  const total = await page.evaluate(() => window.Deck.slides.reduce((s, el) => s + (+el.dataset.dur || 6) * 1000 + 600, 0));
  await render(total);
}
await render(300);
ff.stdin.end();
await new Promise((r) => ff.on("close", r));
await browser.close();
server.close();
fs.rmSync(cache, { recursive: true, force: true });
console.log(`\n${outPath}: ${(frames / FPS).toFixed(1)} s, ${frames} quadros, ${(fs.statSync(outPath).size / 1e6).toFixed(1)} MB (renderizado em ${Math.round((Date.now() - t0) / 1000)} s)`);
