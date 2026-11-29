/* deck.js — o motor de uma apresentação em HTML com GSAP.
 *
 * O HTML só descreve os slides; o motor cuida do resto:
 *   palco 1600×900 que escala para qualquer tela · navegação por teclado,
 *   toque, barra e índice · tela cheia sem controles (aparecem só quando o
 *   mouse se mexe) · modo filme para gravar vídeo (?filme) · revelações com
 *   SplitText · vídeos que tocam só no slide ativo · zoom de vídeo · vitrine
 *   com a janela do app entrando em perspectiva · paralaxe no mouse ·
 *   contadores · barras · abas · máquina de escrever · conversa de WhatsApp.
 *
 * Atributos que o motor entende:
 *   section.slide  data-title="…" data-section="…" data-dur="6" (segundos no filme)
 *                  data-film="only|skip"
 *   .split         título revelado linha a linha atrás de uma máscara
 *   [data-r]       entra subindo ("" | left | right | scale | fade), data-delay
 *   [data-count]   número que conta (data-dec, data-prefix, data-suffix)
 *   [data-w]       largura em % que cresce
 *   [data-depth]   paralaxe no mouse (1 a 4)
 *   [data-float]   flutua devagar
 *   .show          vitrine: .show-bg + .win (a janela entra em perspectiva)
 *   [data-zoom]    clique amplia o vídeo ou a imagem
 *   [data-tabs]    abas; [data-panels] com o mesmo nome; data-auto="5"
 *   [data-type]    texto digitado ao entrar
 *   [data-chat]    conversa tocada a partir de <script type="application/json" id="…">
 *   [data-trail]   lista que acende com os passos (step) da conversa
 *
 * Cenas próprias: Deck.scene("id-do-slide", { enter(slide) {}, leave(slide) {} }).
 * Eventos: Deck.on("slide" | "tab" | "chat:step", fn).
 */
