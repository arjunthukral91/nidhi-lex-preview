/* Nidhi-Lex: area stories (internal). Scrolling explainers that run from the Code and the 2026 Schemes down to the
   circulars and manuals in force, with a source on every step. Data: window.SS_STORIES (tools/build_stories.py from
   knowledge/stories.yaml). Routes: #/stories (index), #/stories/<id> (one story).
   Layout: text steps on the left, one sticky figure on the right that follows the step in view (IntersectionObserver);
   below 1000px each step carries its own figure inline. Charts are hand-built SVG on the site's palette tokens. */
(function () {
  "use strict";
  const NL = window.NL;
  if (!NL) return;
  const { esc } = NL;
  let DATA = null, loading = null, observer = null;
  const LAYER = {
    code: { l: "Code on Social Security", c: "var(--s1)" },
    scheme: { l: "2026 Schemes", c: "var(--s2)" },
    agreement: { l: "Rules, notifications & agreements", c: "var(--s3)" },
    judgment: { l: "Judgments", c: "var(--s4)" },
    circular: { l: "Circulars & SOPs", c: "var(--s5)" },
    manual: { l: "Manuals", c: "var(--s6)" },
  };
  const KIND = { p: "var(--s2)", c: "var(--s5)", t: "var(--s3)", cf: "var(--critical)", case: "var(--s4)", b: "var(--s7)", mc: "var(--s1)" };
  const num = (v) => Number(v).toLocaleString("en-IN");
  const fmt = (d) => `${d.slice(8, 10)}.${d.slice(5, 7)}.${d.slice(0, 4)}`;

  function load() {
    if (window.SS_STORIES) return Promise.resolve(window.SS_STORIES);
    if (!loading) loading = new Promise((res, rej) => {
      const s = document.createElement("script");
      s.src = "data/stories.js?v=" + ((document.querySelector('script[src*="js/stories.js"]') || { src: "v=1" }).src.split("v=")[1] || "1");
      s.onload = () => res(window.SS_STORIES); s.onerror = rej; document.head.appendChild(s);
    });
    return loading;
  }

  const ref = (r) => r ? `<a class="as-ref" href="${esc(r.href)}" title="${esc(r.title)}"><i style="background:${KIND[r.k]}"></i><span>${esc(r.label)}${r.loc ? `<span class="muted">, ${esc(r.loc)}</span>` : ""}</span></a>` : "";
  const refs = (rs) => `<div class="as-refs">${rs.map(ref).join("")}</div>`;
  const readingTag = `<span class="chip warn as-reading" title="Our reading of the texts. Not confirmed by the owning division.">Our reading, to confirm</span>`;
  const source = (f) => `<div class="as-src small muted">Source: ${ref(f.ref)}</div>`;

  /* ---------- figures ---------- */
  function ladder(S, lit) {
    const on = new Set(lit || []);
    return `<div class="as-fig-h">Where this sits in the law</div><div class="as-ladder">${NL_LAYERS().map((k) => {
      const nodes = S.ladder[k] || [];
      return `<div class="as-rung${nodes.some((n) => on.has(n.id)) ? " hot" : ""}"><div class="as-rung-l"><i style="background:${LAYER[k].c}"></i>${esc(LAYER[k].l)}</div>
        <div class="as-rung-n">${nodes.length ? nodes.map((n) => `<a class="as-node${on.has(n.id) ? " on" : ""}" data-id="${esc(n.id)}" href="${esc(n.ref.href)}" title="${esc(n.ref.title)}" style="--lc:${LAYER[k].c}">${esc(n.label)}</a>`).join("")
          : `<span class="as-empty">Nothing at this level</span>`}</div></div>`;
    }).join("")}</div>`;
  }
  const NL_LAYERS = () => DATA.layers;

  // Single-series bar chart: thin bars, 4px rounded data end on the baseline, recessive grid, first and last values labelled.
  function bars(f, color) {
    const W = 520, H = 230, m = { l: 44, r: 12, t: 18, b: 28 };
    const vals = f.data.map((d) => d[1]), max = Math.max(...vals);
    const step = niceStep(max / 3), top = Math.ceil(max / step) * step;
    const iw = W - m.l - m.r, ih = H - m.t - m.b, band = iw / f.data.length, bw = Math.min(34, band * 0.5);
    const y = (v) => m.t + ih - (v / top) * ih;
    let g = "";
    for (let v = 0; v <= top; v += step) g += `<line x1="${m.l}" x2="${W - m.r}" y1="${y(v)}" y2="${y(v)}" stroke="var(--grid)"/><text x="${m.l - 6}" y="${y(v) + 4}" text-anchor="end" class="as-ax">${num(v)}</text>`;
    const bs = f.data.map((d, i) => {
      const x = m.l + band * i + (band - bw) / 2, h = Math.max(1, (d[1] / top) * ih), y0 = m.t + ih, r = Math.min(4, h);
      const path = `M${x},${y0} V${y0 - h + r} Q${x},${y0 - h} ${x + r},${y0 - h} H${x + bw - r} Q${x + bw},${y0 - h} ${x + bw},${y0 - h + r} V${y0} Z`;
      const lab = (i === 0 || i === f.data.length - 1) ? `<text x="${x + bw / 2}" y="${y0 - h - 6}" text-anchor="middle" class="as-val">${num(d[1])}</text>` : "";
      return `<g class="as-hit" tabindex="0" data-tip="${esc(`<b>${d[0]}</b><br>${num(d[1])} ${f.unit || ""}`)}"><rect x="${m.l + band * i}" y="${m.t}" width="${band}" height="${ih}" fill="transparent"/><path d="${path}" fill="${color}"/>${lab}</g>
        <text x="${x + bw / 2}" y="${H - 8}" text-anchor="middle" class="as-ax">${esc(d[0])}</text>`;
    }).join("");
    const table = `<table class="as-table small"><tr><th>Year</th><th class="num">${esc(f.unit || "Value")}</th>${f.data[0][2] ? "<th>Source</th>" : ""}</tr>${f.data.map((d) => `<tr><td>${esc(d[0])}</td><td class="num">${num(d[1])}</td>${d[2] ? `<td>${ref(d[2])}</td>` : ""}</tr>`).join("")}</table>`;
    return chartShell(f, `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(f.title)}: ${f.data.map((d) => `${d[0]} ${num(d[1])}`).join(", ")}"><line x1="${m.l}" x2="${W - m.r}" y1="${m.t + ih}" y2="${m.t + ih}" stroke="var(--axis)"/>${g}${bs}</svg>`, table);
  }
  function niceStep(x) { const p = Math.pow(10, Math.floor(Math.log10(x))), n = x / p; return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * p; }

  function chartShell(f, svg, table) {
    return `<div class="as-fig-h">${esc(f.title)}</div><div class="as-chart">${svg}<div class="as-tip" hidden></div></div>
      <details class="as-tbl"><summary class="small">Table view</summary>${table}</details>${source(f)}`;
  }

  // Agreements in effect: dot plot, one labelled row per country. Filled dot = totalisation; hollow ring = none (shape carries it, not colour alone).
  function ssa(f) {
    const rows = f.data, W = 520, rh = 15, m = { l: 112, r: 14, t: 22, b: 24 }, H = m.t + rows.length * rh + m.b;
    const t0 = Date.parse("2009-01-01"), t1 = Date.parse("2025-01-01"), x = (d) => m.l + ((Date.parse(d) - t0) / (t1 - t0)) * (W - m.l - m.r);
    let g = "";
    for (let yr = 2009; yr <= 2025; yr += 4) g += `<line x1="${x(yr + "-01-01")}" x2="${x(yr + "-01-01")}" y1="${m.t - 6}" y2="${H - m.b}" stroke="var(--grid)"/><text x="${x(yr + "-01-01")}" y="${H - 8}" text-anchor="middle" class="as-ax">${yr}</text>`;
    const dots = rows.map((d, i) => {
      const cy = m.t + i * rh + rh / 2, cx = x(d[1]);
      const mark = d[3] ? `<circle cx="${cx}" cy="${cy}" r="4.5" fill="var(--s1)" stroke="var(--surface)" stroke-width="2"/>` : `<circle cx="${cx}" cy="${cy}" r="4" fill="var(--surface)" stroke="var(--s2)" stroke-width="2"/>`;
      return `<g class="as-hit" tabindex="0" data-tip="${esc(`<b>${d[0]}</b><br>In effect ${fmt(d[1])}<br>Detachment: ${d[2]} years<br>Totalisation: ${d[3] ? "yes" : "no"}`)}"><rect x="0" y="${cy - rh / 2}" width="${W}" height="${rh}" fill="transparent"/>
        <line x1="${m.l}" x2="${cx}" y1="${cy}" y2="${cy}" stroke="var(--grid)"/><text x="${m.l - 8}" y="${cy + 4}" text-anchor="end" class="as-lab">${esc(d[0])}</text>${mark}</g>`;
    }).join("");
    const legend = `<div class="as-legend small"><span><svg width="12" height="12"><circle cx="6" cy="6" r="4.5" fill="var(--s1)"/></svg>Totalisation</span><span><svg width="12" height="12"><circle cx="6" cy="6" r="4" fill="none" stroke="var(--s2)" stroke-width="2"/></svg>No totalisation</span></div>`;
    const table = `<table class="as-table small"><tr><th>Country</th><th>In effect</th><th>Detachment (years)</th><th>Totalisation</th></tr>${rows.map((d) => `<tr><td>${esc(d[0])}</td><td>${fmt(d[1])}</td><td>${esc(d[2])}</td><td>${d[3] ? "Yes" : "No"}</td></tr>`).join("")}</table>`;
    return chartShell(f, legend + `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(f.title)}">${g}${dots}</svg>`, table);
  }

  // Instruction timeline: dated markers on one axis, labels alternate above and below so they never collide.
  function jdline(f) {
    const W = 520, H = 170, m = { l: 18, r: 18 }, mid = 88;
    const t0 = Date.parse("2023-07-01"), t1 = Date.parse("2026-02-01"), x = (d) => m.l + ((Date.parse(d) - t0) / (t1 - t0)) * (W - m.l - m.r);
    let g = `<line x1="${m.l}" x2="${W - m.r}" y1="${mid}" y2="${mid}" stroke="var(--axis)" stroke-width="2"/>`;
    ["2024", "2025", "2026"].forEach((yr) => { const xx = x(yr + "-01-01"); g += `<line x1="${xx}" x2="${xx}" y1="${mid - 5}" y2="${mid + 5}" stroke="var(--axis)"/><text x="${xx}" y="${mid + 4}" dx="4" class="as-ax" dy="14">${yr}</text>`; });
    f.data.forEach((d, i) => {
      const xx = x(d[0]), up = i % 2 === 0, ly = up ? mid - 44 : mid + 50;
      g += `<a href="#/circs/d/${esc(d[2])}"><g class="as-hit" tabindex="0" data-tip="${esc(`<b>${d[1]}</b><br>${fmt(d[0])}`)}"><line x1="${xx}" x2="${xx}" y1="${mid}" y2="${up ? ly + 6 : ly - 14}" stroke="var(--line)"/>
        <circle cx="${xx}" cy="${mid}" r="6" fill="var(--s5)" stroke="var(--surface)" stroke-width="2"/>
        <text x="${xx}" y="${ly}" text-anchor="middle" class="as-lab">${esc(d[1])}</text><text x="${xx}" y="${ly + 13}" text-anchor="middle" class="as-ax">${fmt(d[0])}</text></g></a>`;
    });
    const table = `<table class="as-table small"><tr><th>Date</th><th>Instruction</th></tr>${f.data.map((d) => `<tr><td>${fmt(d[0])}</td><td><a href="#/circs/d/${esc(d[2])}">${esc(d[1])}</a></td></tr>`).join("")}</table>`;
    return chartShell(f, `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(f.title)}: ${f.data.map((d) => `${fmt(d[0])} ${d[1]}`).join("; ")}">${g}</svg>`, table);
  }

  function classes(f) {
    return `<div class="as-fig-h">${esc(f.title)}</div><div class="as-classes">${f.data.map((d) => `<div class="as-class"><div class="as-class-k">${esc(d[0])}</div><div class="small">${esc(d[1])}</div><div class="as-class-r small"><b>${esc(d[2])}</b></div></div>`).join("")}</div>${source(f)}`;
  }

  function life(f) {
    return `<div class="as-fig-h">${esc(f.title)}</div><ol class="as-life">${f.data.map((d) => `<li><div class="as-life-k">${esc(d[0])}</div><div class="mono small muted">${esc(d[1])}</div><div class="small">${esc(d[2])}</div><div>${ref(d[3])}</div></li>`).join("")}</ol>${source(f)}`;
  }

  function figure(S, show) {
    const f = S.figures[show.fig];
    switch (show.fig) {
      case "ladder": return ladder(S, show.lit);
      case "coc": case "props": return bars(f, "var(--s1)");
      case "griev": return bars(f, "var(--s1)");
      case "ssa": return ssa(f);
      case "jdline": return jdline(f);
      case "classes": return classes(f);
      case "life": return life(f);
      default: return "";
    }
  }

  // Hover and keyboard focus show the same tooltip; the hit target is the whole band, not just the mark.
  function tips(root) {
    root.querySelectorAll(".as-chart").forEach((ch) => {
      const tip = ch.querySelector(".as-tip");
      const show = (g, ev) => {
        tip.innerHTML = g.dataset.tip; tip.hidden = false;
        const b = ch.getBoundingClientRect(), r = g.getBoundingClientRect();
        const px = ev && ev.clientX ? ev.clientX - b.left : r.left - b.left + r.width / 2, py = (ev && ev.clientY ? ev.clientY : r.top) - b.top;
        tip.style.left = Math.min(Math.max(8, px + 12), b.width - tip.offsetWidth - 8) + "px"; tip.style.top = Math.max(4, py - tip.offsetHeight - 10) + "px";
      };
      ch.querySelectorAll(".as-hit").forEach((g) => {
        g.addEventListener("mousemove", (e) => show(g, e)); g.addEventListener("focus", () => show(g));
        g.addEventListener("mouseleave", () => { tip.hidden = true; }); g.addEventListener("blur", () => { tip.hidden = true; });
      });
    });
  }

  /* ---------- pages ---------- */
  const banner = () => `<div class="banner small">Working paper for EPFO Head Office. Every statement links to its source; points marked <b>Our reading, to confirm</b> are ours, not a division's. Facts as held on ${fmt(DATA.as_of)}; story data version ${DATA.version}, machine-read and curated.</div>`;
  const tile = (t) => `<div class="tile"><div class="n">${esc(t.n)}</div><div class="l">${esc(t.l)}</div><div class="as-tile-ref">${ref(t.ref)}</div></div>`;

  function index() {
    NL.main.innerHTML = `${banner()}<header class="w-head"><div class="w-kicker">Stories · from the Code to the counter</div>
      <h1 class="w-title">How an area of EPF law actually works</h1>
      <p class="w-sub">Each story starts with what the Code and the 2026 Schemes say, then follows the agreements, judgments, Head Office circulars and manuals that apply today, and ends with the points still to settle. Older instructions appear only where they still matter.</p></header>
      <div class="as-cards">${DATA.stories.map((S) => `<a class="as-card" href="#/stories/${esc(S.id)}"><div class="w-kicker">${esc(S.kicker)}</div><h2>${esc(S.title)}</h2><p class="small">${esc(S.dek)}</p>
        <div class="as-card-n">${S.tiles.slice(0, 2).map((t) => `<span><b>${esc(t.n)}</b> ${esc(t.l)}</span>`).join("")}</div><div class="small as-go">${S.steps.length} steps · ${S.settle.length} points to settle →</div></a>`).join("")}</div>`;
  }

  function story(S) {
    if (observer) observer.disconnect();
    NL.main.innerHTML = `${banner()}<div class="small"><a href="#/stories">← All stories</a></div>
      <header class="w-head"><div class="w-kicker">Story · ${esc(S.kicker)}</div><h1 class="w-title">${esc(S.title)}</h1><p class="w-sub">${esc(S.dek)}</p></header>
      <div class="grid g4">${S.tiles.map(tile).join("")}</div>
      <div class="as-wrap">
        <div class="as-steps">${S.steps.map((st, i) => `<section class="as-step" data-i="${i}"><div class="as-n">${String(i + 1).padStart(2, "0")}</div>
          <h3>${esc(st.h)}</h3>${st.reading ? readingTag : ""}<p>${esc(st.text)}</p>${refs(st.refs)}<div class="as-fig-inline">${figure(S, st.show)}</div></section>`).join("")}
          <div class="as-tail"></div></div>
        <aside class="as-fig" aria-live="polite"><div class="as-fig-in"></div></aside>
      </div>
      <h2 class="as-settle-h">To settle</h2><div class="as-settle">${S.settle.map((q) => `<div class="card"><h4>${esc(q.q)}</h4>${q.reading ? readingTag : ""}<p class="small">${esc(q.text)}</p>${refs(q.refs)}</div>`).join("")}</div>
      <p class="small muted as-method">How this was made: the facts come from the linked provisions, circulars, Board papers and EPFO's Annual Reports, and the selection and wording are ours. Figures show only numbers printed in the cited page. Curated in <span class="mono">knowledge/stories.yaml</span>; the build fails if any reference does not resolve.</p>`;
    const box = NL.main.querySelector(".as-fig-in"), steps = [...NL.main.querySelectorAll(".as-step")];
    let cur = -1, curKey = "";
    const activate = (i) => {
      if (i === cur) return; cur = i;
      steps.forEach((s, j) => s.classList.toggle("on", j === i));
      const sh = S.steps[i].show, key = sh.fig === "ladder" ? "ladder" : sh.fig;
      if (key === "ladder" && curKey === "ladder") { // same figure: move the highlight only
        const on = new Set(sh.lit || []);
        box.querySelectorAll(".as-node").forEach((n) => n.classList.toggle("on", on.has(n.getAttribute("data-id"))));
        box.querySelectorAll(".as-rung").forEach((r) => r.classList.toggle("hot", !!r.querySelector(".as-node.on")));
        return;
      }
      curKey = key; box.classList.remove("in"); box.innerHTML = figure(S, sh);
      tips(box); requestAnimationFrame(() => box.classList.add("in"));
    };
    observer = new IntersectionObserver((es) => { es.forEach((e) => { if (e.isIntersecting) activate(+e.target.dataset.i); }); }, { rootMargin: "-42% 0px -52% 0px" });
    steps.forEach((s) => observer.observe(s));
    activate(0);
    tips(NL.main.querySelector(".as-steps"));
  }

  NL.routes.stories = function (arg) {
    NL.main.innerHTML = `<p class="muted">Loading stories…</p>`;
    load().then((d) => {
      DATA = d;
      const S = arg && DATA.stories.find((s) => s.id === arg);
      if (arg && !S) { NL.main.innerHTML = `<p>No story called <b>${esc(arg)}</b>. <a href="#/stories">All stories</a></p>`; return; }
      S ? story(S) : index();
    }).catch(() => { NL.main.innerHTML = `<p class="muted">Could not load data/stories.js. Run <span class="mono">python -I tools/build_stories.py</span>.</p>`; });
  };
})();
