#!/usr/bin/env node
// build-portable.mjs — junta a apresentação inteira num arquivo HTML só:
// CSS, scripts (GSAP incluso), fontes, imagens e vídeos viram conteúdo
// embutido. O arquivo abre de um anexo de e-mail, de um pen drive ou do
// WhatsApp, sem pasta ao lado.
//
//   node build-portable.mjs caminho/index.html [saida.html] [--cdn]
//
// Embute o que o HTML e o CSS referenciam por caminho relativo: <link
// rel="stylesheet" href>, <script src>, src/poster/data-src e url(...).
// Com --cdn, também baixa e embute o que vem de http(s) (o GSAP do jsDelivr,
// a fonte do Google Fonts), e o arquivo abre sem internet. Avisa o que não
// conseguiu achar.
import fs from "node:fs";
import path from "node:path";

const argv = process.argv.slice(2);
const CDN = argv.includes("--cdn");
const [entry, outArg] = argv.filter((a) => !a.startsWith("--"));
if (!entry) {
  console.error("uso: node build-portable.mjs index.html [saida.html] [--cdn]");
  process.exit(1);
}
const DIR = path.dirname(path.resolve(entry));
const MIME = { mp4: "video/mp4", webm: "video/webm", webp: "image/webp", png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif", svg: "image/svg+xml", woff2: "font/woff2", woff: "font/woff", ttf: "font/ttf", mp3: "audio/mpeg" };
const missing = new Set();
// "%23" é "#" escapado: aparece dentro de SVG embutido (url(%23n)), não é arquivo.
const isRel = (p) => p && !/^(?:[a-z]+:|\/\/|#|%23|data:)/i.test(p);
const file = (base, p) => path.resolve(base, decodeURI(p.split(/[?#]/)[0]));
const dataUri = (base, p) => {
  const f = file(base, p);
  if (!fs.existsSync(f)) {
    missing.add(path.relative(DIR, f));
    return p;
  }
  const ext = path.extname(f).slice(1).toLowerCase();
  return `data:${MIME[ext] ?? "application/octet-stream"};base64,${fs.readFileSync(f).toString("base64")}`;
};
const inlineCssUrls = (css, base) => css.replace(/url\(\s*(['"]?)([^'")]+)\1\s*\)/g, (m, q, p) => (isRel(p) ? `url(${dataUri(base, p)})` : m));

// Remoto (só com --cdn). O user-agent de navegador faz o Google Fonts mandar woff2.
const UA = { "user-agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36" };
const fetchText = async (u) => {
  const r = await fetch(u, { headers: UA });
  if (!r.ok) throw new Error(`${r.status} ${u}`);
  return r.text();
};
const fetchData = async (u) => {
  const r = await fetch(u, { headers: UA });
  if (!r.ok) throw new Error(`${r.status} ${u}`);
  const type = (r.headers.get("content-type") || "application/octet-stream").split(";")[0];
  return `data:${type};base64,${Buffer.from(await r.arrayBuffer()).toString("base64")}`;
};
async function replaceAsync(str, re, fn) {
  let out = "";
  let last = 0;
  for (const m of str.matchAll(re)) {
    out += str.slice(last, m.index) + (await fn(...m));
    last = m.index + m[0].length;
  }
  return out + str.slice(last);
}

let html = fs.readFileSync(path.resolve(entry), "utf8");
if (CDN) {
  html = await replaceAsync(html, /<link\b[^>]*rel=["']stylesheet["'][^>]*>/gi, async (tag) => {
    const href = tag.match(/href=["'](https?:[^"']+)["']/i)?.[1];
    if (!href) return tag;
    try {
      const css = await replaceAsync(await fetchText(href), /url\(\s*(['"]?)(https?:[^'")]+)\1\s*\)/g, async (m, q, u) => `url(${await fetchData(u)})`);
      return `<style>\n${css}\n</style>`;
    } catch (e) {
      missing.add(href);
      return tag;
    }
  });
  html = await replaceAsync(html, /<script\b([^>]*)\bsrc=["'](https?:[^"']+)["']([^>]*)><\/script>/gi, async (tag, a, src, b) => {
    try {
      return `<script${a}${b}>\n${(await fetchText(src)).replace(/<\/script/gi, "<\\/script")}\n</script>`;
    } catch (e) {
      missing.add(src);
      return tag;
    }
  });
  html = html.replace(/<link\b[^>]*rel=["']preconnect["'][^>]*>\n?/gi, "");
}
html = html.replace(/<link\b[^>]*rel=["']stylesheet["'][^>]*>/gi, (tag) => {
  const href = tag.match(/href=["']([^"']+)["']/i)?.[1];
  if (!isRel(href)) return tag;
  const f = file(DIR, href);
  if (!fs.existsSync(f)) return missing.add(href), tag;
  return `<style>\n${inlineCssUrls(fs.readFileSync(f, "utf8"), path.dirname(f))}\n</style>`;
});
html = html.replace(/<style\b([^>]*)>([\s\S]*?)<\/style>/gi, (m, attrs, css) => `<style${attrs}>${inlineCssUrls(css, DIR)}</style>`);
html = html.replace(/<script\b([^>]*)\bsrc=["']([^"']+)["']([^>]*)><\/script>/gi, (tag, a, src, b) => {
  if (!isRel(src)) return tag;
  const f = file(DIR, src);
  if (!fs.existsSync(f)) return missing.add(src), tag;
  return `<script${a}${b}>\n${fs.readFileSync(f, "utf8").replace(/<\/script/gi, "<\\/script")}\n</script>`;
});
html = html.replace(/\b(src|poster|data-src|href)=(["'])([^"']+)\2/g, (m, attr, q, p) => {
  if (!isRel(p)) return m;
  if (attr === "href" && !/\.(png|jpe?g|webp|svg|gif)$/i.test(p)) return m;
  return `${attr}=${q}${dataUri(DIR, p)}${q}`;
});
html = html.replace(/style=(["'])([^"']*url\([^"']*)\1/g, (m, q, css) => `style=${q}${inlineCssUrls(css, DIR)}${q}`);

const out = path.resolve(outArg ?? path.join(DIR, `${path.basename(DIR)}.html`));
fs.writeFileSync(out, html);
console.log(`${path.relative(process.cwd(), out)}: ${(fs.statSync(out).size / 1e6).toFixed(1)} MB`);
if (missing.size) console.log(`não encontrados (ficaram como caminho):\n  ${[...missing].join("\n  ")}`);