(() => {
  const RM = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const qs = new URLSearchParams(location.search);
  const FILM = qs.has("filme") || qs.has("film");
  const NO_UI = FILM || qs.get("ui") === "0";
  const W = 1600;
  const H = 900;
  const BAR = 80;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const INT = new Intl.NumberFormat("pt-BR");

  const root = document.documentElement;
  const device = $(".deck-device");
  const sheet = $(".deck-sheet");
  if (FILM) root.classList.add("is-film");
  if (NO_UI) root.classList.add("no-ui");
  const slides = $$(".slide", sheet).filter((s) => (FILM ? s.dataset.film !== "skip" : s.dataset.film !== "only"));
  const N = slides.length;
  let cur = -1;
  let scale = 1;
  const listeners = {};
  const scenes = {};
  const emit = (ev, data) => (listeners[ev] || []).forEach((fn) => fn(data));

  gsap.registerPlugin(SplitText);
  gsap.defaults({ ease: "power3.out" });

  /* ── Palco: escala, tela cheia e controles que se escondem ─── */
  const logo = $("#logo") ? '<svg><use href="#logo"/></svg>' : "";
  const brandName = document.body.dataset.brand || "";
  const bar = document.createElement("nav");
  bar.className = "deck-bar";
  bar.setAttribute("aria-label", "Navegação da apresentação");
  bar.innerHTML = `<div class="brand">${logo}${esc(brandName)}<span class="sep"></span><span class="sec"></span></div><div class="prog"></div><div class="ctrl"><span class="count"></span><button class="ibtn" data-act="prev" aria-label="Anterior"><svg class="ic" viewBox="0 0 24 24"><path d="M19 12H5M11 6l-6 6 6 6"/></svg></button><button class="ibtn" data-act="next" aria-label="Próximo"><svg class="ic" viewBox="0 0 24 24"><path d="M5 12h14M13 6l6 6-6 6"/></svg></button><button class="ibtn" data-act="index" aria-label="Índice (G)"><svg class="ic" viewBox="0 0 24 24"><rect x="4" y="4" width="6.5" height="6.5" rx="1.6"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.6"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.6"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.6"/></svg></button><button class="ibtn" data-act="full" aria-label="Tela cheia (F)"><svg class="ic" viewBox="0 0 24 24"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg></button></div>`;
  device.appendChild(bar);

  function fit() {
    const full = !!document.fullscreenElement || NO_UI;
    root.classList.toggle("no-bar", full);
    const h = full ? H : H + BAR;
    device.style.height = `${h}px`;
    scale = Math.min(innerWidth / W, innerHeight / h) * (full ? 1 : 0.985);
    device.style.transform = `translate(-50%,-50%) scale(${scale})`;
  }
  addEventListener("resize", fit);
  document.addEventListener("fullscreenchange", () => {
    fit();
    root.classList.remove("ui-on");
  });
  fit();
  let idle = 0;
  addEventListener("pointermove", () => {
    if (!root.classList.contains("no-bar") || NO_UI) return;
    root.classList.add("ui-on");
    clearTimeout(idle);
    idle = setTimeout(() => {
      if (!bar.matches(":hover")) root.classList.remove("ui-on");
    }, 2200);
  });

  /* ── Barra de progresso e índice, agrupados por seção ─────── */
  const sections = [];
  slides.forEach((s, i) => {
    const name = s.dataset.section || "";
    let g = sections[sections.length - 1];
    if (!g || g.name !== name) sections.push((g = { name, items: [] }));
    g.items.push(i);
  });
  const prog = $(".prog", bar);
  sections.forEach((g) => {
    const grp = document.createElement("div");
    grp.className = "grp";
    grp.style.setProperty("--n", g.items.length);
    g.items.forEach((i) => {
      const b = document.createElement("button");
      b.setAttribute("aria-label", `${i + 1}. ${slides[i].dataset.title || ""}`);
      b.innerHTML = `<span>${i + 1} · ${esc(slides[i].dataset.title || "")}</span>`;
      b.addEventListener("click", () => go(i));
      grp.appendChild(b);
    });
    prog.appendChild(grp);
  });
  const progBtns = $$("button", prog);
  const idx = document.createElement("div");
  idx.className = "deck-index";
  idx.innerHTML = `<div class="row" style="justify-content:space-between;align-items:center"><h2>Índice</h2><button class="ibtn" data-act="index" aria-label="Fechar índice"><svg class="ic" viewBox="0 0 24 24"><path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/></svg></button></div><div class="cols"></div>`;
  sections.forEach((g) => {
    const d = document.createElement("div");
    d.className = "sec";
    d.innerHTML = `<h5>${esc(g.name)}</h5>`;
    g.items.forEach((i) => {
      const b = document.createElement("button");
      b.className = "it";
      b.dataset.i = i;
      b.innerHTML = `<em>${String(i + 1).padStart(2, "0")}</em><span>${esc(slides[i].dataset.title || "")}</span>`;
      b.addEventListener("click", () => {
        toggleIndex(false);
        go(i);
      });
      d.appendChild(b);
    });
    $(".cols", idx).appendChild(d);
  });
  device.appendChild(idx);
  let idxOpen = false;
  function toggleIndex(open = !idxOpen) {
    idxOpen = open;
    $$(".it", idx).forEach((b) => b.classList.toggle("cur", +b.dataset.i === cur));
    gsap.to(idx, { autoAlpha: open ? 1 : 0, duration: 0.25 });
    if (open && !RM) gsap.fromTo($$(".sec", idx), { y: 12, opacity: 0 }, { y: 0, opacity: 1, duration: 0.5, stagger: 0.03 });
  }
  gsap.set(idx, { autoAlpha: 0 });

  /* Cortina de capítulo: ao entrar numa seção nova (para a frente). */
  const wipe = document.createElement("div");
  wipe.className = "deck-wipe";
  wipe.innerHTML = "<div><span></span><b></b></div>";
  device.appendChild(wipe);
  const WIPE = document.body.hasAttribute("data-wipe");

  /* ── Revelação ────────────────────────────────────────────── */
  const FROM = { "": { y: 16 }, left: { x: -28 }, right: { x: 28 }, scale: { scale: 0.94 }, fade: {} };
  function reveal(slide, delay) {
    const lines = $$(".ln", slide);
    const rs = $$("[data-r]", slide);
    if (RM) {
      gsap.set(lines, { yPercent: 0 });
      gsap.set(rs, { autoAlpha: 1, x: 0, y: 0, scale: 1 });
      return null;
    }
    const tl = gsap.timeline({ delay });
    if (lines.length) tl.fromTo(lines, { yPercent: 108 }, { yPercent: 0, duration: 1, ease: "expo.out", stagger: 0.075 }, 0);
    rs.forEach((el, k) => {
      const from = { ...(FROM[el.dataset.r] || FROM[""]), autoAlpha: 0 };
      tl.fromTo(el, from, { x: 0, y: 0, scale: 1, autoAlpha: 1, duration: 0.8, clearProps: "transform" }, 0.12 + k * 0.05 + (+el.dataset.delay || 0));
    });
    return tl;
  }

  /* ── Navegação ────────────────────────────────────────────── */
  let tlIn = null;
  let filmTimer = null;
  function go(i) {
    i = Math.max(0, Math.min(N - 1, i));
    if (i === cur) return;
    const prev = cur >= 0 ? slides[cur] : null;
    const next = slides[i];
    const dir = i > cur ? 1 : -1;
    const newSection = prev && dir > 0 && next.dataset.section !== prev.dataset.section;
    if (zoomFrom) closeZoom(true);
    if (prev) {
      leave(prev);
      gsap.killTweensOf(prev);
      gsap.to(prev, {
        autoAlpha: 0,
        y: -12 * dir,
        duration: RM ? 0 : 0.3,
        ease: "power2.in",
        onComplete: () => {
          prev.classList.remove("is-active");
          gsap.set(prev, { y: 0 });
        },
      });
    }
    cur = i;
    let delay = prev ? 0.18 : 0.05;
    if (WIPE && newSection && !RM) {
      $("span", wipe).textContent = `Capítulo ${sections.findIndex((g) => g.items.includes(i)) + 1}`;
      $("b", wipe).textContent = next.dataset.section;
      gsap.timeline()
        .set(wipe, { autoAlpha: 1, clipPath: "inset(100% 0 0 0)" })
        .to(wipe, { clipPath: "inset(0% 0 0 0)", duration: 0.45, ease: "power3.inOut" })
        .fromTo($("div", wipe), { y: 30, opacity: 0 }, { y: 0, opacity: 1, duration: 0.4 }, "-=0.15")
        .to(wipe, { clipPath: "inset(0 0 100% 0)", duration: 0.5, ease: "power3.inOut" }, "+=0.35")
        .set(wipe, { autoAlpha: 0 });
      delay = 1.05;
    }
    const start = () => {
      if (slides[cur] !== next) return;
      next.classList.add("is-active");
      gsap.killTweensOf(next);
      gsap.set(next, { autoAlpha: 1, y: 0 });
      if (tlIn) tlIn.kill();
      tlIn = reveal(next, Math.min(delay, 0.18));
      enter(next);
    };
    if (delay > 0.5) gsap.delayedCall(delay - 0.15, start);
    else start();
    updateUI();
    history.replaceState(null, "", `${location.search}#${i + 1}`);
    preload(i + 1);
    emit("slide", { i, slide: next });
    if (FILM && !qs.has("manual")) {
      clearTimeout(filmTimer);
      filmTimer = setTimeout(() => go(cur + 1), (+next.dataset.dur || 6) * 1000 + (delay > 0.5 ? 900 : 0));
    }
  }
  function enter(s) {
    playVideos(s);
    counters(s);
    bars(s);
    showcases(s);
    floats(s, true);
    typers(s);
    autoTabs(s, true);
    chats(s);
    scenes[s.id]?.enter?.(s);
  }
  function leave(s) {
    pauseVideos(s);
    floats(s, false);
    autoTabs(s, false);
    $$("[data-chat]", s).forEach((c) => c._tl?.kill());
    scenes[s.id]?.leave?.(s);
  }
  function updateUI() {
    $(".count", bar).textContent = `${String(cur + 1).padStart(2, "0")} / ${N}`;
    progBtns.forEach((b, k) => {
      b.classList.toggle("cur", k === cur);
      b.classList.toggle("done", k < cur);
    });
    const sec = slides[cur].dataset.section || "";
    const el = $(".sec", bar);
    if (el.textContent !== sec) el.textContent = sec;
  }

  /* ── Números, barras, flutuação, máquina de escrever ─────── */
  function counters(s) {
    $$("[data-count]", s).forEach((el) => {
      const to = parseFloat(el.dataset.count);
      const dec = +(el.dataset.dec || 0);
      const fmt = (v) => (el.dataset.prefix || "") + (dec ? v.toLocaleString("pt-BR", { minimumFractionDigits: dec, maximumFractionDigits: dec }) : INT.format(Math.round(v))) + (el.dataset.suffix || "");
      if (RM) return void (el.textContent = fmt(to));
      const o = { v: 0 };
      el.textContent = fmt(0);
      gsap.to(o, { v: to, duration: 1.6, delay: 0.45 + (+el.dataset.delay || 0), ease: "power2.out", onUpdate: () => (el.textContent = fmt(o.v)) });
    });
  }
  function bars(s) {
    $$("[data-w]", s).forEach((el, k) => {
      gsap.fromTo(el, { width: "0%" }, { width: `${el.dataset.w}%`, duration: RM ? 0 : 1.3, delay: RM ? 0 : 0.5 + k * 0.06 });
    });
  }
  function floats(s, on) {
    $$("[data-float]", s).forEach((el, k) => {
      el._float?.revert();
      el._float = null;
      if (on && !RM) el._float = gsap.to(el, { y: `+=${+el.dataset.float || 8}`, duration: 2.6 + k * 0.4, yoyo: true, repeat: -1, ease: "sine.inOut", delay: 1 + k * 0.2 });
    });
  }
  function typers(s) {
    $$("[data-type]", s).forEach((el) => {
      const text = el.dataset.type || (el.dataset.type = el.textContent.trim());
      if (RM) return void (el.textContent = text);
      const o = { n: 0 };
      el.textContent = " ";
      gsap.to(o, { n: text.length, duration: Math.min(3, text.length * 0.035), delay: 0.6 + (+el.dataset.delay || 0), ease: "none", onUpdate: () => (el.textContent = text.slice(0, Math.round(o.n)) || " ") });
    });
  }

  /* ── Vitrine: o fundo assenta, a janela se levanta ────────── */
  function showcases(s) {
    $$(".show", s).forEach((el, k) => {
      const bg = $(".show-bg", el);
      const win = $(".win", el);
      if (RM) return;
      if (bg) gsap.fromTo(bg, { scale: 1.1 }, { scale: 1, duration: 2.8, ease: "power2.out" });
      if (win) gsap.fromTo(win, { y: 70, rotateX: 14, scale: 0.93, opacity: 0 }, { y: 0, rotateX: 0, scale: 1, opacity: 1, duration: 1.3, delay: 0.2 + k * 0.12, ease: "expo.out" });
    });
  }

  /* ── Paralaxe no mouse ────────────────────────────────────── */
  sheet.addEventListener("pointermove", (e) => {
    if (RM || cur < 0) return;
    const r = sheet.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width - 0.5;
    const py = (e.clientY - r.top) / r.height - 0.5;
    $$("[data-depth]", slides[cur]).forEach((el) => {
      const d = +el.dataset.depth || 1;
      gsap.to(el, { x: -px * d * 16, y: -py * d * 11, duration: 0.9, ease: "power3.out", overwrite: "auto" });
    });
  });

  /* ── Vídeos ───────────────────────────────────────────────── */
  function playVideos(s) {
    $$("video", s).forEach((v) => {
      if (!v.getAttribute("src") && v.dataset.src) v.src = v.dataset.src;
      if (v.closest(".panels") && !v.closest(".panels > .on")) return;
      try {
        v.currentTime = 0;
      } catch (e) {}
      v.play()?.catch(() => {});
    });
  }
  function pauseVideos(s) {
    $$("video", s).forEach((v) => v.pause());
  }
  function preload(i) {
    const s = slides[i];
    if (s)
      $$("video", s).forEach((v) => {
        if (!v.getAttribute("src") && v.dataset.src) {
          v.preload = "auto";
          v.src = v.dataset.src;
        }
      });
  }
  gsap.ticker.add(() => {
    if (cur < 0) return;
    for (const w of slides[cur].querySelectorAll(".win")) {
      const v = w.querySelector("video");
      const b = w.querySelector(".win-prog b");
      if (b) b.style.width = v?.duration ? `${(v.currentTime / v.duration) * 100}%` : "0%";
    }
  });

  /* ── Zoom ─────────────────────────────────────────────────── */
  const zoom = document.createElement("div");
  zoom.className = "deck-zoom";
  zoom.innerHTML = '<div class="veil"></div><div class="box"></div><button class="ibtn close" aria-label="Fechar"><svg class="ic" viewBox="0 0 24 24"><path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/></svg></button>';
  device.appendChild(zoom);
  gsap.set(zoom, { autoAlpha: 0 });
  const zbox = $(".box", zoom);
  let zoomFrom = null;
  const rectIn = (el) => {
    const r = el.getBoundingClientRect();
    const d = sheet.getBoundingClientRect();
    return { x: (r.left - d.left) / scale, y: (r.top - d.top) / scale, w: r.width / scale, h: r.height / scale };
  };
  sheet.addEventListener("click", (e) => {
    const f = e.target.closest("[data-zoom]");
    if (!f || e.target.closest("button,a,input")) return;
    const media = f.querySelector(".panels > .on video, .panels > .on img, video, img.shot") || f;
    zbox.innerHTML = "";
    let el;
    if (media.tagName === "VIDEO") {
      el = document.createElement("video");
      Object.assign(el, { muted: true, playsInline: true, loop: true, src: media.currentSrc || media.dataset.src });
      el.addEventListener("loadedmetadata", () => {
        try {
          el.currentTime = media.currentTime || 0;
        } catch (er) {}
      });
      el.play()?.catch(() => {});
      media.pause();
    } else {
      el = document.createElement("img");
      el.src = media.src;
    }
    zbox.appendChild(el);
    const from = rectIn(media);
    const ar = from.w / from.h || 1.6;
    let w = W - 80;
    let h = w / ar;
    if (h > H - 80) {
      h = H - 80;
      w = h * ar;
    }
    zoomFrom = { from, media };
    gsap.set(zoom, { autoAlpha: 1 });
    gsap.fromTo($(".veil", zoom), { opacity: 0 }, { opacity: 1, duration: 0.35 });
    gsap.fromTo(zbox, { left: from.x, top: from.y, width: from.w, height: from.h }, { left: (W - w) / 2, top: (H - h) / 2, width: w, height: h, duration: RM ? 0 : 0.6, ease: "expo.out" });
  });
  function closeZoom(instant) {
    if (!zoomFrom) return;
    const { from, media } = zoomFrom;
    zoomFrom = null;
    const zv = $("video", zbox);
    if (zv && media.tagName === "VIDEO" && !instant) {
      try {
        media.currentTime = zv.currentTime;
      } catch (e) {}
      media.play()?.catch(() => {});
    }
    gsap.to($(".veil", zoom), { opacity: 0, duration: instant ? 0 : 0.3 });
    gsap.to(zbox, { left: from.x, top: from.y, width: from.w, height: from.h, duration: instant || RM ? 0 : 0.45, ease: "power3.inOut", onComplete: () => (gsap.set(zoom, { autoAlpha: 0 }), (zbox.innerHTML = "")) });
  }
  $(".close", zoom).addEventListener("click", () => closeZoom());
  $(".veil", zoom).addEventListener("click", () => closeZoom());

  /* ── Abas ─────────────────────────────────────────────────── */
  function movePill(group, btn, anim) {
    const pill = $(".pill", group);
    if (pill && btn) gsap.to(pill, { x: btn.offsetLeft - 4, width: btn.offsetWidth, duration: anim && !RM ? 0.45 : 0, ease: "expo.out" });
  }
  function setTab(group, i, anim = true, play = anim) {
    const name = group.dataset.tabs;
    const btns = $$("button", group);
    btns.forEach((b, k) => b.classList.toggle("on", k === i));
    movePill(group, btns[i], anim);
    const panels = $$(`[data-panels="${name}"] > *`);
    panels.forEach((p, k) => {
      const on = k === i;
      p.classList.toggle("on", on);
      $$("video", p).forEach((v) => (on ? (v.getAttribute("src") || (v.src = v.dataset.src), v.play()?.catch(() => {})) : v.pause()));
      if (on && anim && !RM) gsap.fromTo(p, { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: 0.5 });
      if (on && play) chats(p);
    });
    group._i = i;
    emit("tab", { name, i });
  }
  $$("[data-tabs]").forEach((group) => {
    $$("button", group).forEach((b, k) =>
      b.addEventListener("click", () => {
        group._auto?.kill();
        group._manual = true;
        setTab(group, k);
      }),
    );
    if (!$(".pill", group)) group.insertAdjacentHTML("afterbegin", '<span class="pill"></span>');
  });
  function autoTabs(s, on) {
    $$("[data-tabs]", s).forEach((group) => {
      group._auto?.kill();
      if (!on) return;
      group._manual = false;
      setTab(group, 0, false, false);
      const sec = +group.dataset.auto;
      if (!sec || RM) return;
      const step = () => {
        if (group._manual) return;
        setTab(group, ((group._i || 0) + 1) % $$("button", group).length);
        group._auto = gsap.delayedCall(sec, step);
      };
      group._auto = gsap.delayedCall(sec, step);
    });
  }

  /* ── Conversa de WhatsApp tocada por roteiro ──────────────── */
  function chats(scope) {
    $$("[data-chat]", scope)
      .filter((body) => !body.closest(".panels > :not(.on)"))
      .forEach((body) => playChat(body));
  }
  function bubbleIn(el, mine) {
    if (!RM) gsap.fromTo(el, { y: 10, autoAlpha: 0, scale: 0.97 }, { y: 0, autoAlpha: 1, scale: 1, duration: 0.42, transformOrigin: mine ? "100% 100%" : "0% 100%" });
  }
  function playChat(body) {
    body._tl?.kill();
    const src = document.getElementById(body.dataset.chat);
    if (!src) return;
    const script = JSON.parse(src.textContent);
    const trail = body.dataset.trailFor ? document.getElementById(body.dataset.trailFor) : body.closest(".slide, .panels > *")?.querySelector("[data-trail]");
    const setStep = (n) => {
      if (trail)
        $$("li", trail).forEach((li, k) => {
          li.classList.toggle("on", k === n);
          li.classList.toggle("done", k < n);
        });
      emit("chat:step", { body, n });
    };
    body.innerHTML = "";
    body.scrollTop = 0;
    if (trail) $$("li", trail).forEach((li) => li.classList.remove("on", "done"));
    const down = () => gsap.to(body, { scrollTop: body.scrollHeight, duration: RM ? 0 : 0.45, ease: "power2.out" });
    const tl = gsap.timeline({ delay: RM ? 0 : +body.dataset.delay || 0.7 });
    body._tl = tl;
    let t = 0;
    let prevTyping = false;
    for (const m of script) {
      t += RM ? 0 : (m.gap ?? (m.who === "them" && prevTyping ? 0.02 : 0.7));
      if (m.step != null) tl.call(() => setStep(m.step), null, t);
      if (m.who === "typing") {
        let tip = null;
        tl.call(() => {
          tip = document.createElement("div");
          tip.className = "typing";
          tip.innerHTML = "<i></i><i></i><i></i>";
          body.appendChild(tip);
          bubbleIn(tip, false);
          down();
        }, null, t);
        t += RM ? 0 : (m.dur ?? 1);
        tl.call(() => tip?.remove(), null, t);
        prevTyping = true;
        continue;
      }
      prevTyping = false;
      tl.call(() => {
        if (m.who === "tap") {
          const btn = [...body.querySelectorAll(".b-btns span")].reverse().find((b) => b.textContent === m.text);
          btn?.classList.add("tap");
          return;
        }
        if (m.who === "event") {
          const e = document.createElement("div");
          e.className = "sysline";
          e.textContent = m.text;
          body.appendChild(e);
          bubbleIn(e, false);
          return down();
        }
        const mine = m.who === "me";
        const el = document.createElement("div");
        el.className = `b ${mine ? "out" : "in"}`;
        const doc = m.doc ? `<div class="b-doc"><div class="pdf">PDF</div><div><b>${esc(m.doc.name)}</b><small>${esc(m.doc.meta || "PDF")}</small></div></div>` : "";
        el.innerHTML = `${doc}${m.html ?? esc(m.text)}<span class="tm">${m.time || "09:41"}</span>`;
        body.appendChild(el);
        bubbleIn(el, mine);
        if (m.list) {
          const l = document.createElement("div");
          l.className = "b-list";
          l.innerHTML = `<svg class="ic s" viewBox="0 0 24 24"><path d="M5 7h14M5 12h14M5 17h9"/></svg>${esc(m.list)}`;
          body.appendChild(l);
          bubbleIn(l, false);
        }
        if (m.buttons) {
          const w = document.createElement("div");
          w.className = "b-btns";
          w.innerHTML = m.buttons.map((b) => `<span>${esc(b)}</span>`).join("");
          body.appendChild(w);
          bubbleIn(w, false);
        }
        down();
      }, null, t);
    }
    tl.call(() => trail && $$("li", trail).forEach((li) => li.classList.replace("on", "done")), null, t + 1.4);
  }
  $$("[data-chat-replay]").forEach((b) => b.addEventListener("click", () => chats(b.closest(".slide"))));

  /* ── Botão: um círculo da própria tinta abre onde tocou ───── */
  document.addEventListener("pointerdown", (e) => {
    const b = e.target.closest(".btn");
    if (!b || RM) return;
    const r = b.getBoundingClientRect();
    const d = document.createElement("span");
    d.className = "ink-dot";
    const size = (Math.max(r.width, r.height) * 2.2) / scale;
    Object.assign(d.style, { width: `${size}px`, height: `${size}px`, left: `${(e.clientX - r.left) / scale}px`, top: `${(e.clientY - r.top) / scale}px` });
    b.appendChild(d);
    gsap.to(d, { scale: 1, duration: 0.5, ease: "power2.out" });
    gsap.to(d, { opacity: 0, duration: 0.45, delay: 0.15, onComplete: () => d.remove() });
  });

  /* ── Teclado, toque e botões da barra ─────────────────────── */
  function toggleFull() {
    if (document.fullscreenElement) document.exitFullscreen();
    else document.documentElement.requestFullscreen?.().catch(() => {});
  }
  document.addEventListener("click", (e) => {
    const a = e.target.closest("[data-act]");
    if (!a) return;
    ({ prev: () => go(cur - 1), next: () => go(cur + 1), index: () => toggleIndex(), full: toggleFull })[a.dataset.act]?.();
  });
  addEventListener("keydown", (e) => {
    const k = e.key;
    if (e.target.matches("input, textarea, select")) {
      if (k === "Escape") e.target.blur();
      return;
    }
    if ((k === "Enter" || k === " ") && e.target.closest("button")) return;
    if (zoomFrom) {
      if (k === "Escape" || k === " ") {
        e.preventDefault();
        closeZoom();
      }
      return;
    }
    if (idxOpen) {
      if (k === "Escape" || k === "g" || k === "G") toggleIndex(false);
      return;
    }
    if (["ArrowRight", "PageDown", " ", "Enter"].includes(k)) {
      e.preventDefault();
      go(cur + 1);
    } else if (["ArrowLeft", "PageUp", "Backspace"].includes(k)) {
      e.preventDefault();
      go(cur - 1);
    } else if (k === "Home") go(0);
    else if (k === "End") go(N - 1);
    else if (k === "g" || k === "G" || k === "Escape") toggleIndex(true);
    else if (k === "f" || k === "F") toggleFull();
  });
  let tx = null;
  addEventListener("touchstart", (e) => (tx = e.target.closest("input") ? null : e.touches[0].clientX), { passive: true });
  addEventListener("touchend", (e) => {
    if (tx == null) return;
    const dx = e.changedTouches[0].clientX - tx;
    if (Math.abs(dx) > 50) go(cur + (dx < 0 ? 1 : -1));
    tx = null;
  });

  /* ── API e partida ────────────────────────────────────────── */
  window.Deck = {
    go,
    next: () => go(cur + 1),
    prev: () => go(cur - 1),
    get cur() {
      return cur;
    },
    slides,
    rm: RM,
    film: FILM,
    scene: (id, hooks) => (scenes[id] = hooks),
    on: (ev, fn) => (listeners[ev] ||= []).push(fn),
    setTab: (name, i) => {
      const g = $(`[data-tabs="${name}"]`);
      if (g) {
        g._auto?.kill();
        g._manual = true;
        setTab(g, i);
      }
    },
  };
  let started = false;
  function start() {
    if (started) return;
    started = true;
    $$(".split").forEach((el) => SplitText.create(el, { type: "lines", mask: "lines", linesClass: "ln" }));
    $$("[data-tabs]").forEach((g) => setTab(g, 0, false, false));
    const h = parseInt(location.hash.slice(1), 10);
    go(Number.isFinite(h) ? h - 1 : 0);
  }
  // ?hold: espera Deck.start() (o gravador de vídeo começa a filmar antes).
  window.Deck.start = start;
  if (!qs.has("hold")) {
    const boot = () => requestAnimationFrame(start);
    (document.fonts?.ready ?? Promise.resolve()).then(boot);
    setTimeout(boot, 1500);
  }
})();
