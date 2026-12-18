/* Nidhi-Lex frontend. Vanilla JS, no build step, works from file://. */
(function () {
  "use strict";
  const M = window.SS_META, P = window.SS_PARAMS, R = window.SSRules;
  const $main = document.getElementById("main");
  const tip = document.getElementById("tip");
  const INS = {}; M.instruments.forEach((i) => (INS[i.id] = i));
  const CASE = {}; M.cases.forEach((c) => (CASE[c.id] = c));
  const CONF = {}; M.conflicts.forEach((c) => (CONF[c.id] = c));
  // Findings are framed as clarifications for the divisions, never as audit indictments (decision of 17.12.2026).
  // Two tracks: drafting & implementation clarifications, and pre-audit / litigation risk checks. IDs (cf_*) and routes are unchanged.
  const RISK_TYPES = ["judicial_split", "judicial_uncertainty", "data_quality"];
  const TRACK = { clar: "Drafting & implementation clarification", risk: "Pre-audit / litigation risk check" };
  const trackOf = (t) => (RISK_TYPES.includes(t) ? "risk" : "clar");
  const TYPE_LABEL = { drift: "Figure or reference to update", drafting_gap: "Drafting clarification", transition_gap: "Transition clarification",
    interpretive_ambiguity: "Reading to settle", superseded_guidance: "Guidance to refresh", judicial_split: "Courts read it differently",
    judicial_uncertainty: "Judicial view pending", data_quality: "Source record to reconcile" };
  const typeLabel = (t) => TYPE_LABEL[t] || t.replace(/_/g, " ");
  const CLINK = {}; M.circular_links.forEach((c) => (CLINK[c.circular] = c));
  const SRC = {}; M.sources.forEach((s) => (SRC[s.id] = s));
  let CIRCS = null, CIRC = {};

  // ------------------------------------------------------------------ utils
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const rs = (paise) => (paise == null ? "" : "₹" + (paise / 100).toLocaleString("en-IN", { maximumFractionDigits: 2 }));
  const fmtDate = (d) => { if (!d) return ""; const [y, m, dd] = d.split("-"); return dd ? dd + "." + m + "." + y : m ? m + "." + y : y; };
  function loadScript(src) {
    return new Promise((res, rej) => { const s = document.createElement("script"); s.src = src; s.onload = res; s.onerror = rej; document.head.appendChild(s); });
  }
  async function loadIns(id) {
    const v = "SS_INS_" + id;
    if (!window[v]) await loadScript("data/ins/" + id + ".js");
    return window[v];
  }
  async function loadCircs() {
    if (!CIRCS) { await loadScript("data/circulars.js"); CIRCS = window.SS_CIRCULARS; CIRCS.forEach((c) => (CIRC[c.id] = c)); }
    return CIRCS;
  }
  function provParts(ref) { const p = ref.split("__"); return { ins: p[0], eid: p[1], loc: p.slice(2).join(" ") }; }
  function provLabel(ref) {
    const { ins, eid, loc } = provParts(ref);
    const base = ins + "__" + eid;
    let l = M.prov_head[base] || base;
    if (loc) l += " [" + loc.replace(/_/g, " ") + "]";
    return l;
  }
  function refLink(ref, short) {
    if (!ref) return "";
    // "coss_2020__sec_2 (cl. 88, first proviso)": link the provision, keep the pinpoint as text
    if (/\s/.test(ref.trim())) { const [h, ...t] = ref.trim().split(/\s+/); return refLink(h, short) + " " + esc(t.join(" ")); }
    if (ref.startsWith("case:")) { const c = CASE[ref.slice(5)]; return `<a href="#/case/${esc(ref.slice(5))}">${esc(c ? (short ? c.title.split(" v. ")[0] + " (" + c.date.slice(0, 4) + ")" : c.title) : ref)}</a>`; }
    if (ref.startsWith("circular:")) { const id = ref.slice(9); const cl = CLINK[id]; return `<a href="#/circular/${esc(id)}">Circular ${esc(cl && cl.actual_date ? fmtDate(cl.actual_date) : id.slice(5, 15))}</a>`; }
    if (ref.startsWith("notification:")) { const i = INS[ref.slice(13)]; return `<a href="#/sources">${esc(i ? i.short : ref)}</a>`; }
    if (ref.startsWith("cf_")) return `<a href="#/conflict/${esc(ref)}">${esc((CONF[ref] || {}).title || ref)}</a>`;
    if (CASE[ref]) return refLink("case:" + ref, short);
    if (SRC[ref]) return `<a href="#/source/${esc(ref)}" title="${esc(SRC[ref].title)}">${esc(ref)}</a>`;
    const { ins, eid } = provParts(ref);
    if (INS[ins] && eid) return `<a href="#/p/${esc(ins + "__" + eid)}">${esc(short ? (INS[ins].short + " " + eid.replace("sec_", "s.").replace("para_", "para ").replace("annex_", "Annex ")) : provLabel(ref))}</a>`;
    if (INS[ref]) return `<a href="#/i/${esc(ref)}">${esc(INS[ref].short)}</a>`;
    return esc(ref);
  }
  const chip = (t, cls) => `<span class="chip ${cls || ""}">${esc(t)}</span>`;
  const statusChip = (s) => chip(s, { suspected: "warn", confirmed: "bad", resolved: "ok", rejected: "", verified: "ok", to_verify: "warn", primary_text: "ok", primary_recital: "info", secondary: "warn", ai_read: "info", human: "ok", good_law: "ok", doubted: "warn", referred_to_larger_bench: "warn", conflicting_hc: "bad", superseded_text: "" }[s] || "");
  tip.show = (html, e) => { tip.innerHTML = html; tip.style.display = "block"; tip.style.left = Math.min(e.clientX + 12, window.innerWidth - 380) + "px"; tip.style.top = e.clientY + 14 + "px"; };
  tip.hide = () => (tip.style.display = "none");
  const edgesTo = (ref) => M.edges.filter((e) => e.to === ref || e.to.startsWith(ref + "__"));
  const edgesFrom = (ref) => M.edges.filter((e) => e.from === ref || e.from.startsWith(ref + "__"));

  // ------------------------------------------------------------------ router
  const routes = {};
  function route() {
    const h = location.hash.replace(/^#\/?/, "");
    const [name, ...rest] = h.split("/");
    const full = name + (rest[0] ? "/" + rest[0] : "");
    document.querySelectorAll("nav.side a").forEach((a) => a.classList.toggle("on", a.dataset.r === (name || "") || a.dataset.r === full || (name === "fin" && !rest[0] && a.dataset.r === "fin/flow") || (name === "p" && a.dataset.r === "instruments") || (name === "i" && a.dataset.r === "instruments") || (name === "case" && a.dataset.r === "cases") || (name === "conflict" && a.dataset.r === "conflicts") || (name === "findings" && a.dataset.r === "findings") || (name === "circular" && a.dataset.r === "circulars") || (name === "circs" && a.dataset.r === "circs")));
    { const on = document.querySelector("nav.side a.on .lb"), tb = document.getElementById("tbtitle"); if (tb) tb.textContent = on ? "· " + on.textContent : ""; }
    const fn = routes[name || ""] || routes[""];
    tip.hide();
    Promise.resolve(fn(decodeURIComponent(rest.join("/")))).then(() => window.scrollTo(0, 0)).catch((e) => { $main.innerHTML = `<div class="card">Error: ${esc(e.message || e)}</div>`; console.error(e); });
  }
  window.addEventListener("hashchange", route);
  // Knowledge release stamp (tools/kis.py site writes data/release.js): every page says which sealed release it shows.
  if (window.SS_RELEASE && document.getElementById("relstamp")) document.getElementById("relstamp").textContent = ` Knowledge release ${window.SS_RELEASE.id} (seal ${window.SS_RELEASE.seal}).`;

  // ------------------------------------------------------------------ overview
  // ================= Overview: "How the EPF law is wired" =================
  routes[""] = function () {
    const E = M.edges, CK = M.checks;
    const xr = E.filter((e) => e.rel === "refers_to").length;
    const lin = E.filter((e) => e.rel === "maps_to" && e.status === "curated").length;
    const sug = E.filter((e) => e.rel === "maps_to" && e.status !== "curated").length;
    const conf = M.conflicts.filter((c) => c.status === "confirmed").length;
    const high = M.conflicts.filter((c) => c.severity === "high");
    const fl = transitionFlows();
    const STEPS = [
          { f: 'all', h: "The whole system", p: `Every tick on the ring is a provision. The 1952-era law is on the left, the Code and the 2026 Schemes on the right. Tick length shows how often a provision is cited by the others. Hover over any tick to light up everything it connects to.` },
          { f: 'node:epf_act_1952__sec_17', h: "The most-cited section of the 1952 Act", p: `Section 17, exemptions, is referred to from 25 other provisions. Exempted establishments run their own trusts, so nearly every duty in the Act and Schemes needs a carve-out that points back here.` },
          { f: 'node:coss_2020__sec_2', h: "One definition, many dependants", p: `Section 2 of the Code holds "wages" (2(88)) and the wage ceiling. Every contribution, pension and EDLI rule in the 2026 Schemes leans on it, so a change to the 50% add-back moves all of them.` },
          { f: 'rel:maps_to', h: "Old law to new", p: `Blue threads are curated mappings from a 1952-era provision to its successor; green are similarity suggestions not yet reviewed. Ticks with no thread across have no clear successor.` },
          { f: 'kind:case', h: "Where the courts stepped in", p: `Judgments sit inside the ring, beside the provisions they interpret. Most cluster on coverage and who is an employee, on clubbing of establishments, on damages and recovery, and on wages.` },
          { f: 'kind:conflict', h: "Where the text needs a clarification", p: `Red marks are points to clarify: a cross-reference to the wrong sub-paragraph, a Table that leaves exactly two months uncovered, a ceiling hard-coded in one Scheme and notified in another.` },
          { f: 'kind:catala', h: "Rules that run", p: `Purple nodes are Catala scopes. Each implements specific paragraphs and is tested against hand-worked cases in CI. Click one to see the text, its Akoma Ntoso markup and the Catala side by side.` }
        ];
    $main.innerHTML = `
      <header class="w-head">
        <div class="w-kicker">Nidhi-Lex · EPFO schemes, 1952 → Code on Social Security</div>
        <h1 class="w-title">How the EPF law is wired</h1>
        <p class="w-sub">${Object.keys(M.prov_head).length} provisions across eight instruments, marked up in <b>Akoma Ntoso</b> so every cross-reference is a link, and the money rules written in <b>Catala</b> so they can be run and tested.</p>
        <div class="layers">
          <div class="layer l-text"><span class="lk">Text</span><b>${Object.keys(M.prov_head).length}</b> provisions<br><span>8 instruments in Akoma Ntoso 3.0, all valid against the OASIS schema</span></div>
          <div class="layer l-link"><span class="lk">Links</span><b>${xr}</b> cross-references<br><span>${lin} curated old → new mappings, ${sug} suggested, ${M.cases.length} judgments</span></div>
          <div class="layer l-rule"><span class="lk">Rules</span><b>${M.catala.length}</b> Catala scopes<br><span>${CK.catala_golden} worked cases run in Catala on every push</span></div>
          <a class="layer l-find" href="#/findings"><span class="lk">Findings →</span><b>${M.conflicts.length}</b> clarifications and risk checks<br><span>${high.length} high severity, ${conf} confirmed, the rest awaiting review</span></a>
        </div>
      </header>

      <section class="wiring" id="wiring">
        <div class="stage">
          <div class="stage-bar">
            <div class="chips" id="wlayers"></div>
            <input id="wsearch" type="search" placeholder="Find a provision, e.g. 7A, para 23, wages">
          </div>
          <div class="stage-canvas"><canvas id="wcv"></canvas>
            <div class="w-story" id="wstory">
              <div class="w-cards">${STEPS.map((x, i) => `<div class="step${i ? "" : " on"}" data-i="${i}" data-focus="${x.f}"><div class="sn">${String(i + 1).padStart(2, "0")} <span>of ${String(STEPS.length).padStart(2, "0")}</span></div><h3>${x.h}</h3><p>${x.p}</p></div>`).join("")}</div>
              <div class="w-nav"><button class="w-arrow" id="wprev" aria-label="Previous step">‹</button>
                <div class="w-dots">${STEPS.map((x, i) => `<button data-i="${i}" class="${i ? "" : "on"}" aria-label="Step ${i + 1}: ${esc(x.h)}" title="${esc(x.h)}"></button>`).join("")}</div>
                <button class="w-arrow" id="wnext" aria-label="Next step">›</button></div>
              <div class="w-hint">Scroll down to step through the story, or use the arrows</div>
            </div>
            <div class="wpanel" id="wpanel"></div>
          </div>
        </div>
        <div class="w-trig" aria-hidden="true">${STEPS.slice(1).map((x, i) => `<div data-i="${i + 1}"></div>`).join("")}<div class="w-tail"></div></div>
      </section>

      <section class="tri" id="tri">
        <div class="w-kicker">One provision, three layers</div>
        <h2 class="w-h2">From the Gazette text to a rule a computer can run</h2>
        <p class="w-sub">Each column is generated from the one before it. The text is parsed into Akoma Ntoso, where its structure, amendment history and cross-references become machine-readable. The Catala restates the operative rule beside the words it implements, and CI runs it against the same worked cases as the calculator.</p>
        <div class="chips" id="trisel"></div>
        <div class="tri-cols">
          <div class="tc"><div class="tc-h t-text">1 · Official text</div><div class="tc-b statute" id="tri-text"></div></div>
          <div class="tc"><div class="tc-h t-akn">2 · Akoma Ntoso 3.0</div><pre class="tc-b code" id="tri-akn"></pre></div>
          <div class="tc"><div class="tc-h t-cat">3 · Catala</div><pre class="tc-b code" id="tri-cat"></pre></div>
        </div>
        <div class="tri-foot" id="tri-foot"></div>
      </section>

      <section class="w-sec">
        <div class="w-kicker">The transition</div>
        <h2 class="w-h2">Where the 1952-era law went</h2>
        <div class="chart-card" id="flow"></div>
        <h2 class="w-h2">The spine: 1951 to 2026</h2>
        <div class="legend"><span><i style="background:var(--act)"></i>Act / Code</span><span><i style="background:var(--scheme)"></i>Scheme</span><span><i style="background:var(--notif)"></i>Notification / Rules</span><span><i style="background:var(--judg)"></i>Judgment</span><span><i style="background:var(--circ)"></i>Circular (read)</span></div>
        <div class="timeline-wrap" id="tl"></div>
      </section>
      <section class="w-sec">
        <div class="w-kicker">Findings</div>
        <h2 class="w-h2">High-severity findings <a class="small" style="font-weight:500;letter-spacing:0" href="#/findings">Explore all ${M.conflicts.length} clarifications →</a></h2>
        ${high.map(conflictCard).join("")}
      </section>`;
    const W = drawWiring(document.getElementById("wcv"), { panel: document.getElementById("wpanel"), story: document.getElementById("wstory"), layers: document.getElementById("wlayers"), search: document.getElementById("wsearch"),
      onCatala: (scope) => { triShow(scope); document.getElementById("tri").scrollIntoView({ behavior: "smooth" }); } });
    // scroll story: the stage stays put while invisible triggers pass the middle of the screen
    const sec = document.getElementById("wiring"), cards = [...sec.querySelectorAll(".step")], dots = [...sec.querySelectorAll(".w-dots button")], trig = [...sec.querySelectorAll(".w-trig > div[data-i]")];
    const narrow = () => window.matchMedia("(max-width: 1100px)").matches;
    let cur = -1;
    const go = (i) => {
      i = Math.max(0, Math.min(STEPS.length - 1, i));
      if (i === cur) return; cur = i;
      cards.forEach((c, k) => { c.classList.toggle("on", k === i); c.classList.toggle("past", k < i); });
      dots.forEach((d, k) => d.classList.toggle("on", k === i));
      W.focus(STEPS[i].f);
    };
    const jump = (i) => {
      i = Math.max(0, Math.min(STEPS.length - 1, i));
      if (narrow()) return go(i);
      const y = i === 0 ? sec.getBoundingClientRect().top + window.scrollY - 8 : trig[i - 1].getBoundingClientRect().top + window.scrollY - window.innerHeight * 0.5 + 6;
      window.scrollTo({ top: y, behavior: "smooth" });
    };
    let ticking = false;
    const onScroll = () => {
      if (!sec.isConnected) return window.removeEventListener("scroll", onScroll);
      if (ticking || narrow()) return; ticking = true;
      requestAnimationFrame(() => { ticking = false; const mid = window.innerHeight * 0.5; go(trig.filter((t) => t.getBoundingClientRect().top < mid).length); });
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    dots.forEach((d) => (d.onclick = () => jump(+d.dataset.i)));
    document.getElementById("wprev").onclick = () => jump(cur - 1);
    document.getElementById("wnext").onclick = () => jump(cur + 1);
    go(0);
    triInit();
    Viz.sankey(document.getElementById("flow"), fl.left, fl.right, fl.links, {
      title: "Each provision of the four 1952-era instruments, traced to its successor", leftTitle: "1952-era instruments (provisions)", rightTitle: "Code / 2026 instruments", height: 400,
      legend: [{ label: "Curated mapping (reviewed)", color: "var(--s1)" }, { label: "Similarity suggestion (unreviewed)", color: "var(--s3)" }, { label: "No clear successor", color: "var(--axis)" }],
      onClick: (k) => { if (k) location.hash = "#/" + k; } });
    drawTimeline(document.getElementById("tl"));
  };

  // ---------- the wiring (radial provision network on canvas) ----------
  const LEFT = ["epf_act_1952", "epf_scheme_1952", "eps_1995", "edli_1976"], RIGHT = ["coss_2020", "epf_scheme_2026", "eps_2026", "edli_2026"];
  const LAYERS = [
    { k: "refers_to", label: "Cross-references (AKN)", col: "--ink2" },
    { k: "maps_to", label: "Old → new", col: "--s1" },
    { k: "case", label: "Judgments", col: "--s4" },
    { k: "conflict", label: "Clarifications", col: "--critical" },
    { k: "catala", label: "Catala rules", col: "--s7" },
  ];
  function drawWiring(cv, opts) {
    const css = getComputedStyle(document.documentElement), C = (v) => css.getPropertyValue(v).trim();
    const insOf = (id) => id.split("__")[0];
    const insShort = Object.fromEntries(M.instruments.map((i) => [i.id, i.short]));
    // provisions in document order per instrument
    const byIns = {}; Object.keys(M.prov_head).forEach((id) => { const k = insOf(id); (byIns[k] = byIns[k] || []).push(id); });
    const nodes = new Map();
    const deg = {}; M.edges.forEach((e) => { if (e.rel === "refers_to") deg[e.to] = (deg[e.to] || 0) + 1; });
    const place = (list, dir) => {
      const tot = list.reduce((a, k) => a + (byIns[k] || []).length, 0), gapA = 0.05, span = Math.PI - 0.12 - gapA * (list.length - 1);
      let a = 0.06;
      list.forEach((k) => {
        const ids = byIns[k] || [], seg = (ids.length / tot) * span, a0 = a;
        ids.forEach((id, i) => { const t = a + (i + 0.5) / ids.length * seg; nodes.set(id, { id, kind: "prov", ins: k, ang: -Math.PI / 2 + dir * t, deg: deg[id] || 0, label: M.prov_head[id] }); });
        arcs.push({ ins: k, a0: -Math.PI / 2 + dir * a0, a1: -Math.PI / 2 + dir * (a0 + seg) });
        a += seg + gapA;
      });
    };
    const arcs = []; place(LEFT, -1); place(RIGHT, 1);
    // inner nodes: judgments, conflicts, catala scopes, placed at the mean angle of their targets
    const inner = (kind, id, label, targets, rf) => {
      const ts = targets.filter((t) => nodes.has(t)); if (!ts.length) return;
      let x = 0, y = 0; ts.forEach((t) => { x += Math.cos(nodes.get(t).ang); y += Math.sin(nodes.get(t).ang); });
      nodes.set(id, { id, kind, ang: Math.atan2(y, x), rf, label });
    };
    const tgts = (from) => M.edges.filter((e) => e.from === from).map((e) => e.to);
    M.cases.forEach((c) => inner("case", "case:" + c.id, c.title, tgts("case:" + c.id), 0.62));
    M.conflicts.forEach((c) => inner("conflict", "conflict:" + c.id, c.title, tgts("conflict:" + c.id), 0.42));
    M.catala.forEach((c) => inner("catala", "catala:" + c.scope, "Catala scope " + c.scope + ": " + c.note, c.implements, 0.78));
    // spread inner nodes of one ring apart
    ["case", "conflict", "catala"].forEach((k) => {
      const ns = [...nodes.values()].filter((n) => n.kind === k).sort((a, b) => a.ang - b.ang), minA = k === "catala" ? 0.42 : 0.13;
      for (let it = 0; it < 30; it++) for (let i = 1; i < ns.length; i++) { const d = ns[i].ang - ns[i - 1].ang; if (d < minA) { ns[i - 1].ang -= (minA - d) / 2; ns[i].ang += (minA - d) / 2; } }
    });
    // edges
    const edges = [];
    M.edges.forEach((e) => {
      if (!nodes.has(e.from) || !nodes.has(e.to)) return;
      const fk = nodes.get(e.from).kind;
      const layer = e.rel === "refers_to" ? "refers_to" : e.rel === "maps_to" ? "maps_to" : fk === "prov" ? null : fk;
      if (!layer) return;
      edges.push({ a: e.from, b: e.to, layer, sugg: e.rel === "maps_to" && e.status !== "curated", rel: e.rel });
    });
    const adj = new Map(); edges.forEach((e, i) => { [e.a, e.b].forEach((n) => { if (!adj.has(n)) adj.set(n, []); adj.get(n).push(i); }); });
    const on = new Set(LAYERS.map((l) => l.k));
    let hover = null, pinned = null, focus = "all", searchSet = null;

    // geometry
    const dpr = window.devicePixelRatio || 1; let Wd, Ht, cx, cy, R;
    const size = () => {
      const narrowV = window.matchMedia("(max-width: 1100px)").matches, story = opts.story && opts.story.isConnected ? opts.story : null;
      Wd = cv.parentElement.clientWidth; Ht = (cv.parentElement.clientHeight || 640) - (story && narrowV ? story.offsetHeight : 0);
      cv.width = Wd * dpr; cv.height = Ht * dpr; cv.style.width = Wd + "px"; cv.style.height = Ht + "px";
      const sl = story && !narrowV ? 346 : 0, pr = Wd - sl > 1000 ? 300 : 0; opts.panel.classList.toggle("float", !pr);
      cx = sl + (Wd - sl - pr) / 2; cy = Ht / 2 + 12; R = Math.max(120, Math.min((Wd - sl - pr) / 2 - 150, Ht / 2 - 60));
    };
    const pos = (n, r) => { const rr = n.kind === "prov" ? (r || R) : R * n.rf; return [cx + Math.cos(n.ang) * rr, cy + Math.sin(n.ang) * rr]; };
    const ctx = cv.getContext("2d");
    const col = { refers_to: C("--ink2"), maps_to: C("--s1"), sugg: C("--s3"), case: C("--s4"), conflict: C("--critical"), catala: C("--s7") };
    const insCol = (k) => (LEFT.includes(k) ? C("--ink") : C("--ink"));

    // what is lit
    const litOf = () => {
      const center = pinned || hover;
      if (center) {
        const e1 = new Set(adj.get(center) || []), n1 = new Set([center]);
        e1.forEach((i) => { n1.add(edges[i].a); n1.add(edges[i].b); });
        const e2 = new Set(); n1.forEach((n) => (adj.get(n) || []).forEach((i) => { if (!e1.has(i)) e2.add(i); }));
        return { e1, e2, n1, center };
      }
      if (searchSet && searchSet.size === 1) { const id = [...searchSet][0]; const e1 = new Set(adj.get(id) || []), n1 = new Set([id]); e1.forEach((i) => { n1.add(edges[i].a); n1.add(edges[i].b); }); return { e1, e2: new Set(), n1, center: id }; }
      if (searchSet) return { e1: new Set([...searchSet].flatMap((n) => adj.get(n) || [])), e2: new Set(), n1: searchSet };
      if (focus.startsWith("node:")) { const id = focus.slice(5); const e1 = new Set(adj.get(id) || []), n1 = new Set([id]); e1.forEach((i) => { n1.add(edges[i].a); n1.add(edges[i].b); }); return { e1, e2: new Set(), n1, center: id }; }
      if (focus.startsWith("rel:") || focus.startsWith("kind:")) {
        const k = focus.split(":")[1], e1 = new Set(), n1 = new Set();
        edges.forEach((e, i) => { if (e.layer === k) { e1.add(i); n1.add(e.a); n1.add(e.b); } });
        return { e1, e2: new Set(), n1 };
      }
      return null;
    };
    const curve = (e) => {
      const A = nodes.get(e.a), B = nodes.get(e.b), [x1, y1] = pos(A), [x2, y2] = pos(B);
      let k = 0.25;
      if (A.kind === "prov" && B.kind === "prov") { let d = Math.abs(A.ang - B.ang); if (d > Math.PI) d = 2 * Math.PI - d; k = 0.95 - 0.8 * (d / Math.PI); }
      else k = 0.85;
      const mx = cx + ((x1 + x2) / 2 - cx) * k, my = cy + ((y1 + y2) / 2 - cy) * k;
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.quadraticCurveTo(mx, my, x2, y2);
    };
    // Drawing is animated: each change of focus (a story step, a hover, a layer) sets target opacities and widths,
    // and every frame moves the drawn values a share of the way there. The ring draws itself in on first view.
    const NA = [...nodes.values()], eA = new Float32Array(edges.length), eB = new Float32Array(edges.length),
      wA = new Float32Array(edges.length).fill(0.8), wB = new Float32Array(edges.length), nA = new Float32Array(NA.length), nB = new Float32Array(NA.length);
    let curL = null, raf = 0, last = 0, tau = 200, intro = 0;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) intro = 1;
    const targets = (L) => {
      edges.forEach((e, i) => {
        const lit1 = L && L.e1.has(i), lit2 = L && L.e2.has(i);
        let a = e.layer === "refers_to" ? 0.16 : e.sugg ? 0.16 : 0.45;
        if (L) a = lit1 ? 0.95 : lit2 ? 0.22 : 0.035;
        eB[i] = on.has(e.layer) ? a : 0; wB[i] = lit1 ? 1.9 : e.layer === "refers_to" ? 0.7 : 1.1;
      });
      NA.forEach((n, i) => { const lit = L && L.n1.has(n.id); nB[i] = n.kind === "prov" ? (!L ? 0.85 : lit ? 1 : 0.18) : !on.has(n.kind) ? 0 : !L || lit ? 1 : 0.2; });
    };
    const ease = (t) => 1 - Math.pow(1 - Math.max(0, Math.min(1, t)), 3);
    const paint = () => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, Wd, Ht);
      const L = curL, eIn = ease((intro - 0.35) / 0.65);
      // edges
      edges.forEach((e, i) => {
        const a = eA[i] * eIn; if (a < 0.004) return;
        ctx.globalAlpha = a; ctx.strokeStyle = e.sugg ? col.sugg : col[e.layer]; ctx.lineWidth = wA[i];
        curve(e); ctx.stroke();
      });
      ctx.globalAlpha = 1;
      // instrument arcs + labels
      const aIn = ease(intro / 0.5);
      arcs.forEach((a) => {
        const lo = Math.min(a.a0, a.a1), hi = Math.max(a.a0, a.a1);
        ctx.globalAlpha = aIn; ctx.strokeStyle = C("--line"); ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(cx, cy, R + 34, lo, lo + (hi - lo) * aIn); ctx.stroke();
        const m = (a.a0 + a.a1) / 2, lx = cx + Math.cos(m) * (R + 46), ly = cy + Math.sin(m) * (R + 46);
        ctx.fillStyle = C("--ink"); ctx.font = "600 12px " + C("--sans"); ctx.textAlign = Math.cos(m) < -0.15 ? "right" : Math.cos(m) > 0.15 ? "left" : "center"; ctx.textBaseline = "middle";
        ctx.fillText(insShort[a.ins] || a.ins, lx, ly);
        ctx.fillStyle = C("--ink2"); ctx.font = "11px " + C("--sans"); ctx.fillText((byIns[a.ins] || []).length + " provisions", lx, ly + 14);
      });
      ctx.globalAlpha = 1;
      ctx.fillStyle = C("--ink2"); ctx.font = "600 11px " + C("--sans");
      ctx.textAlign = "right"; ctx.fillText("◀ 1952-ERA LAW", cx - 14, 18); ctx.textAlign = "left"; ctx.fillText("CODE AND 2026 SCHEMES ▶", cx + 14, 18);
      // provision ticks: on first view they grow in from the top of the ring, round each side
      NA.forEach((n, i) => {
        if (n.kind !== "prov") return;
        let d = Math.abs(n.ang + Math.PI / 2); if (d > Math.PI) d = 2 * Math.PI - d;
        const g = ease(intro * 1.8 - (d / Math.PI) * 0.8); if (g <= 0) return;
        const lit = L && L.n1.has(n.id), len = (5 + Math.sqrt(n.deg) * 4.5) * g;
        const [x1, y1] = pos(n, R + 2), [x2, y2] = pos(n, R + 2 + len);
        ctx.globalAlpha = nA[i];
        ctx.strokeStyle = lit && n.id === (L && L.center) ? C("--s8") : C("--ink"); ctx.lineWidth = lit ? 2.2 : 1.3;
        ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
      });
      // a halo on the provision a story step is about
      if (L && L.center && nodes.get(L.center).kind === "prov") {
        const n = nodes.get(L.center), [hx, hy] = pos(n, R + 2 + (5 + Math.sqrt(n.deg) * 4.5) / 2);
        ctx.globalAlpha = 0.18; ctx.fillStyle = C("--s8"); ctx.beginPath(); ctx.arc(hx, hy, 16, 0, 2 * Math.PI); ctx.fill();
        ctx.globalAlpha = 1; ctx.strokeStyle = C("--s8"); ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(hx, hy, 16, 0, 2 * Math.PI); ctx.stroke();
      }
      // inner nodes
      const nIn = ease((intro - 0.55) / 0.45);
      NA.forEach((n, i) => {
        if (n.kind === "prov") return;
        const al = nA[i] * nIn; if (al < 0.01) return;
        const [x, y] = pos(n), lit = L && L.n1.has(n.id), sc = 0.4 + 0.6 * nIn;
        ctx.globalAlpha = al;
        ctx.fillStyle = col[n.kind]; ctx.strokeStyle = C("--surface"); ctx.lineWidth = 2;
        ctx.beginPath();
        if (n.kind === "conflict") { const r = 6 * sc; ctx.moveTo(x, y - r); ctx.lineTo(x + r, y); ctx.lineTo(x, y + r); ctx.lineTo(x - r, y); ctx.closePath(); }
        else if (n.kind === "catala") { const r = 7 * sc; ctx.roundRect ? ctx.roundRect(x - r, y - r, 2 * r, 2 * r, 3) : ctx.rect(x - r, y - r, 2 * r, 2 * r); }
        else ctx.arc(x, y, 5.5 * sc, 0, 2 * Math.PI);
        ctx.fill(); ctx.stroke();
        if (n.kind === "catala" && (!L || lit)) { ctx.fillStyle = C("--ink"); ctx.font = "600 11px " + C("--mono"); const lx = x + Math.cos(n.ang) * 4, below = Math.sin(n.ang) > -0.2; ctx.textAlign = Math.cos(n.ang) > 0.3 ? "right" : Math.cos(n.ang) < -0.3 ? "left" : "center"; ctx.fillText(n.id.slice(7), Math.cos(n.ang) > 0.3 ? x - 10 : Math.cos(n.ang) < -0.3 ? x + 10 : lx, below ? y - 11 : y + 18); }
      });
      ctx.globalAlpha = 1;
    };
    const frame = (t) => {
      const dt = Math.max(1, t - last); last = t;
      const k = reduce ? 1 : 1 - Math.exp(-dt / tau);
      let moving = false;
      for (let i = 0; i < eA.length; i++) { const d = eB[i] - eA[i]; if (Math.abs(d) > 0.002) { eA[i] += d * k; moving = true; } else eA[i] = eB[i]; wA[i] += (wB[i] - wA[i]) * k; }
      for (let i = 0; i < nA.length; i++) { const d = nB[i] - nA[i]; if (Math.abs(d) > 0.002) { nA[i] += d * k; moving = true; } else nA[i] = nB[i]; }
      if (intro < 1) { intro = Math.min(1, intro + dt / 1600); moving = true; }
      paint();
      raf = moving && cv.isConnected ? requestAnimationFrame(frame) : 0;
    };
    // fast: a hover answers at once; a story step or a layer change eases over about half a second
    const draw = (fast) => {
      curL = litOf(); targets(curL); tau = fast ? 45 : 170;
      if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); }
      panel(curL);
    };
    // hit testing
    const hit = (mx, my) => {
      let best = null, bd = 1e9;
      nodes.forEach((n) => {
        if (n.kind !== "prov" && !on.has(n.kind)) return;
        let d;
        if (n.kind === "prov") {
          const r = Math.hypot(mx - cx, my - cy); if (r < R - 14 || r > R + 40) return;
          let da = Math.abs(Math.atan2(my - cy, mx - cx) - n.ang); if (da > Math.PI) da = 2 * Math.PI - da; d = da * R;
        } else { const [x, y] = pos(n); d = Math.hypot(mx - x, my - y) - 4; }
        if (d < bd) { bd = d; best = n; }
      });
      return bd < 9 ? best : null;
    };
    const name = (id) => { const n = nodes.get(id); return n ? n.label : id; };
    const relWord = { refers_to: "refers to", maps_to: "maps to", interprets: "interprets", concerns: "concerns", implements: "implements", strikes_down: "strikes down", applies: "applies", reads_down: "reads down", upholds: "upholds", implemented_by: "implemented by" };
    function panel(L) {
      const p = opts.panel, id = L && L.center;
      if (!id) { p.innerHTML = `<div class="wp-hint">Hover over a tick or node to light up its connections. Click to pin; click again to open.</div>`; return; }
      const n = nodes.get(id), out = [], inn = [];
      (adj.get(id) || []).forEach((i) => { const e = edges[i]; if (!on.has(e.layer)) return; (e.a === id ? out : inn).push(e); });
      const li = (e, other) => `<li data-id="${esc(other)}"><span class="rel">${esc(relWord[e.rel] || e.rel)}${e.sugg ? " (suggested)" : ""}</span> ${esc(name(other))}</li>`;
      const eid = n.kind === "prov" ? id.split("__")[1] : null;
      p.innerHTML = `<div class="wp-kind">${n.kind === "prov" ? esc(insShort[n.ins]) : n.kind}</div><div class="wp-title">${esc(n.label)}</div>
        ${eid ? `<div class="eid">${esc(M.instruments.find((i) => i.id === n.ins)?.frbr_work || "")}/~${esc(eid)}</div>` : ""}
        ${out.length ? `<div class="wp-sec">Points to (${out.length})</div><ul>${out.slice(0, 8).map((e) => li(e, e.b)).join("")}${out.length > 8 ? `<li class="more">and ${out.length - 8} more</li>` : ""}</ul>` : ""}
        ${inn.length ? `<div class="wp-sec">Pointed at by (${inn.length})</div><ul>${inn.slice(0, 8).map((e) => li(e, e.a)).join("")}${inn.length > 8 ? `<li class="more">and ${inn.length - 8} more</li>` : ""}</ul>` : ""}
        ${pinned ? `<div class="wp-pin">Pinned · click again to open · Esc to release</div>` : ""}`;
      p.querySelectorAll("li[data-id]").forEach((x) => { x.onmouseenter = () => { hover = x.dataset.id; pinned = null; draw(true); }; });
    }
    const open = (n) => {
      if (n.kind === "prov") location.hash = "#/p/" + n.id;
      else if (n.kind === "case") location.hash = "#/case/" + n.id.slice(5);
      else if (n.kind === "conflict") location.hash = "#/conflict/" + n.id.slice(9);
      else if (n.kind === "catala" && opts.onCatala) opts.onCatala(n.id.slice(7));
    };
    cv.addEventListener("mousemove", (ev) => {
      const r = cv.getBoundingClientRect(), n = hit(ev.clientX - r.left, ev.clientY - r.top);
      cv.style.cursor = n ? "pointer" : "default";
      const id = n ? n.id : null;
      if (id !== hover) { hover = id; if (!pinned) draw(true); }
      if (n) Viz.showTip(`<b>${esc(n.label)}</b>`, ev); else Viz.hideTip();
    });
    cv.addEventListener("mouseleave", () => { hover = null; Viz.hideTip(); draw(true); });
    cv.addEventListener("click", (ev) => {
      const r = cv.getBoundingClientRect(), n = hit(ev.clientX - r.left, ev.clientY - r.top);
      if (!n) { pinned = null; draw(); return; }
      if (pinned === n.id) open(n); else { pinned = n.id; draw(); }
    });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && cv.isConnected) { pinned = null; draw(); } });
    // layer chips
    if (opts.layers) {
      opts.layers.innerHTML = LAYERS.map((l) => `<button class="chip on" data-l="${l.k}"><i style="background:var(${l.col})"></i>${l.label}</button>`).join("");
      opts.layers.querySelectorAll(".chip").forEach((b) => (b.onclick = () => { const k = b.dataset.l; on.has(k) ? on.delete(k) : on.add(k); b.classList.toggle("on"); draw(); }));
    }
    if (opts.search) opts.search.addEventListener("input", () => {
      const q = opts.search.value.trim().toLowerCase();
      if (!q) { searchSet = null; draw(); return; }
      const qn = q.replace(/^(s\.|sec(tion)?|para(graph)?)\s*/, "");
      searchSet = new Set([...nodes.values()].filter((n) => {
        const lab = n.label.toLowerCase();
        if (n.kind === "prov") { const num = (lab.match(/(?:s\.|para )([0-9a-z]+):/) || [])[1]; return num === qn || lab.includes(q); }
        return lab.includes(q);
      }).map((n) => n.id));
      draw();
    });
    const ro = new ResizeObserver(() => { if (!cv.isConnected) return ro.disconnect(); size(); paint(); });
    ro.observe(cv.parentElement);
    size(); draw();
    return { focus: (f) => { focus = f || "all"; if (!hover && !pinned) draw(); } };
  }

  // ---------- one provision, three layers ----------
  function triInit() {
    const sel = document.getElementById("trisel");
    sel.innerHTML = M.catala.map((c) => `<button class="chip" data-s="${c.scope}">${esc(c.heading.replace(/:.*/, ""))}</button>`).join("");
    sel.querySelectorAll(".chip").forEach((b) => (b.onclick = () => triShow(b.dataset.s)));
    triShow("Damages");
  }
  function hlXml(s) {
    return esc(s).replace(/(&lt;\/?)([a-zA-Z]+)([^&]*?)(\/?&gt;)/g, (m, a, tag, attrs, z) =>
      `<span class="x-p">${a}</span><span class="x-t">${tag}</span>${attrs.replace(/([a-zA-Z]+)=(&quot;[^&]*?&quot;)/g, '<span class="x-a">$1</span>=<span class="x-v">$2</span>')}<span class="x-p">${z}</span>`);
  }
  function hlCatala(s) {
    const kw = /\b(declaration|scope|input|output|internal|content|definition|equals|if|then|else|match|with|pattern|let|in|and|or|not|round|of|decimal|money|integer|boolean|date|enumeration|structure|list|maximum|sum|exception|label|consequence|rule|under condition)\b/g;
    return esc(s).split("\n").map((ln) => {
      const i = ln.indexOf("#"); const code = i >= 0 ? ln.slice(0, i) : ln, cm = i >= 0 ? `<span class="c-c">${ln.slice(i)}</span>` : "";
      return code.replace(/(\$[0-9,.]+|\|\d{4}-\d\d-\d\d\||\b\d+(?:\.\d+)?%?)/g, '<span class="c-n">$1</span>').replace(kw, '<span class="c-k">$1</span>').replace(/--\s*(\w+)/g, '-- <span class="c-e">$1</span>') + cm;
    }).join("\n");
  }
  function dedent(s) {
    const L = s.split("\n"), ind = Math.min(...L.slice(1).filter((l) => l.trim()).map((l) => l.match(/^ */)[0].length));
    return [L[0], ...L.slice(1).map((l) => l.slice(Math.min(ind, 8)))].join("\n");
  }
  function triShow(scope) {
    const c = M.catala.find((x) => x.scope === scope); if (!c) return;
    document.querySelectorAll("#trisel .chip").forEach((b) => b.classList.toggle("on", b.dataset.s === scope));
    const first = c.implements[0], ins = first.split("__")[0];
    document.getElementById("tri-akn").innerHTML = c.implements.map((t) => c.akn[t] ? hlXml(dedent(c.akn[t])) : "").join("\n\n");
    document.getElementById("tri-cat").innerHTML = hlCatala(c.code);
    const tx = document.getElementById("tri-text");
    tx.innerHTML = `<div class="muted small">Loading…</div>`;
    Promise.all(c.implements.map((t) => loadIns(t.split("__")[0]))).then(() => {
      tx.innerHTML = c.implements.map((t) => {
        const d = window["SS_INS_" + t.split("__")[0]], p = d && d.provisions.find((x) => `${t.split("__")[0]}__${x.eId}` === t);
        return p ? `<h4><a href="#/p/${t}">${esc(M.prov_head[t])}</a></h4>${p.text.map((x) => `<p>${esc(x.replace(/⟨\d+⟩/g, ""))}</p>`).join("")}` : "";
      }).join("");
    });
    document.getElementById("tri-foot").innerHTML = `<b>${esc(c.scope)}</b>: ${esc(c.note)} Implements ${c.implements.map((t) => `<a href="#/p/${t}">${esc(M.prov_head[t].split(":")[0])}</a>`).join(", ")}${c.uses ? `; uses ${c.uses.map((t) => `<a href="#/p/${t}">${esc(M.prov_head[t].split(":")[0])}</a>`).join(", ")}` : ""}. <a href="#/calc/${{ Damages: "damages", EpsPension: "pension", EdliBenefit: "edli", CossWages: "wages", MonthlyContribution: "wages" }[c.scope]}">Run it in the calculator →</a>`;
  }

  function drawTimeline(el) {
    const items = M.timeline.filter((t) => t.date >= "1950");
    const y0 = 1950, y1 = 2027.5, W = 1200, padL = 120, padR = 16;
    const x = (d) => padL + ((+d.slice(0, 4) + (+d.slice(5, 7) - 1) / 12 - y0) / (y1 - y0)) * (W - padL - padR);
    const lanes = { act: 0, scheme: 1, rules: 2, notification: 2, judgment: 3, circular: 4 };
    const names = ["Act / Code", "Schemes", "Notifications", "Judgments", "Circulars"];
    const col = { act: "var(--act)", scheme: "var(--scheme)", notification: "var(--notif)", rules: "var(--notif)", judgment: "var(--judg)", circular: "var(--circ)" };
    const LH = 46, H = 30 + LH * 5 + 24;
    let svg = `<svg class="viz" viewBox="0 0 ${W} ${H}" style="width:100%">`;
    names.forEach((n, i) => { const yy = 30 + i * LH; svg += `<rect x="0" y="${yy}" width="${W}" height="${LH}" fill="${i % 2 ? "var(--bg)" : "var(--panel)"}"/><text x="8" y="${yy + 27}" font-size="12" fill="var(--ink2)">${n}</text>`; });
    for (let yr = 1950; yr <= 2026; yr += 5) { const xx = x(yr + "-01-01"); svg += `<line x1="${xx}" y1="24" x2="${xx}" y2="${H - 20}" stroke="var(--grid)"/><text x="${xx}" y="${H - 6}" font-size="10.5" text-anchor="middle" fill="var(--ink2)">${yr}</text>`; }
    // instrument lifespans
    M.instruments.filter((i) => i.in_force_from && i.family !== "notification").forEach((i) => {
      const lane = lanes[i.family]; const yy = 30 + lane * LH + 30;
      const a = x(i.in_force_from), b = x(i.in_force_to || "2027-06-01");
      svg += `<rect x="${a}" y="${yy}" width="${Math.max(2, b - a)}" height="5" rx="2" fill="${col[i.family]}" opacity=".45"><title>${esc(i.title)} in force ${fmtDate(i.in_force_from)} to ${i.in_force_to ? fmtDate(i.in_force_to) : "date"}</title></rect>`;
    });
    const placed = {};
    items.forEach((t) => {
      const lane = lanes[t.kind] == null ? 2 : lanes[t.kind]; const xx = x(t.date);
      const key = lane + ":" + Math.round(xx / 9); const k = (placed[key] = (placed[key] || 0) + 1);
      const yy = 30 + lane * LH + 14 + ((k - 1) % 2) * 9;
      const href = t.id.startsWith("case:") ? "#/case/" + t.id.slice(5) : t.id.startsWith("circular:") ? "#/circular/" + t.id.slice(9) : INS[t.id] && INS[t.id].corpus ? "#/i/" + t.id : "#/sources";
      svg += `<a href="${href}"><circle cx="${xx}" cy="${yy}" r="5.5" fill="${col[t.kind] || "var(--axis)"}" stroke="var(--surface)" stroke-width="2" data-tip="${esc(fmtDate(t.date) + " · " + t.title)}"/></a>`;
    });
    svg += `</svg>`;
    el.innerHTML = svg;
    Viz.bindTips(el);
  }
  function drawDensity(el) {
    const d = M.amend_density; const keys = Object.keys(d).filter((k) => k !== "???0s");
    Viz.bars(el, keys.map((k) => ({ label: k, value: d[k] })), { title: "Amendment events in the EPF & MP Act, by decade of effect", unit: "amendment events" });
    el.insertAdjacentHTML("beforeend", `<div class="small muted">Insertions, substitutions and omissions parsed from the consolidated Act's footnotes, grouped by the decade they took effect. The heaviest periods are the 1960s (Act 28 of 1963) and the late 1980s to 1990s (Act 33 of 1988, which brought in the s.7A-7Q regime, and Act 25 of 1996 on pension).</div>`);
  }
  function transitionFlows() {
    const left = [], right = [], links = {}, insShort = (id) => (INS[id] ? INS[id].short : id);
    const curatedTo = {}; M.crosswalk.forEach((c) => c.from.forEach((f) => { if (!curatedTo[f]) curatedTo[f] = c.to[0]; }));
    const rightIds = new Set();
    Object.keys(M.crosswalk_suggested).forEach((pair) => {
      const [oldI] = pair.split("->");
      left.push({ id: "L:" + oldI, label: insShort(oldI), key: "i/" + oldI });
      M.crosswalk_suggested[pair].rows.forEach((r) => {
        let to, kind;
        if (curatedTo[r.source]) { to = curatedTo[r.source].split("__")[0]; kind = "curated"; }
        else if (r.suggestion === "maps_to") { to = r.candidates[0].target.split("__")[0]; kind = "suggested"; }
        else { to = "none"; kind = "no clear successor"; }
        rightIds.add(to);
        const k = oldI + "|" + to + "|" + kind; links[k] = (links[k] || 0) + 1;
      });
    });
    ["coss_2020", "epf_scheme_2026", "eps_2026", "edli_2026"].filter((x) => rightIds.has(x)).forEach((x) => right.push({ id: "R:" + x, label: insShort(x), key: "i/" + x, color: "var(--s2)" }));
    right.push({ id: "R:none", label: "No clear successor", color: "var(--axis)" });
    const colour = { curated: "var(--s1)", suggested: "var(--s3)", "no clear successor": "var(--axis)" };
    const L = Object.entries(links).map(([k, v]) => { const [f, t, kind] = k.split("|"); return { from: "L:" + f, to: "R:" + t, value: v, kind, color: colour[kind] }; });
    return { left, right, links: L };
  }
  // ------------------------------------------------------------------ instruments
  routes.instruments = function () {
    const rows = M.instruments.filter((i) => i.corpus);
    $main.innerHTML = `<h1>Instruments</h1><p class="sub">The legislative spine. Each instrument is generated as an Akoma Ntoso 3.0 document (<span class="mono">akn/&lt;id&gt;.xml</span>, validated against the OASIS schema).</p>
      <table><tr><th>Instrument</th><th>Family</th><th>In force</th><th>Replaced by</th><th>Text authority</th></tr>
      ${rows.map((i) => `<tr><td><a href="#/i/${i.id}"><b>${esc(i.title)}</b></a></td><td>${chip(i.family, "k-" + i.family)}</td><td>${fmtDate(i.in_force_from)} to ${i.in_force_to ? fmtDate(i.in_force_to) : "date"}</td><td>${i.replaced_by ? refLink(i.replaced_by) : ""}</td><td class="small">${esc(i.authority || "")}${i.note ? `<div class="muted">${esc(i.note)}</div>` : ""}</td></tr>`).join("")}</table>
      <h2>Other instruments on the timeline</h2>
      <table><tr><th>Date</th><th>Instrument</th><th>Status</th></tr>${M.instruments.filter((i) => !i.corpus).map((i) => `<tr><td>${fmtDate(i.date)}</td><td>${esc(i.title)}</td><td>${statusChip(i.status)}</td></tr>`).join("")}</table>`;
  };
  routes.i = async function (id) {
    const ins = INS[id]; const data = await loadIns(id);
    const label = ins.kind === "sec" ? "s." : "para ";
    $main.innerHTML = `<h1>${esc(ins.title)}</h1><p class="sub">${chip(ins.family, "k-" + ins.family)} ${esc(ins.authority || "")} · ${data.provisions.length} provisions · <span class="mono">akn/${esc(id)}.xml</span></p>
      ${ins.note ? `<div class="callout small">${esc(ins.note)}</div>` : ""}
      <div class="row"><input type="text" id="flt" placeholder="Filter headings or text…" style="width:320px"></div>
      <table id="tbl"><tr><th style="width:70px">No.</th><th>Heading</th><th class="num">Amendments</th><th>Linked</th></tr>
      ${data.provisions.map((p) => { const ref = id + "__" + p.eId; const n = edgesTo(ref).filter((e) => e.status !== "suggested").length + edgesFrom(ref).filter((e) => e.status !== "suggested").length; return `<tr data-t="${esc((p.heading + " " + p.text.join(" ")).toLowerCase())}"><td>${label}${esc(p.num)}</td><td><a href="#/p/${ref}">${esc(p.heading)}</a></td><td class="num">${p.notes.length || ""}</td><td>${n ? chip(n + " links", "info") : ""}</td></tr>`; }).join("")}</table>`;
    document.getElementById("flt").addEventListener("input", (e) => { const q = e.target.value.toLowerCase(); document.querySelectorAll("#tbl tr[data-t]").forEach((tr) => (tr.style.display = tr.dataset.t.includes(q) ? "" : "none")); });
  };

  // ------------------------------------------------------------------ provision
  routes.p = async function (ref) {
    const { ins, eid } = provParts(ref); const I = INS[ins]; const data = await loadIns(ins);
    const p = data.provisions.find((x) => x.eId === eid);
    if (!p) { $main.innerHTML = `<div class="card">Provision ${esc(ref)} not found in the corpus.</div>`; return; }
    const full = ins + "__" + eid;
    const notesByN = {}; p.notes.forEach((n) => (notesByN[n.n] = notesByN[n.n] || n));
    const text = p.text.map((b) => `<p>${esc(b).replace(/⟨(\d+)⟩/g, (m, n) => `<sup data-n="${n}">[${n}]</sup>`)}</p>`).join("");
    const inE = edgesTo(full), outE = edgesFrom(full);
    const cw = M.crosswalk.filter((c) => c.from.includes(full) || c.to.includes(full));
    const sugg = outE.filter((e) => e.rel === "maps_to" && e.status === "suggested").concat(inE.filter((e) => e.rel === "maps_to" && e.status === "suggested"));
    const cases = inE.filter((e) => e.from.startsWith("case:"));
    const circCur = inE.filter((e) => e.from.startsWith("circular:") && e.status === "curated");
    const circSug = inE.filter((e) => e.from.startsWith("circular:") && e.status === "suggested");
    const confs = inE.filter((e) => e.from.startsWith("conflict:"));
    const events = p.notes.flatMap((n) => n.events.map((ev) => ({ n: n.n, ev })));
    const params = Object.entries(P).flatMap(([k, v]) => v.segments.filter((s) => (s.authority || "").startsWith(full)).map((s) => ({ k, s, label: v.label })));
    const idx = data.provisions.indexOf(p);
    const prev = data.provisions[idx - 1], next = data.provisions[idx + 1];
    $main.innerHTML = `
      <div class="small muted"><a href="#/i/${ins}">${esc(I.title)}</a></div>
      <h1>${eid.startsWith("annex_") ? "Annexure" : I.kind === "sec" ? "Section" : "Paragraph"} ${esc(p.num)}. ${esc(p.heading)}</h1>
      <p class="sub">${chip(I.short, "k-" + I.family)} <span class="mono">eId ${esc(full)}</span> ${prev ? `· <a href="#/p/${ins}__${prev.eId}">← ${esc(prev.num)}</a>` : ""} ${next ? `· <a href="#/p/${ins}__${next.eId}">${esc(next.num)} →</a>` : ""}</p>
      <div class="grid g2">
        <div>
          <div class="card statute">${text || '<span class="muted">(no text in source)</span>'}</div>
          ${events.length ? `<div class="chart-card" id="astrip"></div>` : ""}
          ${p.notes.length ? `<div class="card"><h3>Amendment notes (lineage)</h3><ol class="lineage small">${p.notes.map((n) => `<li><b>[${esc(n.n)}]</b> ${esc(n.text)} ${n.events.map((ev) => chip(ev.action + (ev.wef ? " w.e.f. " + fmtDate(ev.wef) : ""), "info")).join("")}</li>`).join("")}</ol></div>` : ""}
        </div>
        <div>
          <div id="brain-trail"></div>
          ${(() => { const xo = M.edges.filter((e) => e.rel === "refers_to" && e.from === full).map((e) => e.to), xi = M.edges.filter((e) => e.rel === "refers_to" && e.to === full).map((e) => e.from);
            if (!xo.length && !xi.length) return "";
            return `<div class="card"><h3>Cross-references <span class="small muted">from the Akoma Ntoso &lt;ref&gt; elements</span></h3>${xo.length ? `<div class="small muted">Refers to</div><div class="small" style="margin-bottom:6px">${xo.map((t) => refLink(t, true)).join(" · ")}</div>` : ""}${xi.length ? `<div class="small muted">Referred to by</div><div class="small">${xi.map((t) => refLink(t, true)).join(" · ")}</div>` : ""}<div class="small" style="margin-top:6px"><a href="#/graph">See it in the network →</a></div></div>`; })()}
          ${cw.length ? `<div class="card"><h3>Transition (curated)</h3>${cw.map((c) => `<div style="margin-bottom:8px">${chip(c.type.replace("_", " "), "info")} ${c.from.includes(full) ? "→ " + c.to.map((t) => refLink(t, true)).join(", ") : "← " + (c.from.length ? c.from.map((t) => refLink(t, true)).join(", ") : "<i>no predecessor</i>")}<div class="small">${esc(c.from_locator || "")}${c.to_locator ? " → " + esc(c.to_locator) : ""}</div>${c.analysis ? `<div class="small muted">${esc(c.analysis)}</div>` : ""}</div>`).join("")}</div>` : ""}
          ${sugg.length ? `<div class="card"><h3>Suggested counterpart <span class="chip warn">similarity, unreviewed</span></h3>${sugg.map((e) => (e.from === full ? "→ " + refLink(e.to) : "← " + refLink(e.from)) + ` <span class="muted small">score ${e.score}</span>`).join("<br>")}</div>` : ""}
          ${confs.length ? `<div class="card"><h3>Clarifications &amp; risk checks</h3>${confs.map((e) => `<div><span class="sev ${CONF[e.from.slice(9)].severity}">${CONF[e.from.slice(9)].severity}</span> ${refLink(e.from.slice(9))}${e.locator ? ` <span class="small muted">(${esc(e.locator)})</span>` : ""}</div>`).join("")}</div>` : ""}
          ${cases.length ? `<div class="card"><h3>Judgments</h3>${cases.map((e) => `<div>${chip(e.rel.replace("_", " "), "info")} ${refLink(e.from, true)} ${e.locator ? `<span class="small muted">${esc(e.locator)}</span>` : ""} ${statusChip(CASE[e.from.slice(5)].standing)}</div>`).join("")}</div>` : ""}
          ${circCur.length ? `<div class="card"><h3>Circulars (read)</h3>${circCur.map((e) => `<div>${chip(e.rel.replace("_", " "), "info")} ${refLink(e.from)} ${e.locator ? `<span class="small muted">${esc(e.locator)}</span>` : ""}</div>`).join("")}</div>` : ""}
          ${params.length ? `<div class="card"><h3>Parameters defined here</h3>${params.map((x) => `<div class="small">${esc(x.label)}: <b>${esc(x.s.value)}</b> from ${fmtDate(x.s.from)} ${statusChip(x.s.status)}</div>`).join("")}</div>` : ""}
          ${circSug.length ? `<div class="card"><h3>Circulars that may relate <span class="chip warn">title keywords</span></h3><div class="small">${circSug.slice(0, 25).map((e) => refLink(e.from)).join(" · ")}${circSug.length > 25 ? ` … and ${circSug.length - 25} more` : ""}</div></div>` : ""}
        </div>
      </div>`;
    if (events.length) {
      const evs = events.map((x) => ({ n: x.n, a: x.ev.action, d: x.ev.wef || (x.ev.source && (x.ev.source.date || (x.ev.source.year ? x.ev.source.year + "-01-01" : null))) })).filter((x) => x.d);
      const W = 900, H = 74, x0 = 1952, x1 = 2027, X = (d) => 20 + ((+d.slice(0, 4) + (+d.slice(5, 7) - 1) / 12 - x0) / (x1 - x0)) * (W - 40);
      const aCol = { inserted: "var(--s3)", substituted: "var(--s1)", omitted: "var(--s2)", repealed: "var(--s2)", renumbered: "var(--s4)", added: "var(--s3)", amended: "var(--s1)" };
      const stack = {};
      let sv = `<line x1="20" x2="${W - 20}" y1="${H - 22}" y2="${H - 22}" stroke="var(--axis)"/>`;
      for (let y = 1960; y <= 2020; y += 10) sv += `<text x="${X(y + "-01-01")}" y="${H - 6}" font-size="10.5" text-anchor="middle" fill="var(--ink2)">${y}</text>`;
      evs.forEach((e) => { const k = Math.round(X(e.d) / 8); stack[k] = (stack[k] || 0) + 1; sv += `<circle cx="${X(e.d)}" cy="${H - 30 - (stack[k] - 1) * 11}" r="5" fill="${aCol[e.a] || "var(--s1)"}" stroke="var(--surface)" stroke-width="2" data-tip="${esc(`<b>[${e.n}] ${e.a}</b> w.e.f. ${fmtDate(e.d)}`)}"/>`; });
      const used = [...new Set(evs.map((e) => e.a))];
      const box = document.getElementById("astrip");
      box.innerHTML = `<div class="viz-title">Amendment history of this provision</div><svg class="viz" viewBox="0 0 ${W} ${H}" style="width:100%">${sv}</svg>` + Viz.legend(used.map((u) => ({ label: u, color: aCol[u] || "var(--s1)" })));
      Viz.bindTips(box);
    }
    document.querySelectorAll(".statute sup[data-n]").forEach((s) => {
      const n = notesByN[s.dataset.n];
      if (n) { s.addEventListener("mousemove", (e) => tip.show(esc(n.text), e)); s.addEventListener("mouseleave", tip.hide); }
    });
    // make circular links readable once the listing is loaded
    if (circSug.length || circCur.length) loadCircs();
    if (window.BrainPanel) window.BrainPanel(full, document.getElementById("brain-trail"));
  };

  // ------------------------------------------------------------------ transition
  routes.transition = function () {
    const types = ["same", "reworded", "relocated", "widened", "narrowed", "merged", "split", "changed_mechanism", "dropped", "new"];
    const col = { same: "#2f7d5b", reworded: "#5b8c6e", relocated: "#1f5f8b", widened: "#7a3e9d", narrowed: "#b4513b", merged: "#4a7aa0", split: "#4a7aa0", changed_mechanism: "#c0392b", dropped: "#7b8794", new: "#9a6a12" };
    const pairs = Object.keys(M.crosswalk_suggested);
    $main.innerHTML = `<h1>Transition map</h1><p class="sub">How the EPF &amp; MP Act 1952 and its Schemes map onto the Code on Social Security 2020 and the 2026 Schemes. Curated mappings carry a type and an analysis. Automated similarity suggestions fill the rest and must be reviewed.</p>
      <div class="legend">${types.map((t) => `<span><i style="background:${col[t]}"></i>${t.replace("_", " ")}</span>`).join("")}</div>
      <h2>Curated mappings</h2><div id="flow" class="card" style="overflow-x:auto"></div>
      <table><tr><th>Old</th><th>Type</th><th>New</th><th>Analysis</th></tr>${M.crosswalk.map((c) => `<tr><td>${c.from.map((f) => refLink(f, true)).join("<br>") || "<i>none</i>"}<div class="small muted">${esc(c.from_locator || "")}</div></td><td><span class="chip" style="color:#fff;background:${col[c.type]}">${esc(c.type.replace("_", " "))}</span></td><td>${c.to.map((t) => refLink(t, true)).join("<br>")}<div class="small muted">${esc(c.to_locator || "")}</div></td><td class="small">${esc(c.analysis || "")}${(c.open_questions || []).map((q) => `<div class="callout">Open: ${esc(q)}</div>`).join("")}</td></tr>`).join("")}</table>
      <h2>Automated suggestions (unreviewed)</h2>
      <div class="row"><select id="pair">${pairs.map((p) => `<option>${p}</option>`).join("")}</select><span class="small muted">TF-IDF similarity of headings + text; threshold 0.25</span></div>
      <div id="sugg"></div>`;
    // flow diagram: left old provisions, right new provisions
    const left = [...new Set(M.crosswalk.flatMap((c) => c.from))], right = [...new Set(M.crosswalk.flatMap((c) => c.to))];
    const H = Math.max(left.length, right.length) * 30 + 30, W = 1000;
    const ly = (r) => 20 + left.indexOf(r) * 30 + 12, ry = (r) => 20 + right.indexOf(r) * 30 + 12;
    let svg = `<svg width="${W}" height="${H}">`;
    M.crosswalk.forEach((c) => c.from.forEach((f) => c.to.forEach((t) => { svg += `<path d="M330 ${ly(f)} C 500 ${ly(f)}, 500 ${ry(t)}, 670 ${ry(t)}" stroke="${col[c.type]}" stroke-width="2.5" fill="none" opacity=".55"><title>${esc(c.id + ": " + c.type)}</title></path>`; })));
    M.crosswalk.filter((c) => !c.from.length).forEach((c) => c.to.forEach((t) => { svg += `<circle cx="660" cy="${ry(t)}" r="5" fill="${col.new}"/>`; }));
    left.forEach((r) => { svg += `<a href="#/p/${provParts(r).ins}__${provParts(r).eid}"><text x="322" y="${ly(r) + 4}" font-size="12" text-anchor="end">${esc(provLabel(r).slice(0, 52))}</text></a>`; });
    right.forEach((r) => { svg += `<a href="#/p/${provParts(r).ins}__${provParts(r).eid}"><text x="678" y="${ry(r) + 4}" font-size="12">${esc(provLabel(r).slice(0, 52))}</text></a>`; });
    svg += `<text x="322" y="12" font-size="11" text-anchor="end" fill="#7b8794">1952-era</text><text x="678" y="12" font-size="11" fill="#7b8794">Code / 2026</text></svg>`;
    document.getElementById("flow").innerHTML = svg;
    const showS = () => {
      const d = M.crosswalk_suggested[document.getElementById("pair").value];
      document.getElementById("sugg").innerHTML = `<p class="small">${d.rows.filter((r) => r.suggestion === "maps_to").length} of ${d.rows.length} old provisions have a clear candidate. <b>${d.new_without_predecessor.length}</b> new provisions have no suggested predecessor (possible genuinely new law).</p>
        <table><tr><th>Old provision</th><th>Best candidate</th><th class="num">Score</th><th>Other candidates</th></tr>${d.rows.map((r) => `<tr><td>${refLink(r.source)}</td><td>${r.candidates[0] ? refLink(r.candidates[0].target) : '<span class="muted">none</span>'}</td><td class="num">${r.candidates[0] ? r.candidates[0].score : ""}</td><td class="small">${r.candidates.slice(1).map((c) => refLink(c.target, true) + " " + c.score).join("<br>")}</td></tr>`).join("")}</table>
        <h3>New provisions without a suggested predecessor</h3><div class="small">${d.new_without_predecessor.map((r) => refLink(r)).join(" · ")}</div>`;
    };
    document.getElementById("pair").addEventListener("change", showS); showS();
  };

  // ------------------------------------------------------------------ cases
  routes.cases = function () {
    const themes = [...new Set(M.cases.flatMap((c) => c.themes))];
    $main.innerHTML = `<h1>Judgments</h1><p class="sub">Judgments interpreting the provisions, as typed edges (interprets, strikes down, reads down, doubts…). Holdings are summarised in our own words. Verification shows whether the holding was checked against the judgment text. ${M.cases.filter((c) => c.source === "epfo_compendium_50" || /compendium/.test(c.pin || "")).length} come from EPFO's compendium <i>Fifty Landmark Judgments</i> (2024), restated briefly; ${M.cases.filter((c) => c.flag).length} carry a flag where the compendium and other sources disagree. A date shown as a year alone is the year of the law report.</p>
      ${themes.map((t) => `<h2>${esc(t.replace(/_/g, " "))}</h2><table><tr><th>Date</th><th>Case</th><th>Court</th><th>Standing</th><th>Verification</th></tr>${M.cases.filter((c) => c.themes.includes(t)).sort((a, b) => a.date.localeCompare(b.date)).map((c) => `<tr><td>${fmtDate(c.date)}</td><td><a href="#/case/${c.id}">${esc(c.title)}</a> ${c.flag ? chip("flagged", "warn") : ""}<div class="small muted">${esc(c.citation)}</div></td><td class="small">${esc(c.court)}</td><td>${statusChip(c.standing)}</td><td>${statusChip(c.verification)}</td></tr>`).join("")}</table>`).join("")}`;
  };
  routes.case = function (id) {
    const c = CASE[id]; const back = M.edges.filter((e) => e.to === "case:" + id);
    $main.innerHTML = `<div class="small muted"><a href="#/cases">Judgments</a></div><h1>${esc(c.title)}</h1>
      <p class="sub">${esc(c.court)} · ${fmtDate(c.date)} · ${esc(c.citation)} ${c.bench ? "· " + esc(c.bench) : ""}</p>
      <div class="row">${statusChip(c.standing)} ${statusChip(c.verification)} ${c.source ? "Source: " + refLink(c.source) : '<span class="muted small">judgment text not yet in sources</span>'} ${c.pin ? `<span class="small muted">${esc(c.pin)}</span>` : ""}</div>
      <div class="card statute"><p>${esc(c.holding)}</p></div>
      ${c.flag ? `<div class="callout small"><b>Flagged while checking:</b> ${esc(c.flag)}</div>` : ""}
      ${c.flag_resolved ? `<div class="callout small"><b>Checked against the judgment:</b> ${esc(c.flag_resolved)}</div>` : ""}
      ${c.note ? `<div class="callout small">${esc(c.note)}</div>` : ""}
      <div id="case-mentions"></div>
      <h2>Edges</h2><table><tr><th>Relation</th><th>Target</th><th>Locator</th></tr>${c.edges.map((e) => `<tr><td>${chip(e.rel.replace(/_/g, " "), "info")}</td><td>${refLink(e.target)}${e.unresolved ? ' <span class="chip warn">not in corpus</span>' : ""}</td><td class="small">${esc(e.locator || e.note || "")}</td></tr>`).join("")}</table>
      ${back.length ? `<h2>Referenced by</h2>${back.map((e) => `<div>${chip(e.rel.replace(/_/g, " "), "info")} ${refLink(e.from.startsWith("conflict:") ? e.from.slice(9) : e.from)}</div>`).join("")}` : ""}`;
    if (routes.brain) caseMentions(id);
  };
  // Internal: circulars and Board items that name the judgment (tools/case_mentions.py). Name matches near legal words.
  async function caseMentions(id) {
    if (!window.SS_CASEMENT) { try { await loadScript("data/casementions.js?v=80"); } catch (e) { return; } }
    const el = document.getElementById("case-mentions"); if (!el) return;
    const m = (window.SS_CASEMENT || {})[id];
    if (!m) { el.innerHTML = `<p class="small muted">Not named in any circular or CBT/EC agenda book we hold (searched by party name).</p>`; return; }
    const c = m.c.map(([d, t, dt]) => `<tr><td class="nowrap small">${fmtDate(dt || "")}</td><td><a href="#/circs/d/${esc(d)}">${esc(t)}</a></td></tr>`).join("");
    const b = m.b.map(([it, mid, dt, t, out]) => `<tr><td class="nowrap small">${fmtDate(dt || "")}</td><td class="nowrap"><a href="#/brain/m/${esc(mid)}">${esc(mid)}</a></td><td>${it ? `<a href="#/brain/item/${esc(it)}">${esc(t || "item")}</a>` : '<span class="muted">page outside the indexed items</span>'} ${out ? chip(out) : ""}</td></tr>`).join("");
    el.innerHTML = `<h2>In EPFO's own papers</h2><p class="small muted">Found by searching the archive for the parties' names next to legal words. These are leads: a circular may cite a case to follow it or to distinguish it.</p>
      <div class="grid2">${m.c.length ? `<div class="card"><h3>Circulars (${m.c.length})</h3><table class="small">${c}</table></div>` : ""}${m.b.length ? `<div class="card"><h3>CBT / EC agenda items (${m.b.length})</h3><table class="small">${b}</table></div>` : ""}</div>`;
  }

  // ------------------------------------------------------------------ circulars
  routes.circulars = async function () {
    const cs = await loadCircs();
    const themes = [...new Set(cs.flatMap((c) => c.themes))].sort();
    const divs = [...new Set(cs.map((c) => c.division).filter(Boolean))].sort();
    $main.innerHTML = `<h1>Circulars</h1><p class="sub">${cs.length.toLocaleString("en-IN")} EPFO circulars from the official listing. <b>${M.circular_links.length}</b> have been read by hand and their links to provisions reviewed. The themes below are <i>suggested</i> from title keywords only. Listing dates may differ from the dates printed on the circulars (see <a href="#/conflict/cf_listing_dates">data quality note</a>).</p>${routes.circs ? `<div class="banner small">This page is EPFO's public listing. The <a href="#/circs">Circulars index</a> covers the whole archive (about 10,000 circulars) by division, year, provision cited and Board meeting named; each listing entry below links to it.</div>` : ""}
      <div class="row card"><input type="text" id="q" placeholder="Search titles…" style="width:280px">
        <select id="rel"><option value="">All relevance</option><option value="read">Read &amp; linked</option><option>policy</option><option>other</option><option>admin</option></select>
        <select id="th"><option value="">All themes</option>${themes.map((t) => `<option>${t}</option>`).join("")}</select>
        <select id="dv"><option value="">All divisions</option>${divs.map((t) => `<option>${esc(t)}</option>`).join("")}</select>
        <select id="yr"><option value="">All years</option>${[...new Set(cs.map((c) => (c.date || "").slice(0, 4)))].sort().reverse().map((y) => `<option>${y || "undated"}</option>`).join("")}</select>
        <span class="spacer"></span><span id="cnt" class="small muted"></span></div>
      <div class="chart-card" id="cheat"></div>
      <table><thead><tr><th style="width:95px">Listed</th><th>Title</th><th>Division</th><th>Themes</th></tr></thead><tbody id="tb"></tbody></table>`;
    const draw = () => {
      const q = document.getElementById("q").value.toLowerCase(), rel = document.getElementById("rel").value, th = document.getElementById("th").value, dv = document.getElementById("dv").value, yr = document.getElementById("yr").value;
      const rows = cs.filter((c) => (!q || c.title.toLowerCase().includes(q)) && (!rel || (rel === "read" ? CLINK[c.id] : c.relevance === rel)) && (!th || c.themes.includes(th)) && (!dv || c.division === dv) && (!yr || (yr === "undated" ? !c.date : (c.date || "").startsWith(yr))));
      document.getElementById("cnt").textContent = rows.length + " shown";
      document.getElementById("tb").innerHTML = rows.slice(0, 400).map((c) => `<tr><td class="small">${c.date ? fmtDate(c.date) : '<span class="muted">undated</span>'}</td><td><a href="#/circular/${c.id}">${esc(c.title)}</a> ${CLINK[c.id] ? chip("read", "ok") : ""}</td><td class="small">${esc(c.division || "")}</td><td>${c.themes.map((t) => chip(t)).join("")}</td></tr>`).join("") + (rows.length > 400 ? `<tr><td colspan="4" class="muted">… ${rows.length - 400} more; refine the filters</td></tr>` : "");
    };
    const yrs = [...new Set(cs.map((c) => (c.date || "").slice(0, 4)).filter(Boolean))].sort();
    const cnt = {}; cs.forEach((c) => c.themes.forEach((t) => { const k = t + "|" + (c.date || "").slice(0, 4); cnt[k] = (cnt[k] || 0) + 1; }));
    const thOrder = themes.slice().sort((a, b) => cs.filter((c) => c.themes.includes(b)).length - cs.filter((c) => c.themes.includes(a)).length);
    Viz.heatmap(document.getElementById("cheat"), thOrder, yrs, (t, y) => cnt[t + "|" + y], {
      title: "Circulars by theme and listing year (title keywords; click a cell to filter)", rowLabel: (t) => t.replace(/_/g, " "), cellW: 30, cellH: 21, padL: 140, padT: 40, unit: "circulars", key: (t, y) => t + "|" + y,
      onClick: (k) => { const [t, y] = k.split("|"); document.getElementById("th").value = t; document.getElementById("yr").value = y; draw(); document.getElementById("tb").scrollIntoView({ behavior: "smooth", block: "start" }); } });
    ["q", "rel", "th", "dv", "yr"].forEach((i) => document.getElementById(i).addEventListener("input", draw));
    draw();
  };
  routes.circular = async function (id) {
    await loadCircs(); const c = CIRC[id]; const cl = CLINK[id];
    $main.innerHTML = `<div class="small muted"><a href="#/circulars">Circulars</a></div><h1>${esc(c.title)}</h1>
      <div class="kv card"><div>Listed date</div><div>${c.date ? fmtDate(c.date) : "undated"}</div>
      ${cl && cl.actual_date ? `<div>Date on document</div><div><b>${fmtDate(cl.actual_date)}</b> ${cl.actual_date !== c.date ? chip("differs from listing", "warn") : ""}</div>` : ""}
      ${cl && cl.actual_no ? `<div>Number</div><div class="mono">${esc(cl.actual_no)}</div>` : ""}
      <div>Division</div><div>${esc(c.division || "")}</div><div>PDF</div><div>${c.pdf && c.pdf !== "false" ? `<a href="${esc(c.pdf)}" target="_blank" rel="noopener">${esc(c.pdf.split("/").pop())}</a> (official EPFO site)` : `<span class="muted">EPFO's listing gives no PDF for this entry</span>`}</div><div id="arch-link" style="display:contents"></div></div>
      ${cl ? `<div class="card"><h3>Summary ${statusChip(cl.review)}</h3><p>${esc(cl.summary)}</p><table>${cl.links.map((e) => `<tr><td>${chip(e.rel.replace(/_/g, " "), "info")}</td><td>${refLink(e.target)}</td><td class="small">${esc(e.locator || "")}</td></tr>`).join("")}</table></div>` : `<div class="card" id="circ-read"><p class="muted">Not yet read. Suggested provisions from title keywords (unreviewed):</p>${c.suggested_links.map((t) => refLink(t)).join("<br>") || "none"}</div>`}`;
    // internal build: the same circular in the archive index (division, provisions, Board meetings)
    if (NL.circKit) NL.circKit().then(({ C, provLink }) => { const o = C.byWeb[id], el = document.getElementById("arch-link"); if (o && el) el.innerHTML = `<div>In the archive</div><div><a href="#/circs/d/${esc(o.id)}">Open in the circulars index</a> <span class="small muted">division, provisions cited, Board meetings named</span></div>`;
      const rd = document.getElementById("circ-read");
      if (o && rd) rd.innerHTML = `<h3>Read from the archive copy <span class="chip">machine-read</span></h3>${o.law.length ? `<p class="small">Provisions cited in the text: ${o.law.map(([p, n]) => provLink(p) + (n > 1 ? ` <span class="muted">×${n}</span>` : "")).join(" · ")}</p>` : `<p class="small muted">The text cites no provision of the Act or the Schemes by number.</p>`}${o.meets.length ? `<p class="small">Board meetings named: ${o.meets.map((m) => `<a href="#/brain/m/${esc(m)}">${esc(m)}</a>`).join(", ")}</p>` : ""}<p class="small"><a href="#/circs/d/${esc(o.id)}">Full record in the circulars index →</a></p>`; }).catch(() => {});
  };

  // ------------------------------------------------------------------ conflicts
  function conflictCard(c) {
    return `<div class="card"><div class="row"><span class="sev ${c.severity}">${{ high: "High", medium: "Medium", low: "Low" }[c.severity]}</span> ${chip(TRACK[trackOf(c.type)], trackOf(c.type) === "risk" ? "warn" : "info")} ${chip(typeLabel(c.type))} ${statusChip(c.status)}<span class="spacer"></span>${c.engine ? `<a href="#/calc/${c.engine.scope}?conf=${c.id}">Try in calculator →</a>` : ""}</div>
      <h3><a href="#/conflict/${c.id}">${esc(c.title)}</a></h3><div class="small">${esc(c.statement)}</div>
      <div class="small" style="margin-top:6px">Evidence: ${c.evidence.map((e) => refLink(e.ref, true) + (e.locator ? ` <span class="muted">(${esc(e.locator)})</span>` : "")).join(" · ")}</div></div>`;
  }
  routes.conflicts = function () {
    const types = [...new Set(M.conflicts.map((c) => c.type))];
    $main.innerHTML = `<h1>Clarifications register</h1><p class="sub">Two tracks: <b>drafting &amp; implementation clarifications</b> (a figure, cross-reference or Table in the notified text that needs a corrigendum or a settled reading) and <b>pre-audit / litigation risk checks</b> (points where courts or source records differ, worth settling before an audit or a case raises them). Each entry is a claim with evidence, a type and a review status. "Suspected" entries were found during this build and need human confirmation before anything is said outside the organisation.</p>
      <div class="grid g2"><div class="chart-card" id="cmx"></div><div class="chart-card" id="cst"></div></div>
      <div class="row"><select id="ty"><option value="">All types</option>${types.map((t) => `<option value="${t}">${esc(typeLabel(t))}</option>`).join("")}</select><select id="sv"><option value="">All severities</option><option>high</option><option>medium</option><option>low</option></select></div><div id="list"></div>`;
    Viz.heatmap(document.getElementById("cmx"), types, ["high", "medium", "low"], (t, sv) => M.conflicts.filter((c) => c.type === t && c.severity === sv).length, {
      title: "Findings by type and severity (click a cell to filter)", rowLabel: (t) => typeLabel(t), colLabel: (c) => c, cellW: 58, cellH: 26, padL: 200, padT: 40, unit: "findings", key: (t, sv) => t + "|" + sv,
      onClick: (k) => { const [t, sv] = k.split("|"); document.getElementById("ty").value = t; document.getElementById("sv").value = sv; draw(); } });
    const st = ["confirmed", "suspected", "resolved", "rejected"].map((x, i) => ({ label: x, value: M.conflicts.filter((c) => c.status === x).length, color: Viz.SERIES[i], display: String(M.conflicts.filter((c) => c.status === x).length) })).filter((x) => x.value);
    Viz.segmented(document.getElementById("cst"), st, { title: "Review status of the register" });
    document.getElementById("cst").insertAdjacentHTML("beforeend", `<p class="small muted" style="margin-top:10px">"Suspected" means found during the build and not yet confirmed by a reviewer. Only confirmed findings will appear in a public build.</p>`);
    function draw() { const t = document.getElementById("ty").value, s = document.getElementById("sv").value; document.getElementById("list").innerHTML = M.conflicts.filter((c) => (!t || c.type === t) && (!s || c.severity === s)).map(conflictCard).join(""); }
    ["ty", "sv"].forEach((i) => document.getElementById(i).addEventListener("input", draw)); draw();
  };
  routes.conflict = function (id) {
    const c = CONF[id];
    $main.innerHTML = `<div class="small muted"><a href="#/conflicts">Clarifications register</a></div><h1>${esc(c.title)}</h1>` + conflictCard(c) +
      (c.question_for_policy ? `<div class="callout"><b>Question for policy:</b> ${esc(c.question_for_policy)}</div>` : "") + (c.next_step ? `<div class="callout"><b>Next step:</b> ${esc(c.next_step)}</div>` : "") +
      (c.engine ? `<div class="card small">Engine toggle <span class="mono">${esc(c.engine.toggle)}</span>: ${c.engine.values.map((v) => chip(v)).join("")}</div>` : "");
  };

  // ================= Clarifications explorer (route #/findings; formerly "Fault lines") =================
  const FEEDBACK_REPO = "arjunthukral91/nidhi-lex-preview";
  const SEV = { high: { label: "High", icon: "!", col: "var(--critical)" }, medium: { label: "Medium", icon: "▲", col: "var(--serious)" }, low: { label: "Low", icon: "•", col: "var(--warning)" } };
  const METHODS = {
    xref_check: { label: "Cross-reference check", tech: "Akoma Ntoso", what: "Every \"paragraph 23\" or \"section 143 of the Code\" in the text is a link in the Akoma Ntoso. Links that lead nowhere, or to the wrong provision, are flagged." },
    text_scan: { label: "Text scan", tech: "Akoma Ntoso", what: "The structured text of all eight instruments is searched for hard-coded amounts, dates, blanks and names of repealed instruments." },
    catala_formalisation: { label: "Writing the rule as code", tech: "Catala", what: "Catala will not run until every case has an answer. A month the Table does not cover, or a rate the text never states, stops the code and becomes a finding." },
    engine_computation: { label: "Computing both readings", tech: "Rules engine", what: "Where the text can be read two ways, both are run for the same member and the difference in rupees is measured." },
    case_law: { label: "Judgments", tech: "Case law", what: "Courts disagreeing with each other, or with the current text of a Scheme." },
    reading: { label: "Expert reading", tech: "Review", what: "Notifications and circulars read against the Schemes they implement." },
    data_check: { label: "Data check", tech: "Sources", what: "Inconsistencies in the official sources themselves, such as dates or missing provisions." },
  };
  const FL_COLS = [
    { k: "court", label: "Courts" }, { k: "old", label: "1952 Act & old Schemes" }, { k: "coss", label: "Code 2020" },
    { k: "epf26", label: "EPF Scheme 2026" }, { k: "eps26", label: "EPS 2026" }, { k: "edli26", label: "EDLI 2026" },
    { k: "notif", label: "Gazette notifications" }, { k: "circ", label: "EPFO circulars" },
  ];
  const colOf = (ref) => ref.startsWith("case:") ? "court" : ref.startsWith("notification:") ? "notif" : ref.startsWith("circular:") ? "circ"
    : ref.startsWith("coss_2020") ? "coss" : ref.startsWith("epf_scheme_2026") ? "epf26" : ref.startsWith("eps_2026") ? "eps26" : ref.startsWith("edli_2026") ? "edli26" : "old";
  const plain = (html) => { const d = document.createElement("div"); d.innerHTML = html; return d.textContent; };
  const feedbackUrl = (c) => `https://github.com/${FEEDBACK_REPO}/issues/new?` + new URLSearchParams({ title: `[${c ? c.id : "general"}] `, body: c ? `Finding: ${c.title}\nLink: ${location.href.split("#")[0]}#/findings/${c.id}\n\nMy view (agree / disagree / evidence / correction):\n` : `Page: ${location.href}\n\nFeedback:\n`, labels: "feedback" }).toString();

  // live "two readings" for findings the engine can compute (all amounts in paise)
  const STAKES = {
    eps_prorata: { x: "Year the member joined (exit 31.12.2026 at 58, average wages ₹40,000)", min: 1996, max: 2016, step: 1, v: 2002, fmtX: (x) => String(x), unit: "pension a month",
      f: (x, val) => R.epsPension("2026-12-31", x + "-01-01", 4000000, 58, P, false, Object.assign({}, R.DEFAULT_INTERP, { eps_prorata: val })).result.pension },
    edli_20pct: { x: "Average monthly wages", min: 5000, max: 40000, step: 500, v: 30000, fmtX: (x) => "₹" + x.toLocaleString("en-IN"), unit: "EDLI assurance",
      f: (x, val) => R.edliBenefit("2026-12-11", x * 100, 40000000, true, P, Object.assign({}, R.DEFAULT_INTERP, { edli_20pct: val })).result.benefit },
    damages_boundary: { x: "Months of delay (arrears ₹1,00,000)", min: 0, max: 8, step: 1, v: 2, fmtX: (x) => x + " m", unit: "damages", stepLine: true,
      f: (x, val) => R.damages("2026-12-11", 10000000, x, Object.assign({}, R.DEFAULT_INTERP, { damages_boundary: val })).result.damages },
    eps_higher_extra: { x: "Monthly wages of a higher-pension member (Dec 2026)", min: 15000, max: 100000, step: 1000, v: 50000, fmtX: (x) => "₹" + x.toLocaleString("en-IN"), unit: "employer EPS share a month",
      f: (x, val) => R.contribution("2026-12-11", x * 100, { age: 35, existing_member: true, eps_member: true, joint_option_pf: true, higher_pension: true }, { reduced_rate: false }, P, Object.assign({}, R.DEFAULT_INTERP, { eps_higher_extra: val })).result.er_eps },
    coss_50pct_base: { x: "Gratuity paid in the month (basic ₹10,000 + HRA ₹30,000)", min: 0, max: 100000, step: 5000, v: 50000, fmtX: (x) => "₹" + x.toLocaleString("en-IN"), unit: "wages under s.2(88)",
      f: (x, val) => R.wagesCoss([{ kind: "basic", amount: 1000000, universal: true }, { kind: "hra", amount: 3000000, universal: true }, { kind: "gratuity", amount: x * 100, universal: true }], P, "2026-12-11", Object.assign({}, R.DEFAULT_INTERP, { coss_50pct_base: val })).result.wages },
  };

  routes.findings = function (id) {
    const F = M.conflicts.slice().sort((a, b) => ["high", "medium", "low"].indexOf(a.severity) - ["high", "medium", "low"].indexOf(b.severity));
    const st = { sev: "", type: "", status: "", method: "" };
    let cur = id && CONF[id] ? id : F[0].id;
    const types = [...new Set(F.map((c) => c.type))];
    const count = (s) => F.filter((c) => c.severity === s).length;
    $main.innerHTML = `
      <header class="w-head">
        <div class="w-kicker">Drafting &amp; implementation clarifications · Pre-audit / litigation risk checks</div>
        <h1 class="w-title">${F.length} points to settle in the transition to the Code</h1>
        <p class="w-sub">Each entry is a point where two layers of law need to be read together: a Scheme that carries a number a notification has since revised, a Table that leaves a month unstated, two High Courts that read a provision differently. Settling them by corrigendum, clarification or worked example ahead of claim waves and audits keeps practice uniform. Each row below shows which layers an entry involves. Pick one to open its case file. Where the engine can compute both readings, you can see what is at stake.</p>
        <div class="fl-filters">
          <div class="seg" id="f-sev"><button data-v="" class="on">All <b>${F.length}</b></button>${["high", "medium", "low"].map((s) => `<button data-v="${s}"><span class="sevdot" style="background:${SEV[s].col}">${SEV[s].icon}</span>${SEV[s].label} <b>${count(s)}</b></button>`).join("")}</div>
          <div class="seg" id="f-status"><button data-v="" class="on">Any status</button><button data-v="confirmed">Confirmed <b>${F.filter((c) => c.status === "confirmed").length}</b></button><button data-v="suspected">Suspected <b>${F.filter((c) => c.status === "suspected").length}</b></button></div>
          <select id="f-type" aria-label="Type"><option value="">All types</option>${types.map((t) => `<option value="${t}">${esc(typeLabel(t))}</option>`).join("")}</select>
          <select id="f-method" aria-label="How found"><option value="">Any method</option>${Object.entries(METHODS).map(([k, m]) => `<option value="${k}">${m.label} (${F.filter((c) => (c.found_by || []).includes(k)).length})</option>`).join("")}</select>
          <a class="fb-btn" target="_blank" rel="noopener" href="${feedbackUrl(null)}">Give general feedback ↗</a>
        </div>
      </header>
      <div class="fl-grid">
        <div class="fl-map chart-card" id="flmap"></div>
        <article class="casefile" id="case"></article>
      </div>
      <p class="small muted" style="margin-top:10px">The full register, with filters and the type × severity matrix, is on the <a href="#/conflicts">Clarifications register</a>. "Suspected" findings were found during this build and await review.</p>`;

    const visible = () => F.filter((c) => (!st.sev || c.severity === st.sev) && (!st.type || c.type === st.type) && (!st.status || c.status === st.status) && (!st.method || (c.found_by || []).includes(st.method)));
    const seg = (elId, key) => document.querySelectorAll(`#${elId} button`).forEach((b) => (b.onclick = () => {
      st[key] = b.dataset.v; document.querySelectorAll(`#${elId} button`).forEach((x) => x.classList.toggle("on", x === b));
      const v = visible(); if (v.length && !v.find((c) => c.id === cur)) cur = v[0].id; drawMap(); drawCase();
    }));
    seg("f-sev", "sev"); seg("f-status", "status");
    document.getElementById("f-type").onchange = (e) => { st.type = e.target.value; const v = visible(); if (v.length && !v.find((c) => c.id === cur)) cur = v[0].id; drawMap(); drawCase(); };
    document.getElementById("f-method").onchange = (e) => { st.method = e.target.value; const v = visible(); if (v.length && !v.find((c) => c.id === cur)) cur = v[0].id; drawMap(); drawCase(); };

    function drawMap() {
      const el = document.getElementById("flmap"), V = visible(), N = FL_COLS.length;
      const ci = (k) => FL_COLS.findIndex((c) => c.k === k);
      const head = `<div class="fm-row fm-head"><div></div><div class="fm-heads">${FL_COLS.map((c) => `<div class="fm-colh"><span>${esc(c.label)}</span></div>`).join("")}</div></div>`;
      const rows = V.map((c) => {
        const cols = [...new Set(c.evidence.map((e) => colOf(e.ref)))].sort((a, b) => ci(a) - ci(b)), on = c.id === cur;
        let crack = "";
        if (cols.length > 1) {
          const x0 = ci(cols[0]) + 0.5, x1 = ci(cols[cols.length - 1]) + 0.5, n = Math.max(3, Math.round((x1 - x0) * 2.2));
          let d = `M${x0} 5`; for (let i = 1; i < n; i++) d += ` L${x0 + ((x1 - x0) * i) / n} ${i % 2 ? 2.6 : 7.4}`; d += ` L${x1} 5`;
          crack = `<svg class="fm-crack" viewBox="0 0 ${N} 10" preserveAspectRatio="none" aria-hidden="true"><path d="${d}" stroke="${SEV[c.severity].col}" vector-effect="non-scaling-stroke"/></svg>`;
        }
        const cells = FL_COLS.map((col) => {
          const refs = c.evidence.filter((e) => colOf(e.ref) === col.k).map((e) => plain(refLink(e.ref, true)));
          return `<div class="fm-cell">${refs.length ? `<span class="fm-dot" style="background:${SEV[c.severity].col}" data-tip="${esc(`<b>${col.label}</b><br>${refs.map(esc).join("<br>")}`)}">${refs.length > 1 ? refs.length : ""}</span>` : ""}</div>`;
        }).join("");
        return `<div class="fm-row fm-item${on ? " on" : ""}" data-id="${c.id}" tabindex="0" role="button" aria-pressed="${on}"><div class="fm-t"><span class="fm-sev" style="background:${SEV[c.severity].col}">${SEV[c.severity].icon}</span><span>${esc(c.title)}</span></div><div class="fm-cells">${crack}${cells}</div></div>`;
      }).join("");
      el.innerHTML = `<div class="fl-maph"><b>Which layers each point involves</b><span class="small muted">One row per finding. A line joins the layers of law it involves; a number shows several pieces of evidence in one layer. Tap a row to open it.</span></div><div class="fm" style="--n:${N}">${head}${rows}</div>`;
      Viz.bindTips(el);
      el.querySelectorAll(".fm-item").forEach((g) => { g.onclick = () => select(g.dataset.id); g.onkeydown = (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); select(g.dataset.id); } }; });
    }
    function select(id) { cur = id; history.replaceState(null, "", "#/findings/" + id); drawMap(); drawCase(); if (window.matchMedia("(max-width: 1100px)").matches) document.getElementById("case").scrollIntoView({ behavior: "smooth", block: "start" }); }
    function drawCase() {
      const V = visible(), el = document.getElementById("case");
      if (!V.length) { el.innerHTML = `<p class="muted">No finding matches these filters.</p>`; return; }
      const c = CONF[cur], i = V.findIndex((x) => x.id === cur), S = c.engine && STAKES[c.engine.toggle];
      const layers = [...new Set(c.evidence.map((e) => colOf(e.ref)))].map((k) => FL_COLS.find((x) => x.k === k).label);
      el.innerHTML = `
        <div class="cf-top"><button class="nav-b" id="cprev" aria-label="Previous finding" ${i <= 0 ? "disabled" : ""}>‹</button><span class="small muted">${i + 1} of ${V.length}</span><button class="nav-b" id="cnext" aria-label="Next finding" ${i >= V.length - 1 ? "disabled" : ""}>›</button><span class="spacer"></span><span class="sev ${c.severity}">${SEV[c.severity].label}</span>${chip(TRACK[trackOf(c.type)], trackOf(c.type) === "risk" ? "warn" : "info")} ${chip(typeLabel(c.type))} ${statusChip(c.status)}</div>
        <h2 class="cf-title">${esc(c.title)}</h2>
        <div class="cf-cuts">Cuts across: ${layers.map((l) => `<span class="cut">${esc(l)}</span>`).join('<span class="crack">⚡</span>')}</div>
        <p class="cf-stmt">${esc(c.statement)}</p>
        ${(c.found_by || []).length ? `<section class="howfound"><div class="st-h">How it was found</div>${c.found_by.map((k) => METHODS[k] ? `<div class="hf"><span class="hf-tech">${esc(METHODS[k].tech)}</span><b>${esc(METHODS[k].label)}.</b> ${esc(METHODS[k].what)}</div>` : "").join("")}</section>` : ""}
        ${S ? `<section class="stakes"><div class="st-h">What is at stake</div><div class="st-read" id="streads"></div>
            <label class="st-x"><span>${esc(S.x)}: <b id="stxv"></b></span><input type="range" id="stx" min="${S.min}" max="${S.max}" step="${S.step}" value="${S.v}"></label>
            <div id="stchart"></div><div class="small muted">Computed live by the rules engine (the same rules the Catala tests check). <a href="#/calc/${c.engine.scope}?conf=${c.id}">Open in the calculator →</a></div></section>` : ""}
        <section class="cf-ev"><div class="st-h">The evidence</div>${c.evidence.map((e) => `<div class="ev"><span class="evl">${esc(FL_COLS.find((x) => x.k === colOf(e.ref)).label)}</span>${refLink(e.ref)}${e.locator ? ` <span class="muted small">(${esc(e.locator)})</span>` : ""}</div>`).join("")}</section>
        ${c.question_for_policy ? `<section class="qpol"><div class="st-h">The question for policy</div><p>${esc(c.question_for_policy)}</p></section>` : ""}
        <div class="cf-actions"><a class="fb-btn primary" target="_blank" rel="noopener" href="${feedbackUrl(c)}">Comment on this finding ↗</a><a class="fb-btn" href="#/conflict/${c.id}">Register entry</a></div>`;
      document.getElementById("cprev").onclick = () => i > 0 && select(V[i - 1].id);
      document.getElementById("cnext").onclick = () => i < V.length - 1 && select(V[i + 1].id);
      if (S) stakes(c, S);
    }
    function stakes(c, S) {
      const vals = c.engine.values, labels = TOGGLES[c.engine.toggle].opts, cols = ["var(--s1)", "var(--s2)", "var(--s3)"];
      const xs = []; for (let x = S.min; x <= S.max; x += S.step) xs.push(x);
      const series = vals.map((v, k) => ({ name: "Reading " + "ABC"[k], color: cols[k], points: xs.map((x) => ({ x, y: S.f(x, v), label: S.fmtX(x) })) }));
      const nT = 5, xTicks = []; for (let i = 0; i <= nT; i++) { const xv = S.min + Math.round(((S.max - S.min) * i) / nT / S.step) * S.step; xTicks.push({ x: xv, label: S.fmtX(xv) }); }
      const draw = () => {
        const x = +document.getElementById("stx").value; document.getElementById("stxv").textContent = S.fmtX(x);
        const r = vals.map((v) => S.f(x, v)), lo = Math.min(...r), hi = Math.max(...r);
        document.getElementById("streads").innerHTML = vals.map((v, k) => `<div class="rd" style="--c:${cols[k]}"><div class="rd-l">Reading ${"ABC"[k]}${v === R.DEFAULT_INTERP[c.engine.toggle] ? " · engine default" : ""}</div><div class="rd-v">${rs(r[k])}</div><div class="rd-n">${esc(labels[v] || v)}</div></div>`).join("")
          + `<div class="rd gap"><div class="rd-l">Gap</div><div class="rd-v">${hi === lo ? "none" : rs(hi - lo)}</div><div class="rd-n">${hi === lo ? "the readings agree at this point" : `${Math.round(((hi - lo) / Math.max(hi, 1)) * 100)}% of the higher figure, in ${esc(S.unit)}`}</div></div>`;
        Viz.line(document.getElementById("stchart"), series, { height: 210, padR: 90, step: !!S.stepLine, xTicks, yFmt: (v) => rs(Math.round(v / 100) * 100), markers: [{ x, label: "selected" }], noLegend: true });
      };
      document.getElementById("stx").addEventListener("input", draw); draw();
    }
    // swipe between findings on touch screens
    const cs = document.getElementById("case"); let sx = null, sy = null;
    cs.addEventListener("pointerdown", (e) => { if (e.pointerType !== "mouse" && !e.target.closest("input,a,button")) { sx = e.clientX; sy = e.clientY; } });
    cs.addEventListener("pointerup", (e) => { if (sx == null) return; const dx = e.clientX - sx, dy = e.clientY - sy; sx = null; if (Math.abs(dx) > 60 && Math.abs(dx) > 1.5 * Math.abs(dy)) document.getElementById(dx < 0 ? "cnext" : "cprev").click(); });
    document.addEventListener("keydown", function k(e) { if (!cs.isConnected) return document.removeEventListener("keydown", k); if (/INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)) return; if (e.key === "ArrowRight") document.getElementById("cnext").click(); if (e.key === "ArrowLeft") document.getElementById("cprev").click(); });
    drawMap(); drawCase();
  };

  // ------------------------------------------------------------------ calculator
  const KIND_LABEL = { basic: "Basic pay", da: "Dearness allowance", retaining: "Retaining allowance", other_allowance: "Other allowance (special, etc.)", hra: "House rent allowance (f)", conveyance: "Conveyance (d)", overtime: "Overtime (h)", commission: "Commission (i)", bonus_statutory: "Statutory bonus (a)", amenity_value: "Amenity value (b)", employer_pf_contribution: "Employer PF/pension contribution (c)", special_expenses: "Special expenses (e)", award_settlement: "Award / settlement (g)", gratuity: "Gratuity (j)", retrenchment_retirement: "Retrenchment / retirement (k)", in_kind: "Remuneration in kind" };
  const PRESETS = {
    "Allowance-heavy structure": [["basic", "Basic", 12000], ["hra", "HRA", 15000], ["conveyance", "Conveyance", 8000], ["other_allowance", "Special allowance", 10000, true, false], ["overtime", "Overtime", 5000]],
    "Balanced CTC": [["basic", "Basic", 20000], ["da", "DA", 4000], ["hra", "HRA", 8000], ["other_allowance", "Special allowance", 6000, true, false]],
    "Gratuity month": [["basic", "Basic", 10000], ["hra", "HRA", 30000], ["gratuity", "Gratuity", 50000]],
    "Performance-linked pay": [["basic", "Basic", 15000], ["other_allowance", "Special allowance", 7000, true, false], ["other_allowance", "Performance allowance", 9000, false, true], ["hra", "HRA", 6000]],
  };
  const TOGGLES = {
    epf1952_allowance_test: { label: "EPF Act: 'other allowances'", opts: { universality: "Universality test (Bridge & Roof / Vivekananda 2019)", narrow_similar_allowance: "Narrow: all allowances excluded (rejected 2019)" } },
    coss_50pct_base: { label: "CoSS 50% proviso base", opts: { all_remuneration: "All remuneration incl. (j)(k)", excluding_jk: "Excluding gratuity (j) & retrenchment (k)" } },
    coss_in_kind_base: { label: "In-kind 15% base", opts: { wages_before_in_kind: "Wages before in-kind", total_remuneration: "Total remuneration" } },
    eps_higher_extra: { label: "Higher pension: extra 1.16% on", opts: { excess_over_threshold: "Wages above Rs 15,000 (S.O. 2061(E) text)", excess_over_ceiling: "Wages above current ceiling", whole_wage: "Whole wage (9.49%)" } },
    transition_wage_concept: { label: "Wage concept 21.11.2025 to 28.06.2026", opts: { coss_wages_from_commencement: "CoSS 'wages' from Code commencement", basic_wages_until_2026_schemes: "1952 'basic wages' until the 2026 Schemes" } },
    edli_20pct: { label: "EDLI +20% (para 21(5))", opts: { not_applied: "Not applied", on_subpara_1_3_only: "On sub-paras (1)/(3) only (literal)", on_all: "On all, incl. sub-para (4)" } },
    damages_boundary: { label: "Damages: exactly 2/4 months", opts: { higher_rate: "Higher row", lower_rate: "Lower row" } },
    damages_method: { label: "Damages method", opts: { flat_bracket: "Whole period at bracket rate", slab: "Slab-wise" } },
    eps_prorata: { label: "EPS pensionable wages", opts: { per_ceiling_period: "Pro rata per wage-ceiling period (EPS 2026 para 11/12)", single_ceiling_at_exit: "Single ceiling at exit" } },
  };
  const CALC = { comps: PRESETS["Allowance-heavy structure"].map((r) => ({ kind: r[0], label: r[1], amount: r[2], universal: r[3] !== false, variable_linked: !!r[4] })), as_on: "2026-12-11", member: { age: 35, existing_member: true, eps_member: true, joint_option_pf: false, higher_pension: false }, est: { reduced_rate: false }, interp: Object.assign({}, R.DEFAULT_INTERP), edli: { avg_wages: 30000, avg_balance: 400000, continuous_12m: true }, dmg: { arrears: 100000, months: 2 }, eps: { exit: "2026-12-31", joined: "2002-01-01", avg: 40000, age: 58, higher: false } };
  function traceTable(tr) {
    return `<table class="trace">${tr.map((t) => `<tr><td>${esc(t.step)}${t.interp ? ` <span class="interp">[${esc(t.interp)}]</span>` : ""}</td><td class="num">${t.value == null ? "" : rs(t.value)}</td><td class="small">${(t.cites || []).map((c) => refLink(c, true)).join(", ")}</td></tr>`).join("")}</table>`;
  }
  function toggleUI(keys) {
    return `<div class="grid g2">${keys.map((k) => `<label class="small">${esc(TOGGLES[k].label)}<br><select data-tg="${k}">${Object.entries(TOGGLES[k].opts).map(([v, l]) => `<option value="${v}" ${CALC.interp[k] === v ? "selected" : ""}>${esc(l)}</option>`).join("")}</select></label>`).join("")}</div>`;
  }
  function wireToggles(redraw) { document.querySelectorAll("[data-tg]").forEach((s) => s.addEventListener("change", () => { CALC.interp[s.dataset.tg] = s.value; redraw(); })); }
  routes.calc = function (arg) {
    const [tab, qs] = (arg || "contribution").split("?");
    const conf = qs && qs.startsWith("conf=") ? CONF[qs.slice(5)] : null;
    const t = tab === "wages_coss" || tab === "contribution" ? "wages" : tab === "edli_benefit" ? "edli" : tab === "eps_pension" ? "pension" : tab === "damages" ? "damages" : tab;
    $main.innerHTML = `<h1>Calculator</h1><p class="sub">The same rules run in Python (reference) and in your browser. A parity test checks they agree on every case. Each step cites its provision, and interpretive choices are explicit toggles.</p>
      <div class="banner">Illustrative only. It shows how the rules compute; it is not an assessment or an order. Parameters marked <i>to_verify</i> on the <a href="#/sources">Sources</a> page are still unchecked.</div>
      ${conf ? `<div class="callout">Opened from conflict: <a href="#/conflict/${conf.id}">${esc(conf.title)}</a>. Switch the toggle <span class="mono">${esc(conf.engine.toggle)}</span> to see the difference.</div>` : ""}
      <div class="tabs"><a href="#/calc/wages" class="${t === "wages" ? "on" : ""}">Wages &amp; contributions</a><a href="#/calc/pension" class="${t === "pension" ? "on" : ""}">EPS pension</a><a href="#/calc/edli" class="${t === "edli" ? "on" : ""}">EDLI assurance</a><a href="#/calc/damages" class="${t === "damages" ? "on" : ""}">Damages (para 23)</a></div><div id="calc"></div>`;
    ({ wages: calcWages, pension: calcPension, edli: calcEdli, damages: calcDamages }[t] || calcWages)(document.getElementById("calc"));
  };
  function calcWages(el) {
    const draw = () => {
      const comps = CALC.comps.map((c) => ({ kind: c.kind, label: c.label, amount: Math.round(+c.amount * 100), universal: c.universal, variable_linked: c.variable_linked }));
      const a = R.basicWagesEpf1952(comps, CALC.interp), b = R.wagesCoss(comps, P, CALC.as_on, CALC.interp);
      const d = CALC.as_on;
      let concept, w;
      if (d < "2025-11-21" || (CALC.interp.transition_wage_concept === "basic_wages_until_2026_schemes" && d < "2026-06-29")) { concept = "EPF Act 1952 basic wages + DA + retaining (s.6)"; w = a.result.wages; } else { concept = "CoSS s.2(88) wages"; w = b.result.wages; }
      let c, err = null;
      try { c = R.contribution(d, w, CALC.member, CALC.est, P, CALC.interp); } catch (e) { err = e.message; }
      const total = comps.reduce((s, x) => s + x.amount, 0);
      const diff = b.result.wages - a.result.wages;
      const dates = ["2014-09-01", "2025-11-21", "2026-06-29", "2026-09-17"].concat(d && ["2014-09-01", "2025-11-21", "2026-06-29", "2026-09-17"].indexOf(d) < 0 && d >= "2014-09-01" ? [d] : []).sort();
      const across = dates.map((dd) => { const ww = dd < "2025-11-21" || (CALC.interp.transition_wage_concept === "basic_wages_until_2026_schemes" && dd < "2026-06-29") ? a.result.wages : b.result.wages; try { return { dd, ww, r: R.contribution(dd, ww, CALC.member, CALC.est, P, CALC.interp).result }; } catch (e) { return { dd, ww, r: null }; } });
      el.innerHTML = `
        <div class="grid g2">
          <div class="card"><h3>Pay components (monthly, ₹)</h3>
            <div class="row small">Preset: ${Object.keys(PRESETS).map((k) => `<button data-preset="${esc(k)}">${esc(k)}</button>`).join("")}</div>
            <table class="comp">${CALC.comps.map((c, i) => `<tr><td><select data-i="${i}" data-f="kind">${Object.entries(KIND_LABEL).map(([k, l]) => `<option value="${k}" ${c.kind === k ? "selected" : ""}>${esc(l)}</option>`).join("")}</select></td><td><input type="text" data-i="${i}" data-f="label" value="${esc(c.label)}"></td><td><input type="number" data-i="${i}" data-f="amount" value="${c.amount}" min="0"></td><td class="small">${c.kind === "other_allowance" ? `<label title="Paid universally, necessarily and ordinarily to all"><input type="checkbox" data-i="${i}" data-f="universal" ${c.universal ? "checked" : ""}>universal</label> <label title="Linked to extra output / performance"><input type="checkbox" data-i="${i}" data-f="variable_linked" ${c.variable_linked ? "checked" : ""}>variable</label>` : ""}</td><td><button data-del="${i}" title="Remove">×</button></td></tr>`).join("")}</table>
            <div class="row"><button id="add">+ Add component</button><span class="spacer"></span><span class="small">Total remuneration: <b>${rs(total)}</b></span></div>
          </div>
          <div class="card"><h3>Member &amp; date</h3>
            <div class="grid g2 small">
              <label>As on date<br><input type="date" id="ason" value="${esc(d)}"></label>
              <label>Age<br><input type="number" id="age" value="${CALC.member.age}" min="14" max="80"></label>
              <label><input type="checkbox" id="exist" ${CALC.member.existing_member ? "checked" : ""}> Existing member (not a new joiner)</label>
              <label><input type="checkbox" id="epsm" ${CALC.member.eps_member ? "checked" : ""}> EPS member</label>
              <label><input type="checkbox" id="jo" ${CALC.member.joint_option_pf ? "checked" : ""}> Joint option: PF on actual wages (para 26(6) / 9(4))</label>
              <label><input type="checkbox" id="hp" ${CALC.member.higher_pension ? "checked" : ""}> Higher-pension joint option (EPS)</label>
              <label><input type="checkbox" id="rr" ${CALC.est.reduced_rate ? "checked" : ""}> Establishment in notified 10% class</label>
            </div>
            <h3>Interpretation toggles</h3>${toggleUI(["epf1952_allowance_test", "coss_50pct_base", "coss_in_kind_base", "eps_higher_extra", "transition_wage_concept"])}
          </div>
        </div>
        <div class="grid g2">
          <div class="card"><h3>EPF Act 1952: basic wages (s.2(b) with s.6)</h3><div class="big">${rs(a.result.wages)}</div>${traceTable(a.trace)}</div>
          <div class="card"><h3>Code on Social Security: wages (s.2(88))</h3><div class="big">${rs(b.result.wages)} <span class="small ${diff >= 0 ? "diff-pos" : "diff-neg"}">${diff >= 0 ? "+" : ""}${rs(diff)} vs 1952</span></div>${traceTable(b.trace)}</div>
        </div>
        <div class="grid g2"><div class="chart-card" id="wf"></div><div class="chart-card" id="split"></div></div>
        <div class="card"><h3>Monthly contribution on ${fmtDate(d)} <span class="small muted">(base: ${esc(concept)} = ${rs(w)})</span></h3>
          ${err ? `<div class="banner">${esc(err)}</div>` : `<div class="grid g4">
            <div class="tile"><div class="n">${rs(c.result.ee)}</div><div class="l">Employee share</div></div>
            <div class="tile"><div class="n">${rs(c.result.er_epf)}</div><div class="l">Employer → EPF</div></div>
            <div class="tile"><div class="n">${rs(c.result.er_eps)}</div><div class="l">Employer → EPS</div></div>
            <div class="tile"><div class="n">${rs(c.result.edli + c.result.admin)}</div><div class="l">EDLI ${rs(c.result.edli)} + admin ${rs(c.result.admin)}</div></div></div>
            ${(c.result.flags || []).map((f) => `<div class="banner">${esc(f)}</div>`).join("")}${traceTable(c.trace)}`}
        </div>
        <div class="card"><h3>Same pay across the transition</h3><table><tr><th>Date</th><th>Regime</th><th class="num">Wage base</th><th class="num">Employee</th><th class="num">ER → EPF</th><th class="num">ER → EPS</th><th class="num">EDLI</th></tr>
          ${across.map((x) => `<tr><td>${fmtDate(x.dd)}</td><td class="small">${esc(R.param(P, "regime", x.dd).value)}</td><td class="num">${rs(x.ww)}</td>${x.r ? `<td class="num">${rs(x.r.ee)}</td><td class="num">${rs(x.r.er_epf)}</td><td class="num">${rs(x.r.er_eps)}</td><td class="num">${rs(x.r.edli)}</td>` : `<td colspan="4" class="muted">n/a</td>`}</tr>`).join("")}</table>
          <div class="small muted">The wage concept switches from "basic wages" to CoSS "wages" at Code commencement (or at the 2026 Schemes under the alternative toggle). The ceiling moves from ₹15,000 to ₹25,000 on 17.09.2026.</div></div>`;
      // charts
      const sumK = (pred) => comps.filter(pred).reduce((s2, x) => s2 + x.amount, 0);
      const inKindRaw = sumK((x) => x.kind === "in_kind");
      const R2 = b.result;
      Viz.waterfall(el.querySelector("#wf"), [
        { label: "Total pay", value: total, kind: "start", display: rs(total) },
        { label: "Exclusions (a)-(i)", value: -(R2.excluded_ai || 0), display: "−" + rs(R2.excluded_ai || 0) },
        { label: "Gratuity etc. (j)-(k)", value: -(R2.excluded_jk || 0), display: "−" + rs(R2.excluded_jk || 0) },
        { label: "In-kind", value: -inKindRaw, display: "−" + rs(inKindRaw) },
        { label: "50% add-back", value: R2.addback || 0, display: "+" + rs(R2.addback || 0) },
        { label: "In-kind deemed (15%)", value: R2.in_kind_deemed || 0, display: "+" + rs(R2.in_kind_deemed || 0) },
        { label: "CoSS wages", value: R2.wages, kind: "total", display: rs(R2.wages) },
      ].filter((x) => x.kind || x.value), { title: "How s.2(88) builds 'wages' from this pay" });
      if (c) {
        const r3 = c.result;
        Viz.segmented(el.querySelector("#split"), [
          { label: "Employee share", value: r3.ee, color: "var(--s1)", display: rs(r3.ee) },
          { label: "Employer → EPF", value: r3.er_epf, color: "var(--s2)", display: rs(r3.er_epf) },
          { label: "Employer → EPS", value: r3.er_eps, color: "var(--s3)", display: rs(r3.er_eps) },
          { label: "EDLI", value: r3.edli, color: "var(--s4)", display: rs(r3.edli), ink: "#0b0b0b" },
          { label: "Admin charges", value: r3.admin, color: "var(--s5)", display: rs(r3.admin) },
        ], { title: "Where the monthly money goes on " + fmtDate(d), height: 34 });
        el.querySelector("#split").insertAdjacentHTML("beforeend", `<div style="margin-top:14px"><span class="hero">${rs(r3.ee + r3.er_epf + r3.er_eps + r3.edli + r3.admin)}</span><div class="hero-sub">paid each month on ${rs(w)} of wages. The Central Government adds ${rs(r3.govt_eps || 0)} to EPS (1.16%), not shown in the bar.</div></div>`);
      } else el.querySelector("#split").innerHTML = '<p class="muted">No contribution: see the note below.</p>';
      // wiring
      el.querySelectorAll("[data-i]").forEach((inp) => inp.addEventListener("change", () => { const i = +inp.dataset.i, f = inp.dataset.f; CALC.comps[i][f] = inp.type === "checkbox" ? inp.checked : f === "amount" ? Math.max(0, +inp.value || 0) : inp.value; draw(); }));
      el.querySelectorAll("[data-del]").forEach((b2) => b2.addEventListener("click", () => { CALC.comps.splice(+b2.dataset.del, 1); draw(); }));
      el.querySelectorAll("[data-preset]").forEach((b2) => b2.addEventListener("click", () => { CALC.comps = PRESETS[b2.dataset.preset].map((r) => ({ kind: r[0], label: r[1], amount: r[2], universal: r[3] !== false, variable_linked: !!r[4] })); draw(); }));
      el.querySelector("#add").addEventListener("click", () => { CALC.comps.push({ kind: "other_allowance", label: "New allowance", amount: 0, universal: true, variable_linked: false }); draw(); });
      el.querySelector("#ason").addEventListener("change", (e) => { CALC.as_on = e.target.value || "2026-12-11"; draw(); });
      el.querySelector("#age").addEventListener("change", (e) => { CALC.member.age = +e.target.value; draw(); });
      [["exist", "existing_member"], ["epsm", "eps_member"], ["jo", "joint_option_pf"], ["hp", "higher_pension"]].forEach(([id, k]) => el.querySelector("#" + id).addEventListener("change", (e) => { CALC.member[k] = e.target.checked; draw(); }));
      el.querySelector("#rr").addEventListener("change", (e) => { CALC.est.reduced_rate = e.target.checked; draw(); });
      wireToggles(draw);
    };
    draw();
  }
  function calcPension(el) {
    const E = CALC.eps;
    const draw = () => {
      let r, alt, err = null;
      try {
        r = R.epsPension(E.exit, E.joined, Math.round(E.avg * 100), E.age, P, E.higher, CALC.interp);
        const other = CALC.interp.eps_prorata === "single_ceiling_at_exit" ? "per_ceiling_period" : "single_ceiling_at_exit";
        alt = { mode: other, v: R.epsPension(E.exit, E.joined, Math.round(E.avg * 100), E.age, P, E.higher, Object.assign({}, CALC.interp, { eps_prorata: other })).result.pension };
      } catch (e) { err = e.message; }
      // pension by exit date (same member) to show the effect of ceiling changes
      const exits = ["2014-08-31", "2014-09-30", "2026-06-30", "2026-09-16", "2026-09-30", "2026-12-31", "2027-12-31"].filter((d) => d > E.joined);
      const series = exits.map((d) => { try { return { d, v: R.epsPension(d, E.joined, Math.round(E.avg * 100), 58, P, E.higher, CALC.interp).result.pension }; } catch (e) { return { d, v: null }; } });
      el.innerHTML = `<div class="grid g2"><div class="card"><h3>Member (joined on or after 16.11.1995)</h3><div class="grid g2 small">
        <label>Date of joining<br><input type="date" id="j" value="${esc(E.joined)}"></label>
        <label>Date of exit<br><input type="date" id="x" value="${esc(E.exit)}"></label>
        <label>60-month average wages (₹)<br><input type="number" id="w" value="${E.avg}"></label>
        <label>Age at exit<br><input type="number" id="a" value="${E.age}" min="18" max="80"></label>
        <label><input type="checkbox" id="h" ${E.higher ? "checked" : ""}> Higher-pension joint option (no cap; Sunil Kumar B.)</label></div>
        <h3>Interpretation</h3>${toggleUI(["eps_prorata"])}
        <div class="callout small">EPS 2026 makes pension pro rata for every wage-ceiling period: ₹6,500 to 31.08.2014, ₹15,000 to 16.09.2026, ₹25,000 after. How the wages and the 2-year weightage are allocated is not spelt out. See <a href="#/conflict/cf_eps_prorata_method">the open question</a>. Service breaks, past service (pre-1995) and commutation are not modelled.</div></div>
        <div class="card"><h3>Monthly pension</h3>${err ? `<div class="banner">${esc(err)}</div>` : `<div class="big">${rs(r.result.pension)} <span class="small muted">(${esc(alt.mode.replace(/_/g, " "))}: ${rs(alt.v)})</span></div>${traceTable(r.trace)}`}
        </div></div>
        <div class="grid g2"><div class="chart-card" id="pcomp"></div><div class="chart-card" id="pline"></div></div>
        <div class="card"><h3>Same member, different exit dates (at 58)</h3><table><tr><th>Exit</th><th class="num">Pension</th></tr>${series.map((x) => `<tr><td>${fmtDate(x.d)}</td><td class="num">${x.v == null ? "n/a" : rs(x.v)}</td></tr>`).join("")}</table></div>`;
      if (r && r.result.pension > 0) {
        const parts = []; let lastPw = 0;
        r.trace.forEach((t) => { const m = /^Period from (\d{4})-\d\d-\d\d: (\d+) days/.exec(t.step); if (m) { lastPw = t.value; parts.push({ label: "Service from " + m[1] + " (cap " + rs(t.value) + ")", raw: (t.value * +m[2]) / 365.25 / 70 }); } else if (/^Weightage/.test(t.step)) parts.push({ label: "2-year weightage", raw: (lastPw * 2) / 70 }); });
        const rawTot = parts.reduce((s2, x) => s2 + x.raw, 0) || 1;
        Viz.segmented(el.querySelector("#pcomp"), parts.map((x, i) => ({ label: x.label, value: x.raw, color: Viz.SERIES[i], display: rs(Math.round(x.raw / 100) * 100), ink: i === 3 ? "#0b0b0b" : "#fff" })), { title: "What the pension is made of (before early-pension reduction and minimum)", height: 34 });
        el.querySelector("#pcomp").insertAdjacentHTML("beforeend", `<div style="margin-top:14px"><span class="hero">${rs(r.result.pension)}</span><div class="hero-sub">a month, from ${esc(r.result.eligible_years)} years of eligible service</div></div>`);
      } else el.querySelector("#pcomp").innerHTML = '<p class="muted">No monthly pension (fewer than 10 years of service, or input error).</p>';
      const ordOf = (d) => Math.round(Date.parse(d + "T00:00:00Z") / 86400000);
      const dates = []; for (let y = 2025; y <= 2027; y++) for (let m = 1; m <= 12; m++) ["01", "16"].forEach((dd) => dates.push(`${y}-${String(m).padStart(2, "0")}-${dd}`));
      const mk = (mode) => dates.filter((d) => d > E.joined).map((d) => { let v = null; try { v = R.epsPension(d, E.joined, Math.round(E.avg * 100), 58, P, E.higher, Object.assign({}, CALC.interp, { eps_prorata: mode })).result.pension; } catch (e) {} return { x: ordOf(d), y: v, label: "Exit " + fmtDate(d) }; });
      if (dates.some((d) => d > E.joined)) Viz.line(el.querySelector("#pline"), [
        { name: "Pro rata per period", color: "var(--s1)", points: mk("per_ceiling_period") },
        { name: "Single ceiling at exit", color: "var(--s2)", points: mk("single_ceiling_at_exit"), dash: true },
      ], { title: "Monthly pension by date of exit (same member, at 58)", step: true, yFmt: (v) => rs(Math.round(v / 100) * 100), padR: 150,
        xTicks: ["2025-01-01", "2025-07-01", "2026-01-01", "2026-07-01", "2027-01-01", "2027-07-01"].map((d) => ({ x: ordOf(d), label: d.slice(0, 7) })),
        markers: [{ x: ordOf("2026-09-17"), label: "Ceiling ₹25,000" }] });
      [["j", "joined"], ["x", "exit"]].forEach(([id, k]) => el.querySelector("#" + id).addEventListener("change", (e) => { E[k] = e.target.value; draw(); }));
      el.querySelector("#w").addEventListener("change", (e) => { E.avg = +e.target.value; draw(); });
      el.querySelector("#a").addEventListener("change", (e) => { E.age = +e.target.value; draw(); });
      el.querySelector("#h").addEventListener("change", (e) => { E.higher = e.target.checked; draw(); });
      wireToggles(draw);
    };
    draw();
  }
  function calcEdli(el) {
    const draw = () => {
      let r, err = null;
      try { r = R.edliBenefit(CALC.as_on, Math.round(CALC.edli.avg_wages * 100), Math.round(CALC.edli.avg_balance * 100), CALC.edli.continuous_12m, P, CALC.interp); } catch (e) { err = e.message; }
      el.innerHTML = `<div class="grid g2"><div class="card"><h3>Inputs</h3><div class="grid g2 small">
        <label>Date of death<br><input type="date" id="d" value="${esc(CALC.as_on)}"></label>
        <label>Average monthly wages, last 12 months (₹)<br><input type="number" id="w" value="${CALC.edli.avg_wages}"></label>
        <label>Average PF balance, last 12 months (₹)<br><input type="number" id="b" value="${CALC.edli.avg_balance}"></label>
        <label><input type="checkbox" id="c" ${CALC.edli.continuous_12m ? "checked" : ""}> Continuous employment for 12 months (60-day gaps ignored)</label></div>
        <h3>Interpretation</h3>${toggleUI(["edli_20pct"])}</div>
        <div class="card"><h3>Assurance benefit</h3>${err ? `<div class="banner">${esc(err)}</div>` : `<div class="hero">${rs(r.result.benefit)}</div>${traceTable(r.trace)}`}</div></div>
        <div class="chart-card" id="eline"></div>`;
      const pts = (mode) => { const out = []; for (let wg = 0; wg <= 40000; wg += 1000) { let v = null; try { v = R.edliBenefit(CALC.as_on, wg * 100, Math.round(CALC.edli.avg_balance * 100), CALC.edli.continuous_12m, P, Object.assign({}, CALC.interp, { edli_20pct: mode })).result.benefit; } catch (e) {} out.push({ x: wg, y: v, label: "Average wages " + rs(wg * 100) }); } return out; };
      let ceil = 0; try { ceil = +R.param(P, "wage_ceiling", CALC.as_on).value; } catch (e) {}
      Viz.line(el.querySelector("#eline"), [
        { name: "+20% not applied", color: "var(--s1)", points: pts("not_applied") },
        { name: "+20% on all (incl. (4))", color: "var(--s2)", points: pts("on_all"), dash: true },
      ], { title: "Assurance benefit by average wages, at this average balance", yFmt: (v) => rs(Math.round(v / 100) * 100), padR: 160, width: 900,
        xTicks: [0, 10000, 20000, 30000, 40000].map((x) => ({ x, label: "₹" + x.toLocaleString("en-IN") })), markers: ceil ? [{ x: ceil, label: "Wage ceiling" }] : [] });
      el.querySelector("#d").addEventListener("change", (e) => { CALC.as_on = e.target.value; draw(); });
      el.querySelector("#w").addEventListener("change", (e) => { CALC.edli.avg_wages = +e.target.value; draw(); });
      el.querySelector("#b").addEventListener("change", (e) => { CALC.edli.avg_balance = +e.target.value; draw(); });
      el.querySelector("#c").addEventListener("change", (e) => { CALC.edli.continuous_12m = e.target.checked; draw(); });
      wireToggles(draw);
    };
    draw();
  }
  function calcDamages(el) {
    const draw = () => {
      let r, err = null;
      try { r = R.damages(CALC.as_on, Math.round(CALC.dmg.arrears * 100), CALC.dmg.months, CALC.interp); } catch (e) { err = e.message; }
      el.innerHTML = `<div class="grid g2"><div class="card"><h3>Inputs</h3><div class="grid g2 small">
        <label>Date (defaults from 14.06.2024)<br><input type="date" id="d" value="${esc(CALC.as_on)}"></label>
        <label>Arrears (₹)<br><input type="number" id="a" value="${CALC.dmg.arrears}"></label>
        <label>Months of delay<br><input type="number" id="m" value="${CALC.dmg.months}" min="0"></label></div>
        <h3>Interpretation</h3>${toggleUI(["damages_boundary", "damages_method"])}
        <div class="callout small">The para 23 Table has rows for "less than two months", "more than two and less than four" and "more than four", so exactly 2 or 4 months falls in no row. See <a href="#/conflict/cf_damages_table_gaps">the gap</a>. Whether damages are discretionary at all is before a larger bench (<a href="#/case/sc_2026_kiidc">KIIDC, 2026</a>).</div></div>
        <div class="card"><h3>Damages</h3>${err ? `<div class="banner">${esc(err)}</div>` : `<div class="big">${rs(r.result.damages)}</div>${traceTable(r.trace)}`}
        </div></div><div class="chart-card" id="dline"></div>`;
      el.querySelector("#d").addEventListener("change", (e) => { CALC.as_on = e.target.value; draw(); });
      const dpts = (meth) => { const out = []; for (let m = 0; m <= 24; m++) { let v = null; try { v = R.damages(CALC.as_on, Math.round(CALC.dmg.arrears * 100), m, Object.assign({}, CALC.interp, { damages_method: meth })).result.damages; } catch (e) {} out.push({ x: m, y: v, label: m + " month" + (m === 1 ? "" : "s") + " of delay" }); } return out; };
      Viz.line(el.querySelector("#dline"), [
        { name: "Whole period at bracket rate", color: "var(--s1)", points: dpts("flat_bracket") },
        { name: "Slab-wise", color: "var(--s2)", points: dpts("slab"), dash: true },
      ], { title: "Damages on " + rs(Math.round(CALC.dmg.arrears * 100)) + " of arrears, by months of delay", step: true, yFmt: (v) => rs(Math.round(v / 100) * 100), padR: 190, width: 900,
        xTicks: [0, 2, 4, 6, 12, 18, 24].map((x) => ({ x, label: x + " m" })), markers: [{ x: 2, label: "gap: exactly 2" }, { x: 4, label: "gap: exactly 4" }] });
      el.querySelector("#a").addEventListener("change", (e) => { CALC.dmg.arrears = +e.target.value; draw(); });
      el.querySelector("#m").addEventListener("change", (e) => { CALC.dmg.months = Math.max(0, Math.round(+e.target.value)); draw(); });
      wireToggles(draw);
    };
    draw();
  }

  // ------------------------------------------------------------------ graph explorer (2D force layout on canvas)
  routes.graph = function () {
    $main.innerHTML = `<h1>Provision network</h1><p class="sub">Every provision of the eight instruments on one ring, with cross-references read from the Akoma Ntoso &lt;ref&gt; elements, old → new mappings, judgments, clarifications and Catala scopes. Hover to light up connections; click to pin, click again to open.</p>
      <div class="row small" style="margin-bottom:8px"><button class="chip on" id="gm-w">Radial wiring</button><button class="chip" id="gm-f">Force layout (with circulars)</button></div>
      <div id="gwrap"></div>`;
    const wiring = () => {
      document.getElementById("gwrap").innerHTML = `<div class="stage full"><div class="stage-bar"><div class="chips" id="wlayers"></div><input id="wsearch" type="search" placeholder="Find a provision, e.g. 7A, para 23, wages"></div><div class="stage-canvas"><canvas id="wcv"></canvas><div class="wpanel" id="wpanel"></div></div></div>`;
      drawWiring(document.getElementById("wcv"), { panel: document.getElementById("wpanel"), layers: document.getElementById("wlayers"), search: document.getElementById("wsearch"), onCatala: () => { location.hash = "#/"; } });
    };
    const force = () => {
      document.getElementById("gwrap").innerHTML = `<div class="row card small"><label><input type="checkbox" id="sg"> include suggested edges (similarity &amp; keywords)</label><label><input type="checkbox" id="lb" checked> labels</label><span class="spacer"></span><span class="legend"><span><i style="background:var(--s1)"></i>1952-era provision</span><span><i style="background:var(--s2)"></i>Code / 2026 provision</span><span><i style="background:var(--s3)"></i>notification</span><span><i style="background:var(--s4)"></i>judgment</span><span><i style="background:var(--s5)"></i>circular</span><span><i style="background:var(--critical)"></i>conflict</span></span></div><canvas id="graph"></canvas>`;
      const cv = document.getElementById("graph"); let stop = false;
      const build = () => { stop = true; setTimeout(() => { stop = false; runGraph(cv, document.getElementById("sg").checked, () => stop, () => document.getElementById("lb").checked); }, 30); };
      document.getElementById("sg").addEventListener("change", build); document.getElementById("lb").addEventListener("change", build);
      build();
    };
    const gw = document.getElementById("gm-w"), gf = document.getElementById("gm-f");
    gw.onclick = () => { gw.classList.add("on"); gf.classList.remove("on"); wiring(); };
    gf.onclick = () => { gf.classList.add("on"); gw.classList.remove("on"); force(); };
    wiring();
  };
  function runGraph(cv, withSuggested, stopped, labels) {
    const dpr = window.devicePixelRatio || 1; const W = cv.clientWidth, H = cv.clientHeight; cv.width = W * dpr; cv.height = H * dpr;
    const ctx = cv.getContext("2d"); ctx.scale(dpr, dpr);
    const norm = (r) => { if (r.startsWith("conflict:") || r.startsWith("case:") || r.startsWith("circular:") || r.startsWith("instrument:") || r.startsWith("notification:")) return r; const p = provParts(r); return p.ins + "__" + p.eid; };
    const es = M.edges.filter((e) => (withSuggested || e.status !== "suggested") && !e.from.startsWith("instrument:")).map((e) => ({ s: norm(e.from), t: norm(e.to.startsWith("cf_") ? "conflict:" + e.to : e.to), e }));
    const nodes = {}; const node = (id) => (nodes[id] = nodes[id] || { id, x: W / 2 + (Math.random() - 0.5) * W * 0.6, y: H / 2 + (Math.random() - 0.5) * H * 0.6, vx: 0, vy: 0, deg: 0 });
    es.forEach((l) => { node(l.s).deg++; node(l.t).deg++; });
    const N = Object.values(nodes);
    const cssv = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
    const C = { old: cssv("--s1"), neu: cssv("--s2"), notif: cssv("--s3"), judg: cssv("--s4"), circ: cssv("--s5"), conf: cssv("--critical"), ink: cssv("--ink"), edge: cssv("--axis") };
    const color = (id) => id.startsWith("case:") ? C.judg : id.startsWith("circular:") ? C.circ : id.startsWith("conflict:") ? C.conf : id.startsWith("notification:") ? C.notif : /(coss_2020|_2026)/.test(id) ? C.neu : C.old;
    const label = (id) => id.startsWith("case:") ? (CASE[id.slice(5)] || {}).title.split(" v. ")[0] : id.startsWith("conflict:") ? id.slice(9) : id.startsWith("circular:") ? "circ " + id.slice(9, 24) : id.startsWith("notification:") ? (INS[id.slice(13)] || {}).short : (M.prov_head[id] || id).split(":")[0];
    let view = { x: 0, y: 0, k: 1 }; let hover = null; let iter = 0;
    function tick() {
      const k = 0.02, rep = 900;
      for (let i = 0; i < N.length; i++) for (let j = i + 1; j < N.length; j++) {
        const a = N[i], b = N[j]; let dx = a.x - b.x, dy = a.y - b.y; let d2 = dx * dx + dy * dy + 0.01; if (d2 > 90000) continue;
        const f = rep / d2; dx *= f; dy *= f; a.vx += dx; a.vy += dy; b.vx -= dx; b.vy -= dy;
      }
      es.forEach((l) => { const a = nodes[l.s], b = nodes[l.t]; const dx = b.x - a.x, dy = b.y - a.y; const d = Math.sqrt(dx * dx + dy * dy) || 1; const f = (d - 60) * k; a.vx += (dx / d) * f; a.vy += (dy / d) * f; b.vx -= (dx / d) * f; b.vy -= (dy / d) * f; });
      N.forEach((n) => { n.vx += (W / 2 - n.x) * 0.002; n.vy += (H / 2 - n.y) * 0.002; n.vx *= 0.6; n.vy *= 0.6; n.x += Math.max(-8, Math.min(8, n.vx)); n.y += Math.max(-8, Math.min(8, n.vy)); });
    }
    function draw() {
      ctx.save(); ctx.clearRect(0, 0, W, H); ctx.translate(view.x, view.y); ctx.scale(view.k, view.k);
      es.forEach((l) => { const a = nodes[l.s], b = nodes[l.t]; ctx.strokeStyle = C.edge; ctx.globalAlpha = l.e.status === "suggested" ? 0.35 : l.e.rel === "maps_to" ? 0.9 : 0.6; ctx.lineWidth = l.e.rel === "maps_to" ? 1.6 : 1; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }); ctx.globalAlpha = 1;
      N.forEach((n) => { const r = 3 + Math.min(9, Math.sqrt(n.deg) * 1.6); ctx.fillStyle = color(n.id); ctx.beginPath(); ctx.arc(n.x, n.y, r, 0, 7); ctx.fill(); ctx.strokeStyle = cssv("--surface"); ctx.lineWidth = 2; ctx.stroke(); if (n === hover) { ctx.strokeStyle = C.ink; ctx.stroke(); } });
      if (labels()) { ctx.fillStyle = C.ink; ctx.font = 10 / Math.max(0.6, view.k) + "px Segoe UI"; N.filter((n) => n.deg >= 3 || n === hover || !n.id.startsWith("circular:")).forEach((n) => ctx.fillText(label(n.id) || "", n.x + 7, n.y + 3)); }
      ctx.restore();
    }
    function loop() { if (stopped() || !cv.isConnected) return; if (iter < 400) { tick(); iter++; } draw(); requestAnimationFrame(loop); }
    loop();
    const toWorld = (e) => { const r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left - view.x) / view.k, y: (e.clientY - r.top - view.y) / view.k }; };
    const pick = (p) => N.find((n) => (n.x - p.x) ** 2 + (n.y - p.y) ** 2 < 64 / view.k);
    let drag = null;
    cv.onmousedown = (e) => (drag = { x: e.clientX - view.x, y: e.clientY - view.y, moved: false });
    cv.onmousemove = (e) => { if (drag) { view.x = e.clientX - drag.x; view.y = e.clientY - drag.y; drag.moved = true; return; } hover = pick(toWorld(e)); if (hover) tip.show(esc(hover.id.startsWith("case:") ? CASE[hover.id.slice(5)].title : hover.id.startsWith("conflict:") ? CONF[hover.id.slice(9)].title : hover.id.startsWith("circular:") ? (CIRC[hover.id.slice(9)] || { title: hover.id }).title : M.prov_head[hover.id] || hover.id), e); else tip.hide(); };
    cv.onmouseup = (e) => { const wasDrag = drag && drag.moved; drag = null; if (wasDrag) return; const n = pick(toWorld(e)); if (!n) return; const id = n.id; location.hash = id.startsWith("case:") ? "#/case/" + id.slice(5) : id.startsWith("conflict:") ? "#/conflict/" + id.slice(9) : id.startsWith("circular:") ? "#/circular/" + id.slice(9) : id.startsWith("notification:") ? "#/sources" : "#/p/" + id; };
    cv.onwheel = (e) => { e.preventDefault(); const f = e.deltaY < 0 ? 1.12 : 1 / 1.12; const r = cv.getBoundingClientRect(); const mx = e.clientX - r.left, my = e.clientY - r.top; view.x = mx - (mx - view.x) * f; view.y = my - (my - view.y) * f; view.k *= f; };
    loadCircs();
  }

  // ------------------------------------------------------------------ sources & about
  routes.sources = function () {
    $main.innerHTML = `<h1>Sources &amp; parameters</h1><p class="sub">Every file the build uses, with its official URL and SHA-256. Authority: <b>primary</b> (Gazette / court / EPFO original), <b>official_consolidation</b> (government website consolidated text), <b>secondary</b> (locator only, never quoted as law).</p>
      <h2>Dated parameters used by the calculator</h2>
      <table><tr><th>Parameter</th><th>From</th><th>Value</th><th>Authority</th><th>Status</th></tr>${Object.entries(P).map(([k, v]) => v.segments.map((s, i) => `<tr><td>${i ? "" : `<b>${esc(v.label)}</b><div class="mono small muted">${k}</div>`}</td><td>${fmtDate(s.from)}</td><td><b>${esc(s.value)}</b></td><td class="small">${refLink(s.authority.split(" ")[0])} ${s.authority.includes(" ") ? esc(s.authority.split(" ").slice(1).join(" ")) : ""}${s.note ? `<div class="muted">${esc(s.note)}</div>` : ""}</td><td>${statusChip(s.status)}</td></tr>`).join("")).join("")}</table>
      <h2>Source files</h2>
      <table><tr><th>Id</th><th>Title</th><th>Authority</th><th>SHA-256</th></tr>${M.sources.map((s) => `<tr id="src-${esc(s.id)}"><td class="mono small">${esc(s.id)}</td><td><a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.title)}</a><div class="small muted">${esc(s.publisher || "")} · fetched ${esc(s.fetched || "")} · ${esc(s.file)}</div></td><td>${chip(s.authority, s.authority === "primary" ? "ok" : s.authority === "secondary" ? "warn" : "info")}</td><td class="mono small" title="${esc(s.sha256 || "")}">${esc((s.sha256 || "").slice(0, 16))}…</td></tr>`).join("")}</table>`;
  };
  routes.source = function (id) { routes.sources(); setTimeout(() => { const r = document.getElementById("src-" + id); if (r) { r.scrollIntoView({ block: "center" }); r.style.background = "var(--accent-weak)"; } }, 50); };
  function aboutWhy() {
    const st = M.stats, F = M.conflicts, nProv = Object.keys(M.prov_head).length;
    const xr = M.edges.filter((e) => e.rel === "refers_to").length, lin = M.edges.filter((e) => e.rel === "maps_to" && e.status === "curated").length;
    const byM = Object.keys(METHODS).map((k) => [k, F.filter((c) => (c.found_by || []).includes(k)).length]).filter((x) => x[1]);
    const themes = [...new Set(M.cases.flatMap((c) => c.themes || []))];
    return `<section class="about-why">
      <div class="w-kicker">In plain terms</div>
      <h2 class="w-h2">What Nidhi-Lex is, and how it finds problems in the law</h2>
      <div class="layers" style="margin:10px 0 16px">
        <div class="layer l-text"><span class="lk">Law covered</span><b>${nProv}</b> provisions<br><span>8 instruments, 1952 to 2026; ${st.amendment_events} amendments traced</span></div>
        <div class="layer l-link"><span class="lk">Connections</span><b>${xr + lin}</b> links<br><span>${xr} cross-references, ${lin} old → new mappings</span></div>
        <div class="layer l-rule"><span class="lk">Interpretation</span><b>${M.cases.length}</b> judgments<br><span>${st.circulars.toLocaleString("en-IN")} EPFO circulars indexed, ${st.circulars_read} read in depth</span></div>
        <div class="layer l-find"><span class="lk">Findings</span><b>${F.length}</b> clarifications<br><span>${F.filter((c) => c.severity === "high").length} high severity, ${F.filter((c) => c.status === "confirmed").length} confirmed by review</span></div>
      </div>
      <div class="grid g2">
        <div class="card"><h3>What it covers</h3>
          <p>The EPF &amp; MP Act 1952 with its three Schemes (EPF 1952, EPS 1995, EDLI 1976), the Code on Social Security 2020 that replaced them, and the three 2026 Schemes made under the Code. Around them sit the Gazette notifications that set ceilings and rates, the EPFO circulars that tell field offices how to apply them, and the judgments that interpret the key words: what counts as <i>wages</i>, who is an <i>employee</i>, how <i>international workers</i> are treated, and when <i>damages</i> are discretionary${themes.length ? ` (themes covered: ${esc(themes.slice(0, 8).join(", ").replace(/_/g, " "))})` : ""}.</p>
          <p>Each provision has a page showing its text, what it amended, what replaced it, what refers to it, which judgments read it, and which circulars apply it.</p></div>
        <div class="card"><h3>What a policy maker can do with it</h3><ul>
          <li><b>Trace a rule</b> from the 1952 Act to the Code and the 2026 Schemes, and see what was dropped on the way.</li>
          <li><b>See the knock-on effects</b> of a change: the network shows every provision that leans on a definition such as s.2(88) "wages".</li>
          <li><b>Put a number on an ambiguity</b>: where the text can be read two ways, both readings are computed for the same member, in rupees.</li>
          <li><b>List the points to clarify</b> before claim waves and audits, with the evidence and the question that needs a decision.</li></ul></div>
      </div>
      <div class="card"><h3>How the contradictions are found</h3>
        <p>Machines flag, people decide. The law is turned into data first, so that checks a reviewer would never have time to do by hand can run over every clause on every build. Each finding records how it was found:</p>
        <table class="small"><tr><th>Method</th><th>What it does</th><th class="num">Findings</th></tr>
          ${byM.map(([k, n]) => `<tr><td><span class="hf-tech">${esc(METHODS[k].tech)}</span><b>${esc(METHODS[k].label)}</b></td><td>${esc(METHODS[k].what)}</td><td class="num">${n}</td></tr>`).join("")}</table>
        <p class="small muted">A finding can come from more than one method, so the column adds up to more than ${F.length}.</p>
        <p>Everything a machine flags is checked against the official text before it goes in the register, and it stays "suspected" until a reviewer confirms it. Checking catches errors. For example, the EDLI +20% clause first looked like a renumbering slip, but the 1976 text showed that the 2026 wording is a faithful carry-over, and the entry was corrected.</p></div>
      <div class="card"><h3>Why Akoma Ntoso and Catala</h3>
        <p><b>Akoma Ntoso</b> is the international standard (OASIS, used by the UN, the EU and several parliaments) for publishing legislation as data. Think of it as giving every clause a permanent address and a date stamp. "Paragraph 23 of the EPF Scheme 2026, as it stood on 1 July 2026" becomes something a computer can find, link to and compare, the way a spreadsheet cell can be referred to by its address. That is what makes the network, the amendment history and the cross-reference check possible.</p>
        <p><b>Catala</b> is a language built with lawyers in France for tax and benefit rules. Think of it as a spreadsheet formula written beside the paragraph it implements, in the same order and with the same exceptions. Unlike a spreadsheet, it refuses to give an answer when the law leaves a case undecided, and that refusal is exactly how gaps surface. Its results are tested against worked examples computed by hand.</p>
        <p><b>Lean</b> was considered and not made the backbone. It is a tool for proving mathematical statements, such as "this rounding is always correct". That is useful, but narrow: it says nothing about what a paragraph replaced, what it refers to, or what it costs a member. A small set of Lean proofs is kept as a background check on the arithmetic.</p></div>
      <div class="card"><h3>Next phase</h3><ul>
        <li><b>More judgments</b>, especially Supreme Court and High Court decisions on the core definitions (wages, employee, contractor's workers, international workers, damages and interest), and <b>conflicting decisions</b> between High Courts, each linked to the provision it reads.</li>
        <li>Confirmation of the suspected findings by EPFO reviewers, and the gazetted texts of the notifications still marked "to verify".</li>
        <li>More circulars read in depth and linked to the provisions they implement.</li></ul></div>
    </section>`;
  }
  routes.about = function () {
    $main.innerHTML = `<h1>Method &amp; limits</h1>
      ${aboutWhy()}
      <div class="card"><h3>Three layers</h3><ul>
        <li><b>Akoma Ntoso 3.0</b> (OASIS LegalDocML) for text and structure. Every instrument is generated as <span class="mono">akn/&lt;id&gt;.xml</span> with FRBR identifiers, a lifecycle, and passive modifications (the amendment lineage). Each file is validated against the official schema on every build.</li>
        <li><b>Executable rules.</b> Python reference engine (<span class="mono">engine/py/ssrules.py</span>), a browser port (<span class="mono">engine/js/ssrules.js</span>) checked by a parity test, and a Catala literate specification (<span class="mono">catala/</span>) compiled in CI.</li>
        <li><b>Knowledge graph.</b> Curated YAML (<span class="mono">knowledge/</span>) for judgments, circular links, the crosswalk, clarifications and parameters. Each claim carries a review status and cites its source.</li></ul></div>
      <div class="card"><h3>What this is not</h3><ul>
        <li>Not an official text. Gazette notifications and authenticated copies prevail.</li>
        <li>Not an assessment, order or legal advice. The calculator shows a reading of the rules, with its assumptions exposed as toggles.</li>
        <li>Holdings are short summaries in our own words. Read the judgment before relying on any of them.</li>
        <li>Items marked <i>suspected</i>, <i>ai_read</i>, <i>secondary</i> or <i>to_verify</i> have not been confirmed by a domain reviewer.</li></ul></div>
      <div class="card"><h3>Known gaps in this build</h3><ul>
        <li>The 1952-era Schemes come from EPFO's web consolidation, which has no amendment notes and may be abridged (for example, EPS para 43A is missing).</li>
        <li>Point-in-time text is reconstructed only as amendment notes. Full historical versions are not yet replayed.</li>
        <li>Pension covers members who joined on or after 16.11.1995, with continuous service. Past-service pension, breaks, commutation and family pension are not encoded.</li>
        <li>Only ${M.circular_links.length} circulars have been read; ${M.stats.circulars_policy} more are flagged as policy-relevant by title.</li></ul></div>`;
  };

  // sidebar: collapsible rail on desktop, drawer on tablet/phone
  const isNarrow = () => window.matchMedia("(max-width: 1100px)").matches;
  const setMin = (v) => { document.body.classList.toggle("nav-min", v); try { localStorage.setItem("nl-nav-min", v ? "1" : "0"); } catch (e) {} document.getElementById("collapse").setAttribute("aria-label", v ? "Expand sidebar" : "Collapse sidebar"); };
  try { if (localStorage.getItem("nl-nav-min") === "1") setMin(true); } catch (e) {}
  document.getElementById("collapse").addEventListener("click", () => setMin(!document.body.classList.contains("nav-min")));
  const setOpen = (v) => { document.body.classList.toggle("nav-open", v); document.getElementById("burger").setAttribute("aria-expanded", v); };
  document.getElementById("burger").addEventListener("click", () => setOpen(!document.body.classList.contains("nav-open")));
  document.getElementById("scrim").addEventListener("click", () => setOpen(false));
  document.querySelectorAll("nav.side a").forEach((a) => a.addEventListener("click", () => { if (isNarrow()) setOpen(false); }));
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") setOpen(false);
    if (e.key === "\\" && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName) && !isNarrow()) setMin(!document.body.classList.contains("nav-min"));
  });
  const themeBtn = document.getElementById("theme");
  const applyTheme = (t) => { if (t === "auto") document.documentElement.removeAttribute("data-theme"); else document.documentElement.setAttribute("data-theme", t); themeBtn.textContent = "Theme: " + t; };
  let theme = "auto"; try { theme = localStorage.getItem("nl-theme") || "auto"; } catch (e) {}
  applyTheme(theme);
  themeBtn.addEventListener("click", () => { theme = { auto: "light", light: "dark", dark: "auto" }[theme]; try { localStorage.setItem("nl-theme", theme); } catch (e) {} applyTheme(theme); route(); });
  // page modules (js/finance.js) register their routes through this hook; first render once every script has run
  window.NL = { routes, esc, chip, statusChip, refLink, fmtDate, main: $main, SRC, M };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", route); else route();
})();
