/* Nidhi-Lex chart helpers: plain SVG, no dependencies.
   Colours come from CSS custom properties (css/app.css), so light and dark modes swap in one place.
   Conventions (dataviz method): categorical slots in fixed order; sequential = one blue ramp;
   status colours only for severity, always with icon + label; thin marks, 2px surface gaps,
   2px surface rings on dots; selective direct labels; a hover tooltip on every mark. */
(function () {
  "use strict";
  const NS = "http://www.w3.org/2000/svg";
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const SERIES = ["var(--s1)", "var(--s2)", "var(--s3)", "var(--s4)", "var(--s5)", "var(--s6)", "var(--s7)", "var(--s8)"];
  const SEQ = ["var(--q100)", "var(--q200)", "var(--q300)", "var(--q400)", "var(--q500)", "var(--q600)", "var(--q700)"];
  const SEQ_INK = ["var(--ink)", "var(--ink)", "var(--ink)", "#fff", "#fff", "#fff", "#fff"];

  // ---- tooltip (one shared element)
  let tipEl = null;
  function tip() {
    if (!tipEl) { tipEl = document.createElement("div"); tipEl.className = "viz-tip"; document.body.appendChild(tipEl); }
    return tipEl;
  }
  function showTip(html, e) {
    const t = tip(); t.innerHTML = html; t.style.display = "block";
    const w = t.offsetWidth, h = t.offsetHeight;
    let x = e.clientX + 14, y = e.clientY + 14;
    if (x + w > window.innerWidth - 8) x = e.clientX - w - 14;
    if (y + h > window.innerHeight - 8) y = e.clientY - h - 14;
    t.style.left = x + "px"; t.style.top = y + "px";
  }
  function hideTip() { if (tipEl) tipEl.style.display = "none"; }
  function bindTips(root) {
    root.querySelectorAll("[data-tip]").forEach((el) => {
      el.addEventListener("mousemove", (e) => showTip(el.getAttribute("data-tip"), e));
      el.addEventListener("mouseleave", hideTip);
    });
  }
  function bindClicks(root, onClick) {
    if (!onClick) return;
    root.querySelectorAll("[data-key]").forEach((el) => { el.style.cursor = "pointer"; el.addEventListener("click", () => onClick(el.getAttribute("data-key"))); });
  }
  // text width estimate for label-fit decisions (no clipping: measure first)
  const textW = (s, size) => String(s).length * size * 0.56;

  // ---- legend (always text in ink; swatch carries identity)
  function legend(items) {
    return `<div class="viz-legend">${items.map((i) => `<span><i style="background:${i.color}"></i>${esc(i.label)}${i.value != null ? ` <b>${esc(i.value)}</b>` : ""}</span>`).join("")}</div>`;
  }

  // ---- segmented bar: one whole split into parts (legend kept, values in legend)
  function segmented(el, parts, opts) {
    opts = opts || {};
    const total = parts.reduce((s, p) => s + Math.max(0, p.value), 0) || 1;
    const H = opts.height || 28;
    let x = 0; const W = 1000; const gap = 2;
    const segs = parts.filter((p) => p.value > 0).map((p, i, arr) => {
      const w = (p.value / total) * W;
      const r = `<rect x="${x + (i ? gap / 2 : 0)}" y="0" width="${Math.max(0.5, w - (i ? gap / 2 : 0) - (i < arr.length - 1 ? gap / 2 : 0))}" height="${H}" rx="4" fill="${p.color}" data-tip="${esc(`<b>${esc(p.label)}</b><br>${esc(p.display || p.value)} · ${(100 * p.value / total).toFixed(1)}%`)}"/>`;
      const lab = w > textW(p.short || p.display || "", 12) + 12 ? `<text x="${x + w / 2}" y="${H / 2 + 4}" text-anchor="middle" font-size="12" fill="${p.ink || "#fff"}" pointer-events="none">${esc(p.short || p.display || "")}</text>` : "";
      x += w; return r + lab;
    }).join("");
    el.innerHTML = `${opts.title ? `<div class="viz-title">${esc(opts.title)}</div>` : ""}<svg class="viz" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" style="height:${H}px;width:100%">${segs}</svg>` +
      legend(parts.map((p) => ({ label: p.label, color: p.color, value: p.display })));
    bindTips(el);
  }

  // ---- waterfall: start, signed steps, total (vertical bars from a common baseline)
  function waterfall(el, steps, opts) {
    opts = opts || {};
    const W = 640, H = 230, padL = 8, padB = 46, padT = 22;
    let run = 0; const bars = [];
    steps.forEach((s) => {
      if (s.kind === "total") { bars.push({ ...s, y0: 0, y1: s.value }); run = s.value; }
      else if (s.kind === "start") { bars.push({ ...s, y0: 0, y1: s.value }); run = s.value; }
      else { bars.push({ ...s, y0: run, y1: run + s.value }); run += s.value; }
    });
    const max = Math.max(1, ...bars.map((b) => Math.max(b.y0, b.y1)));
    const n = bars.length, slot = (W - padL) / n, bw = Math.min(64, slot * 0.62);
    const Y = (v) => H - padB - (v / max) * (H - padB - padT);
    let svg = `<line x1="0" x2="${W}" y1="${Y(0)}" y2="${Y(0)}" stroke="var(--axis)"/>`;
    bars.forEach((b, i) => {
      const x = padL + i * slot + (slot - bw) / 2;
      const top = Y(Math.max(b.y0, b.y1)), bot = Y(Math.min(b.y0, b.y1));
      const col = b.kind === "total" || b.kind === "start" ? "var(--s1)" : b.value >= 0 ? "var(--s3)" : "var(--s2)";
      const h = Math.max(1, bot - top);
      svg += `<rect x="${x}" y="${top}" width="${bw}" height="${h}" rx="3" fill="${col}" data-tip="${esc(`<b>${esc(b.label)}</b><br>${esc(b.display)}`)}"/>`;
      if (i < n - 1 && b.kind !== "note") svg += `<line x1="${x + bw}" x2="${x + slot}" y1="${Y(b.y1)}" y2="${Y(b.y1)}" stroke="var(--axis)" stroke-dasharray="3 3"/>`;
      svg += `<text x="${x + bw / 2}" y="${top - 6}" text-anchor="middle" font-size="11.5" fill="var(--ink)">${esc(b.display)}</text>`;
      const words = b.label.split(" "); let line = "", lines = [];
      words.forEach((w) => { if (textW(line + " " + w, 11) > slot - 4 && line) { lines.push(line); line = w; } else line = (line ? line + " " : "") + w; });
      lines.push(line);
      lines.slice(0, 3).forEach((l, k) => (svg += `<text x="${x + bw / 2}" y="${H - padB + 15 + k * 12}" text-anchor="middle" font-size="10.5" fill="var(--ink2)">${esc(l)}</text>`));
    });
    el.innerHTML = `${opts.title ? `<div class="viz-title">${esc(opts.title)}</div>` : ""}<svg class="viz" viewBox="0 0 ${W} ${H}" style="width:100%;max-width:${W}px">${svg}</svg>` +
      legend([{ label: "Start / result", color: "var(--s1)" }, { label: "Increase", color: "var(--s3)" }, { label: "Decrease", color: "var(--s2)" }]);
    bindTips(el);
  }

  // ---- heatmap: rows x cols counts, sequential blue; counts printed (it doubles as the table view)
  function heatmap(el, rows, cols, value, opts) {
    opts = opts || {};
    const cw = opts.cellW || 34, ch = opts.cellH || 24, padL = opts.padL || 150, padT = opts.padT || 54;
    const max = Math.max(1, ...rows.flatMap((r) => cols.map((c) => value(r, c) || 0)));
    const W = padL + cols.length * cw + 8, H = padT + rows.length * ch + 4;
    let svg = "";
    cols.forEach((c, j) => { svg += `<text transform="translate(${padL + j * cw + cw / 2 + 4},${padT - 6}) rotate(-50)" font-size="10.5" fill="var(--ink2)">${esc(opts.colLabel ? opts.colLabel(c) : c)}</text>`; });
    rows.forEach((r, i) => {
      svg += `<text x="${padL - 8}" y="${padT + i * ch + ch / 2 + 4}" text-anchor="end" font-size="11.5" fill="var(--ink)">${esc(opts.rowLabel ? opts.rowLabel(r) : r)}</text>`;
      cols.forEach((c, j) => {
        const v = value(r, c) || 0;
        const k = v ? Math.min(6, Math.floor((v / max) * 6.999)) : -1;
        const fill = k < 0 ? "var(--empty)" : SEQ[k];
        const key = opts.key ? opts.key(r, c) : "";
        svg += `<rect x="${padL + j * cw + 1}" y="${padT + i * ch + 1}" width="${cw - 2}" height="${ch - 2}" rx="3" fill="${fill}" data-key="${esc(key)}" data-tip="${esc(`<b>${esc(opts.rowLabel ? opts.rowLabel(r) : r)}</b> · ${esc(opts.colLabel ? opts.colLabel(c) : c)}<br>${v} ${esc(opts.unit || "")}`)}"/>`;
        if (v) svg += `<text x="${padL + j * cw + cw / 2}" y="${padT + i * ch + ch / 2 + 4}" text-anchor="middle" font-size="10.5" fill="${SEQ_INK[k]}" pointer-events="none">${v}</text>`;
      });
    });
    el.innerHTML = `${opts.title ? `<div class="viz-title">${esc(opts.title)}</div>` : ""}<div style="overflow-x:auto"><svg class="viz" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${svg}</svg></div>` +
      `<div class="viz-ramp"><span>fewer</span>${SEQ.map((c) => `<i style="background:${c}"></i>`).join("")}<span>more</span></div>`;
    bindTips(el); bindClicks(el, opts.onClick);
  }

  // ---- two-column flow (Sankey) diagram
  function sankey(el, left, right, links, opts) {
    opts = opts || {};
    const W = 980, gapN = 14, nodeW = 14, padT = 26;
    const total = Math.max(1, links.reduce((s, l) => s + l.value, 0));
    const H = opts.height || 420;
    const usable = H - padT - 10 - gapN * (Math.max(left.length, right.length) - 1);
    const k = usable / total;
    const place = (nodes, side) => {
      let y = padT;
      nodes.forEach((n) => {
        n.v = links.filter((l) => (side === "L" ? l.from : l.to) === n.id).reduce((s, l) => s + l.value, 0);
        n.y = y; n.h = Math.max(2, n.v * k); n.cursor = y; y += n.h + gapN;
      });
    };
    place(left, "L"); place(right, "R");
    const xL = 260, xR = W - 290;
    const byId = {}; left.concat(right).forEach((n) => (byId[n.id] = n));
    let svg = `<text x="${xL}" y="12" font-size="11" fill="var(--ink2)" text-anchor="end">${esc(opts.leftTitle || "")}</text><text x="${xR + nodeW}" y="12" font-size="11" fill="var(--ink2)">${esc(opts.rightTitle || "")}</text>`;
    links.sort((a, b) => left.indexOf(byId[a.from]) - left.indexOf(byId[b.from]) || right.indexOf(byId[a.to]) - right.indexOf(byId[b.to]));
    links.forEach((l) => {
      const a = byId[l.from], b = byId[l.to]; const h = l.value * k;
      const y0 = a.cursor + h / 2, y1 = b.cursor + h / 2; a.cursor += h; b.cursor += h;
      const mx = (xL + nodeW + xR) / 2;
      svg += `<path d="M${xL + nodeW} ${y0} C ${mx} ${y0}, ${mx} ${y1}, ${xR} ${y1}" stroke="${l.color}" stroke-width="${Math.max(1, h - 1)}" fill="none" stroke-opacity=".45" data-tip="${esc(`<b>${esc(a.label)}</b> → <b>${esc(b.label)}</b><br>${l.value} provisions · ${esc(l.kind)}`)}" class="viz-flow"/>`;
    });
    left.forEach((n) => { svg += `<rect x="${xL}" y="${n.y}" width="${nodeW}" height="${n.h}" rx="3" fill="var(--s1)" data-key="${esc(n.key || "")}"/><text x="${xL - 8}" y="${n.y + n.h / 2 + 4}" text-anchor="end" font-size="12.5" fill="var(--ink)">${esc(n.label)} <tspan fill="var(--ink2)">${n.v}</tspan></text>`; });
    right.forEach((n) => { svg += `<rect x="${xR}" y="${n.y}" width="${nodeW}" height="${n.h}" rx="3" fill="${n.color || "var(--s2)"}" data-key="${esc(n.key || "")}"/><text x="${xR + nodeW + 8}" y="${n.y + n.h / 2 + 4}" font-size="12.5" fill="var(--ink)">${esc(n.label)} <tspan fill="var(--ink2)">${n.v}</tspan></text>`; });
    el.innerHTML = `${opts.title ? `<div class="viz-title">${esc(opts.title)}</div>` : ""}<svg class="viz" viewBox="0 0 ${W} ${H}" style="width:100%">${svg}</svg>` + (opts.legend ? legend(opts.legend) : "");
    bindTips(el); bindClicks(el, opts.onClick);
  }

  // ---- line chart with crosshair tooltip; x numeric (or date ordinal), one y axis
  function line(el, series, opts) {
    opts = opts || {};
    const W = opts.width || 640, H = opts.height || 240, padL = 62, padR = opts.padR || 110, padT = 16, padB = 34;
    const xs = series.flatMap((s) => s.points.map((p) => p.x)), ys = series.flatMap((s) => s.points.map((p) => p.y)).filter((v) => v != null);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = opts.yMin != null ? opts.yMin : 0, y1 = niceMax(Math.max(...ys) * 1.04);
    const X = (v) => padL + ((v - x0) / (x1 - x0 || 1)) * (W - padL - padR), Y = (v) => H - padB - ((v - y0) / (y1 - y0 || 1)) * (H - padT - padB);
    let svg = "";
    const ticks = 4;
    for (let i = 0; i <= ticks; i++) { const v = y0 + ((y1 - y0) * i) / ticks; svg += `<line x1="${padL}" x2="${W - padR}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--grid)"/><text x="${padL - 6}" y="${Y(v) + 4}" text-anchor="end" font-size="10.5" fill="var(--ink2)" class="tnum">${esc(opts.yFmt ? opts.yFmt(v) : Math.round(v))}</text>`; }
    (opts.xTicks || []).forEach((t) => { svg += `<text x="${X(t.x)}" y="${H - padB + 16}" text-anchor="middle" font-size="10.5" fill="var(--ink2)">${esc(t.label)}</text><line x1="${X(t.x)}" x2="${X(t.x)}" y1="${H - padB}" y2="${H - padB + 4}" stroke="var(--axis)"/>`; });
    let lastLX = -1e9, lastW = 0, row = 0;
    (opts.markers || []).forEach((m) => {
      const lx = X(m.x) + 4; row = lx - lastLX < lastW + 8 ? row + 1 : 0; lastLX = lx; lastW = textW(m.label, 10.5);
      svg += `<line x1="${X(m.x)}" x2="${X(m.x)}" y1="${padT}" y2="${H - padB}" stroke="var(--axis)" stroke-dasharray="4 3"/><text x="${lx}" y="${padT + 10 + row * 13}" font-size="10.5" fill="var(--ink2)">${esc(m.label)}</text>`;
    });
    svg += `<line x1="${padL}" x2="${W - padR}" y1="${H - padB}" y2="${H - padB}" stroke="var(--axis)"/>`;
    const ends = [];
    series.forEach((s, si) => {
      const pts = s.points.filter((p) => p.y != null);
      const d = pts.map((p, i) => {
        if (!i) return `M${X(p.x)} ${Y(p.y)}`;
        return opts.step ? `H${X(p.x)} V${Y(p.y)}` : `L${X(p.x)} ${Y(p.y)}`;
      }).join(" ");
      svg += `<path d="${d}" fill="none" stroke="${s.color}" stroke-width="2" ${s.dash ? 'stroke-dasharray="5 4"' : ""}/>`;
      const last = pts[pts.length - 1];
      if (last) ends.push({ y: Y(last.y), label: s.name, color: s.color, x: X(last.x) });
    });
    // direct end labels, nudged apart (no stacking collisions)
    ends.sort((a, b) => a.y - b.y);
    for (let i = 1; i < ends.length; i++) if (ends[i].y - ends[i - 1].y < 14) ends[i].y = ends[i - 1].y + 14;
    ends.forEach((e) => { svg += `<circle cx="${e.x}" cy="${e.y}" r="4" fill="${e.color}" stroke="var(--surface)" stroke-width="2"/><text x="${e.x + 8}" y="${e.y + 4}" font-size="11.5" fill="var(--ink)">${esc(e.label)}</text>`; });
    svg += `<line class="viz-cross" x1="0" x2="0" y1="${padT}" y2="${H - padB}" stroke="var(--ink2)" stroke-width="1" style="display:none"/><rect class="viz-hit" x="${padL}" y="${padT}" width="${W - padL - padR}" height="${H - padT - padB}" fill="transparent"/>`;
    el.innerHTML = `${opts.title ? `<div class="viz-title">${esc(opts.title)}</div>` : ""}<svg class="viz" viewBox="0 0 ${W} ${H}" style="width:100%;max-width:${W}px">${svg}</svg>` + (series.length > 1 && !opts.noLegend ? legend(series.map((s) => ({ label: s.name, color: s.color }))) : "");
    const svgEl = el.querySelector("svg"), hit = el.querySelector(".viz-hit"), cross = el.querySelector(".viz-cross");
    hit.addEventListener("pointermove", (e) => {
      const r = svgEl.getBoundingClientRect(); const sx = ((e.clientX - r.left) / r.width) * W;
      const xv = x0 + ((sx - padL) / (W - padL - padR)) * (x1 - x0);
      const near = series[0].points.reduce((b, p) => (Math.abs(p.x - xv) < Math.abs(b.x - xv) ? p : b), series[0].points[0]);
      cross.setAttribute("x1", X(near.x)); cross.setAttribute("x2", X(near.x)); cross.style.display = "";
      const rows = series.map((s) => { const p = s.points.find((q) => q.x === near.x); return `<div><i class="sw" style="background:${s.color}"></i>${esc(s.name)}: <b>${esc(p && p.y != null ? (opts.yFmt ? opts.yFmt(p.y) : p.y) : "n/a")}</b></div>`; }).join("");
      showTip(`<b>${esc(near.label || near.x)}</b>${rows}`, e);
    });
    hit.addEventListener("pointerleave", () => { cross.style.display = "none"; hideTip(); });
  }

  function niceMax(v) {
    if (!(v > 0)) return 1;
    const p = Math.pow(10, Math.floor(Math.log10(v))), f = v / p;
    return [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].find((n) => n >= f - 1e-9) * p;
  }

  // ---- simple vertical bars (one series: no legend; labels on bars)
  function bars(el, data, opts) {
    opts = opts || {};
    const W = Math.max(360, data.length * 64), H = opts.height || 170, padB = 26, padT = 18;
    const max = Math.max(1, ...data.map((d) => d.value));
    const slot = W / data.length, bw = Math.min(40, slot * 0.6);
    let svg = `<line x1="0" x2="${W}" y1="${H - padB}" y2="${H - padB}" stroke="var(--axis)"/>`;
    data.forEach((d, i) => {
      const h = (d.value / max) * (H - padB - padT); const x = i * slot + (slot - bw) / 2;
      svg += `<path d="M${x} ${H - padB} V${H - padB - h + 4} Q${x} ${H - padB - h} ${x + 4} ${H - padB - h} H${x + bw - 4} Q${x + bw} ${H - padB - h} ${x + bw} ${H - padB - h + 4} V${H - padB} Z" fill="${d.color || "var(--s1)"}" data-tip="${esc(`<b>${esc(d.label)}</b><br>${d.value} ${esc(opts.unit || "")}${d.note ? "<br>" + esc(d.note) : ""}`)}"/>`;
      svg += `<text x="${x + bw / 2}" y="${H - padB - h - 5}" text-anchor="middle" font-size="11" fill="var(--ink)">${d.value}</text><text x="${x + bw / 2}" y="${H - 8}" text-anchor="middle" font-size="11" fill="var(--ink2)">${esc(d.label)}</text>`;
    });
    el.innerHTML = `${opts.title ? `<div class="viz-title">${esc(opts.title)}</div>` : ""}<svg class="viz" viewBox="0 0 ${W} ${H}" style="width:100%;max-width:${W}px">${svg}</svg>`;
    bindTips(el);
  }

  // ---- multi-column flow: columns of nodes, links only between adjacent columns. Node height = max(in, out).
  // nodes: {id, label, color, sub}; links: {from, to, value, tip}. Link colour follows its source node unless
  // opts.colorBy === "target". Labels sit outside the first and last columns, inside-right for middle columns.
  function flow(el, columns, links, opts) {
    opts = opts || {};
    const W = opts.width || 1000, H = opts.height || 460, padT = 22, padB = 8, nodeW = 16, gap = opts.gap || 12;
    const fmt = opts.fmt || ((v) => Math.round(v).toLocaleString("en-IN"));
    const byId = {};
    columns.forEach((col, ci) => col.forEach((n) => { byId[n.id] = n; n.col = ci; n.in = 0; n.out = 0; }));
    links.forEach((l) => { byId[l.from].out += l.value; byId[l.to].in += l.value; });
    columns.forEach((col) => col.forEach((n) => (n.v = Math.max(n.in, n.out))));
    const k = Math.min(...columns.map((col) => (H - padT - padB - gap * (col.length - 1)) / Math.max(1, col.reduce((s, n) => s + n.v, 0))));
    const lw = opts.labelW || 210, rw = opts.rightW || 250;
    const xs = columns.map((_, ci) => lw + ci * ((W - lw - rw - nodeW) / Math.max(1, columns.length - 1)));
    columns.forEach((col, ci) => {
      const tot = col.reduce((s, n) => s + n.v * k, 0) + gap * (col.length - 1);
      let y = padT + (H - padT - padB - tot) / 2;
      col.forEach((n) => { n.x = xs[ci]; n.y = y; n.h = Math.max(1.5, n.v * k); n.cin = y; n.cout = y; y += n.h + gap; });
    });
    const order = (a, b) => (byId[a.from].col - byId[b.from].col) || (byId[a.from].y - byId[b.from].y) || (byId[a.to].y - byId[b.to].y);
    let svg = "";
    (opts.titles || []).forEach((t, ci) => { svg += `<text x="${xs[ci] + nodeW / 2}" y="12" font-size="11" fill="var(--ink2)" text-anchor="${ci === 0 ? "end" : ci === columns.length - 1 ? "start" : "middle"}">${esc(t)}</text>`; });
    links.slice().sort(order).forEach((l) => {
      const a = byId[l.from], b = byId[l.to], h = l.value * k;
      const y0 = a.cout + h / 2, y1 = b.cin + h / 2; a.cout += h; b.cin += h;
      const x0 = a.x + nodeW, x1 = b.x, mx = (x0 + x1) / 2;
      const col = opts.colorBy === "target" ? b.color : a.color;
      svg += `<path class="viz-flow" d="M${x0} ${y0} C ${mx} ${y0}, ${mx} ${y1}, ${x1} ${y1}" stroke="${col}" stroke-width="${Math.max(1, h - 0.6)}" fill="none" stroke-opacity=".38" data-f="${esc(l.from)}" data-t="${esc(l.to)}" data-tip="${esc(l.tip || `<b>${esc(a.label)}</b> → <b>${esc(b.label)}</b><br>${fmt(l.value)}`)}"/>`;
    });
    Object.values(byId).forEach((n) => {
      const last = n.col === columns.length - 1, first = n.col === 0;
      svg += `<rect x="${n.x}" y="${n.y}" width="${nodeW}" height="${n.h}" rx="3" fill="${n.color}" data-n="${esc(n.id)}" data-tip="${esc(`<b>${esc(n.label)}</b><br>${fmt(n.v)}${n.sub ? "<br>" + esc(n.sub) : ""}`)}"/>`;
      const tx = first ? n.x - 8 : n.x + nodeW + 8, anchor = first ? "end" : "start";
      const cy = n.y + n.h / 2;
      if (first || last || n.h > 26 || opts.allLabels) {
        svg += `<text x="${tx}" y="${cy - (n.h > 24 ? 2 : -4)}" text-anchor="${anchor}" font-size="12.5" fill="var(--ink)" pointer-events="none">${esc(n.label)}</text>`;
        if (n.h > 24) svg += `<text x="${tx}" y="${cy + 12}" text-anchor="${anchor}" font-size="11.5" fill="var(--ink2)" class="tnum" pointer-events="none">${esc(fmt(n.v))}${opts.share ? ` · ${(100 * n.v / opts.share).toFixed(1)}%` : ""}</text>`;
      }
    });
    el.innerHTML = `${opts.title ? `<div class="viz-title">${esc(opts.title)}</div>` : ""}<svg class="viz viz-flowchart" viewBox="0 0 ${W} ${H}" style="width:100%">${svg}</svg>`;
    // hover a node: highlight its links
    const svgEl = el.querySelector("svg");
    svgEl.querySelectorAll("rect[data-n]").forEach((r) => {
      r.addEventListener("mouseenter", () => { const id = r.getAttribute("data-n"); svgEl.querySelectorAll("path.viz-flow").forEach((p) => p.classList.toggle("dim", p.getAttribute("data-f") !== id && p.getAttribute("data-t") !== id)); });
      r.addEventListener("mouseleave", () => svgEl.querySelectorAll("path.viz-flow").forEach((p) => p.classList.remove("dim")));
    });
    bindTips(el);
  }

  // ---- dumbbell: per row, two values (a -> b) on one axis, with a zero line
  function dumbbell(el, rows, opts) {
    opts = opts || {};
    const W = opts.width || 640, rowH = 34, padL = opts.padL || 112, padR = 24, padT = 26, H = padT + rows.length * rowH + 26;
    const vals = rows.flatMap((r) => [r.a, r.b]).filter((v) => v != null);
    const lo = opts.noZero ? Math.min(...vals) : Math.min(0, ...vals), hi = opts.noZero ? Math.max(...vals) : Math.max(0, ...vals);
    const span = (hi - lo) || 1, x0 = lo - span * 0.08, x1 = hi + span * 0.08;
    const X = (v) => padL + ((v - x0) / (x1 - x0)) * (W - padL - padR);
    const fmt = opts.fmt || ((v) => Math.round(v).toLocaleString("en-IN"));
    let svg = opts.noZero ? "" : `<line x1="${X(0)}" x2="${X(0)}" y1="${padT - 8}" y2="${H - 22}" stroke="var(--axis)"/><text x="${X(0)}" y="${H - 6}" text-anchor="middle" font-size="10.5" fill="var(--ink2)">0</text>`;
    svg += `<text x="${padL}" y="12" font-size="11" fill="var(--ink2)">${esc(opts.aLabel || "a")} <tspan fill="${opts.aColor || "var(--s1)"}">○</tspan>  →  ${esc(opts.bLabel || "b")} <tspan fill="${opts.bColor || "var(--s2)"}">●</tspan></text>`;
    rows.forEach((r, i) => {
      const cy = padT + i * rowH + rowH / 2;
      svg += `<text x="${padL - 10}" y="${cy + 4}" text-anchor="end" font-size="12" fill="var(--ink)">${esc(r.label)}</text><line x1="${padL}" x2="${W - padR}" y1="${cy}" y2="${cy}" stroke="var(--grid)"/>`;
      const tipH = esc(`<b>${esc(r.label)}</b><br>${esc(opts.aLabel || "a")}: ${r.a == null ? "n/a" : fmt(r.a)}<br>${esc(opts.bLabel || "b")}: ${r.b == null ? "n/a" : fmt(r.b)}${r.note ? "<br>" + esc(r.note) : ""}`);
      if (r.a != null && r.b != null) svg += `<line x1="${X(r.a)}" x2="${X(r.b)}" y1="${cy}" y2="${cy}" stroke="var(--ink2)" stroke-width="2"/>`;
      if (r.a != null) svg += `<circle cx="${X(r.a)}" cy="${cy}" r="6" fill="var(--surface)" stroke="${opts.aColor || "var(--s1)"}" stroke-width="2.5" data-tip="${tipH}"/>`;
      if (r.b != null) svg += `<circle cx="${X(r.b)}" cy="${cy}" r="6.5" fill="${opts.bColor || "var(--s2)"}" stroke="var(--surface)" stroke-width="2" data-tip="${tipH}"/>`;
      if (r.b != null) svg += `<text x="${X(r.b) + (r.b >= (r.a ?? r.b) ? 11 : -11)}" y="${cy - 8}" text-anchor="${r.b >= (r.a ?? r.b) ? "start" : "end"}" font-size="11" fill="var(--ink)" class="tnum">${esc(fmt(r.b))}</text>`;
    });
    el.innerHTML = `${opts.title ? `<div class="viz-title">${esc(opts.title)}</div>` : ""}<svg class="viz" viewBox="0 0 ${W} ${H}" style="width:100%;max-width:${W}px">${svg}</svg>`;
    bindTips(el);
  }

  // ---- stacked vertical bars with an optional overlay line (e.g. payments over receipt components)
  // data: [{label, parts: [{key, value}], line?: number, note?}]; keys: [{key, label, color}]
  function stack(el, data, keys, opts) {
    opts = opts || {};
    const W = opts.width || Math.max(480, data.length * 40 + 90), H = opts.height || 260, padL = 58, padR = 14, padT = 16, padB = 40;
    const fmt = opts.fmt || ((v) => Math.round(v).toLocaleString("en-IN"));
    const tot = (d) => d.parts.reduce((s, p) => s + Math.max(0, p.value), 0);
    const max = niceMax(Math.max(...data.map((d) => Math.max(tot(d), d.line || 0))) * 1.04);
    const slot = (W - padL - padR) / data.length, bw = Math.max(4, Math.min(34, slot * 0.68));
    const Y = (v) => H - padB - (v / max) * (H - padT - padB);
    let svg = "";
    for (let i = 0; i <= 4; i++) { const v = (max * i) / 4; svg += `<line x1="${padL}" x2="${W - padR}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--grid)"/><text x="${padL - 6}" y="${Y(v) + 4}" text-anchor="end" font-size="10.5" fill="var(--ink2)" class="tnum">${esc(fmt(v))}</text>`; }
    const every = Math.ceil(data.length / (opts.maxTicks || 14));
    data.forEach((d, i) => {
      const x = padL + i * slot + (slot - bw) / 2; let acc = 0;
      const tipRows = keys.map((k) => { const p = d.parts.find((q) => q.key === k.key); return p && p.value ? `<div><i class="sw" style="background:${k.color}"></i>${esc(k.label)}: <b>${esc(fmt(p.value))}</b></div>` : ""; }).join("");
      const tipH = esc(`<b>${esc(d.label)}</b>${tipRows}${d.line != null ? `<div>${esc(opts.lineLabel || "Line")}: <b>${esc(fmt(d.line))}</b></div>` : ""}${d.note ? `<div class="muted">${esc(d.note)}</div>` : ""}`);
      keys.forEach((k, ki) => {
        const p = d.parts.find((q) => q.key === k.key); if (!p || p.value <= 0) return;
        const y1 = Y(acc), y0 = Y(acc + p.value); acc += p.value;
        svg += `<rect x="${x}" y="${y0 + (ki ? 0.75 : 0)}" width="${bw}" height="${Math.max(0.5, y1 - y0 - (ki ? 0.75 : 0))}" fill="${k.color}" rx="1.5" data-tip="${tipH}"/>`;
      });
      if (i % every === 0 || i === data.length - 1) svg += `<text x="${x + bw / 2}" y="${H - padB + 15}" text-anchor="middle" font-size="10.5" fill="var(--ink2)">${esc(d.short || d.label)}</text>`;
    });
    const pts = data.map((d, i) => (d.line != null ? [padL + i * slot + slot / 2, Y(d.line)] : null));
    let dpath = "", pen = false;
    pts.forEach((p) => { if (!p) { pen = false; return; } dpath += (pen ? "L" : "M") + p[0] + " " + p[1] + " "; pen = true; });
    if (dpath) svg += `<path d="${dpath}" fill="none" stroke="${opts.lineColor || "var(--ink)"}" stroke-width="2"/>` + pts.filter(Boolean).map((p) => `<circle cx="${p[0]}" cy="${p[1]}" r="2.6" fill="${opts.lineColor || "var(--ink)"}"/>`).join("");
    svg += `<line x1="${padL}" x2="${W - padR}" y1="${Y(0)}" y2="${Y(0)}" stroke="var(--axis)"/>`;
    (opts.markers || []).forEach((m) => { const x = padL + m.i * slot; svg += `<line x1="${x}" x2="${x}" y1="${padT}" y2="${H - padB}" stroke="var(--axis)" stroke-dasharray="4 3"/><text x="${x + 4}" y="${padT + 10}" font-size="10.5" fill="var(--ink2)">${esc(m.label)}</text>`; });
    const leg = keys.map((k) => ({ label: k.label, color: k.color })).concat(opts.lineLabel ? [{ label: opts.lineLabel, color: opts.lineColor || "var(--ink)" }] : []);
    el.innerHTML = `${opts.title ? `<div class="viz-title">${esc(opts.title)}</div>` : ""}<div style="overflow-x:auto"><svg class="viz" viewBox="0 0 ${W} ${H}" style="width:100%;max-width:${W}px;min-width:${Math.min(W, 520)}px">${svg}</svg></div>` + legend(leg);
    bindTips(el);
  }


  // ---- lanes: several charts stacked on one shared year axis (the long-run timeline).
  // lanes: [{title, height, log, yMin, yFmt, series:[{name,color,dash,step,dots,width,points:[{x,y}]}],
  //          bars:[{x,y,color,tip}], pins:[{x,y,n,sev,key,tip}], band:{from,to,label}}]
  // opts: {x0, x1, width, events:[{x,label}], tipFor(x) -> html, onPick(x), picked, padL, padR}
  // A gap in x inside a series breaks the line (missing years are never bridged).
  function lanes(el, lanesIn, opts) {
    opts = opts || {};
    const W = opts.width || 980, padL = opts.padL || 78, padR = opts.padR || 18, gapY = 26, evH = opts.events && opts.events.length ? 42 : 6, axH = 24;
    const x0 = opts.x0, x1 = opts.x1;
    const X = (v) => padL + ((v - x0) / (x1 - x0 || 1)) * (W - padL - padR);
    let top = evH, svg = "";
    const laneBox = [];
    lanesIn.forEach((ln, li) => {
      // legend first: wrapped rows under the title, so it never collides with it
      let legSvg = "", legRows = 0;
      if (ln.legend) {
        let lx = padL; legRows = 1;
        ln.legend.forEach((g) => {
          const w = textW(g.label, 10.5) + 26;
          if (lx + w > W - padR) { lx = padL; legRows++; }
          const ly = top + 14 + legRows * 13;
          legSvg += `<line x1="${lx}" x2="${lx + 14}" y1="${ly - 4}" y2="${ly - 4}" stroke="${g.color}" stroke-width="2.5" ${g.dash ? `stroke-dasharray="${g.dash === true ? "4 3" : g.dash}"` : ""}/><text x="${lx + 18}" y="${ly}" font-size="10.5" fill="var(--ink2)">${esc(g.label)}</text>`;
          lx += w;
        });
      }
      const h = ln.height || 110, y0p = top + 22 + legRows * 13, y1p = y0p + h;
      const vals = (ln.series || []).flatMap((s) => s.points.map((p) => p.y)).concat((ln.bars || []).map((b) => b.y)).filter((v) => v != null && (!ln.log || v > 0));
      let lo = ln.yMin != null ? ln.yMin : Math.min(0, ...vals), hi = ln.yMax != null ? ln.yMax : niceMax(Math.max(...vals, 1e-9) * 1.05);
      let Y, ticks;
      if (ln.log) {
        lo = Math.pow(10, Math.floor(Math.log10(Math.min(...vals)))); hi = Math.pow(10, Math.ceil(Math.log10(Math.max(...vals))));
        const L0 = Math.log10(lo), L1 = Math.log10(hi);
        Y = (v) => y1p - ((Math.log10(v) - L0) / (L1 - L0 || 1)) * h;
        ticks = []; for (let e = L0; e <= L1; e++) ticks.push(Math.pow(10, e));
        if (ticks.length > 5) ticks = ticks.filter((_, i) => i % 2 === (ticks.length - 1) % 2);
      } else {
        Y = (v) => y1p - ((v - lo) / (hi - lo || 1)) * h;
        ticks = [0, 1, 2, 3].map((i) => lo + ((hi - lo) * i) / 3);
      }
      laneBox.push({ top: y0p, bottom: y1p, Y });
      svg += `<text x="${padL}" y="${top + 10}" font-size="12" font-weight="600" fill="var(--ink)">${esc(ln.title)}</text>`;
      if (ln.sub) svg += `<text x="${padL + textW(ln.title, 12) + 10}" y="${top + 10}" font-size="10.5" fill="var(--ink2)">${esc(ln.sub)}</text>`;
      if (ln.band) svg += `<rect x="${X(ln.band.from)}" y="${y0p}" width="${X(ln.band.to) - X(ln.band.from)}" height="${h}" fill="var(--empty)"/><text x="${X(ln.band.from) + 4}" y="${y1p - 4}" font-size="10" fill="var(--ink2)">${esc(ln.band.label || "")}</text>`;
      ticks.forEach((v) => { svg += `<line x1="${padL}" x2="${W - padR}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--grid)"/><text x="${padL - 6}" y="${Y(v) + 4}" text-anchor="end" font-size="10" fill="var(--ink2)" class="tnum">${esc(ln.yFmt ? ln.yFmt(v) : Math.round(v))}</text>`; });
      if (!ln.log && lo < 0) svg += `<line x1="${padL}" x2="${W - padR}" y1="${Y(0)}" y2="${Y(0)}" stroke="var(--axis)"/>`;
      const bw = Math.max(2, ((W - padL - padR) / (x1 - x0)) * 0.7);
      (ln.bars || []).forEach((b) => {
        if (b.y == null) return;
        const yb = Y(Math.max(0, lo)), yv = Y(b.y);
        svg += `<rect x="${X(b.x) - bw / 2}" y="${Math.min(yb, yv)}" width="${bw}" height="${Math.max(1, Math.abs(yb - yv))}" fill="${b.color || "var(--s1)"}" opacity="${b.opacity || 1}"/>`;
      });
      (ln.series || []).forEach((s) => {
        const pts = s.points.filter((p) => p.y != null && (!ln.log || p.y > 0)).sort((a, b) => a.x - b.x);
        let d = "", prev = null;
        pts.forEach((p) => {
          const joined = prev && p.x - prev.x <= (s.maxGap || 1);
          if (!joined) d += `M${X(p.x)} ${Y(p.y)}`;
          else d += s.step ? `H${X(p.x)} V${Y(p.y)}` : `L${X(p.x)} ${Y(p.y)}`;
          prev = p;
        });
        if (s.step && prev) d += `H${X(Math.min(x1, prev.x + 1))}`;
        svg += `<path d="${d}" fill="none" stroke="${s.color}" stroke-width="${s.width || 2}" ${s.dash ? `stroke-dasharray="${s.dash === true ? "5 4" : s.dash}"` : ""} stroke-linejoin="round"/>`;
        // isolated points (no neighbour within maxGap) get a dot so they are not lost
        pts.forEach((p, i) => {
          const lone = !(i > 0 && p.x - pts[i - 1].x <= (s.maxGap || 1)) && !(i < pts.length - 1 && pts[i + 1].x - p.x <= (s.maxGap || 1));
          if (s.dots || lone) svg += `<circle cx="${X(p.x)}" cy="${Y(p.y)}" r="${s.dots ? 2.5 : 3}" fill="${s.color}" stroke="var(--surface)" stroke-width="1"/>`;
        });
      });
      svg += legSvg;
      top = y1p + gapY;
    });
    const H = top - gapY + axH + 8;
    const bottom = H - axH - 4;
    // events: dashed rules through every lane, labels staggered on top
    const rowEnd = [-1e9, -1e9, -1e9];
    (opts.events || []).forEach((e) => {
      const ex = X(e.x), w = textW(e.label, 10);
      let row = rowEnd.findIndex((r) => ex > r + 6); if (row < 0) row = rowEnd.indexOf(Math.min(...rowEnd));
      const right = ex + 3 + w > W - 2;            // flip label to the left of its rule near the right edge
      rowEnd[row] = right ? ex : ex + 3 + w;
      svg += `<line x1="${ex}" x2="${ex}" y1="${12 + row * 11}" y2="${bottom}" stroke="var(--axis)" stroke-dasharray="2 3"/><text x="${right ? ex - 3 : ex + 3}" y="${10 + row * 11}" font-size="10" fill="var(--ink2)" text-anchor="${right ? "end" : "start"}">${esc(e.label)}</text>`;
    });
    // pins drawn last, above lines
    lanesIn.forEach((ln, li) => {
      const bx = laneBox[li];
      const placed = [];
      (ln.pins || []).slice().sort((a, b) => a.x - b.x).forEach((p) => {
        let cy = p.y != null ? bx.Y(p.y) - 16 : bx.top + 8;
        cy = Math.max(bx.top + 2, cy);
        while (placed.some((q) => Math.abs(q.x - X(p.x)) < 18 && Math.abs(q.y - cy) < 18)) cy -= 19;
        placed.push({ x: X(p.x), y: cy });
        const col = { high: "var(--critical)", medium: "var(--serious)", low: "var(--warning)" }[p.sev] || "var(--ink2)";
        svg += `<g class="viz-pin" data-key="${esc(p.key)}" data-tip="${esc(p.tip || "")}"><line x1="${X(p.x)}" x2="${X(p.x)}" y1="${cy + 8}" y2="${p.y != null ? bx.Y(p.y) : cy + 8}" stroke="${col}" stroke-width="1.5"/><circle cx="${X(p.x)}" cy="${cy}" r="8.5" fill="${col}" stroke="var(--surface)" stroke-width="2"/><text x="${X(p.x)}" y="${cy + 3.8}" text-anchor="middle" font-size="10.5" font-weight="700" fill="${p.sev === "low" ? "#3d2c00" : "#fff"}">${esc(p.n)}</text></g>`;
      });
    });
    // year axis
    const step = (x1 - x0) > 40 ? 5 : 1;
    for (let t = Math.ceil(x0 / step) * step; t <= x1; t += step) {
      svg += `<line x1="${X(t)}" x2="${X(t)}" y1="${bottom}" y2="${bottom + 4}" stroke="var(--axis)"/><text x="${X(t)}" y="${bottom + 16}" text-anchor="middle" font-size="10.5" fill="var(--ink2)">${t}</text>`;
    }
    svg += `<line x1="${padL}" x2="${W - padR}" y1="${bottom}" y2="${bottom}" stroke="var(--axis)"/>`;
    const pickX = opts.picked != null ? X(opts.picked) : null;
    const colW = (W - padL - padR) / (x1 - x0);
    svg = (pickX != null ? `<rect x="${pickX - colW / 2}" y="${evH - 4}" width="${colW}" height="${bottom - evH + 4}" fill="var(--accent-weak)" opacity="0.9"/>` : "") + svg;
    svg += `<line class="viz-cross" x1="0" x2="0" y1="${evH}" y2="${bottom}" stroke="var(--ink2)" stroke-width="1" style="display:none;pointer-events:none"/>`;
    svg += `<rect class="viz-hit" x="${padL}" y="${evH}" width="${W - padL - padR}" height="${bottom - evH}" fill="transparent"/>`;
    el.innerHTML = `<svg class="viz viz-lanes" viewBox="0 0 ${W} ${H}" style="width:100%;max-width:${W}px">${svg}</svg>`;
    const svgEl = el.querySelector("svg"), hit = el.querySelector(".viz-hit"), cross = el.querySelector(".viz-cross");
    // keep pins above the hit layer so they can be clicked
    svgEl.querySelectorAll(".viz-pin").forEach((g) => svgEl.appendChild(g));
    const xAt = (e) => { const r = svgEl.getBoundingClientRect(); const sx = ((e.clientX - r.left) / r.width) * W; return Math.max(x0, Math.min(x1, Math.round(x0 + ((sx - padL) / (W - padL - padR)) * (x1 - x0)))); };
    hit.addEventListener("pointermove", (e) => {
      const xv = xAt(e); cross.setAttribute("x1", X(xv)); cross.setAttribute("x2", X(xv)); cross.style.display = "";
      if (opts.tipFor) showTip(opts.tipFor(xv), e);
    });
    hit.addEventListener("pointerleave", () => { cross.style.display = "none"; hideTip(); });
    if (opts.onPick) { hit.style.cursor = "pointer"; hit.addEventListener("click", (e) => opts.onPick(xAt(e))); }
    bindTips(el);
    bindClicks(el, opts.onPin);
  }

  window.Viz = { SERIES, SEQ, segmented, waterfall, heatmap, sankey, line, bars, flow, dumbbell, stack, lanes, niceMax, legend, showTip, hideTip, bindTips, esc };
})();
