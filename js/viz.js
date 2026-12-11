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
    let lastLX = -1e9, row = 0;
    (opts.markers || []).forEach((m) => {
      const lx = X(m.x) + 4; row = lx - lastLX < textW(m.label, 10.5) + 8 ? row + 1 : 0; lastLX = lx;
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

  window.Viz = { SERIES, SEQ, segmented, waterfall, heatmap, sankey, line, bars, legend, showTip, hideTip, bindTips, esc };
})();
