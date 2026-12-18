/* Nidhi-Lex: first-visit guide. A short tour of the public pages on the first visit to the overview, and a staff tour the
   first time the staff pages open (or from the last card of the site tour). The "Tour" button at the top runs it again.
   Each step highlights one tab and shades the rest. Esc skips; arrow keys move. Seen/skipped is remembered in this browser. */
(function () {
  "use strict";
  const NL = window.NL;
  if (!NL) return;
  const KEY = { site: "nl-tour-site", staff: "nl-tour-staff" };
  const nav = (r) => `nav.side a[data-r="${r}"]`;

  const SITE = [
    { t: "Welcome to Nidhi-Lex", x: "It links the EPF & MP Act 1952, the Code on Social Security 2020 and the 2026 Schemes provision by provision, and cites a source for every statement. Two minutes to see around." },
    { el: nav(""), t: "Overview", x: "The whole system on one ring: every provision, cross-reference and old-to-new mapping. Start here." },
    { el: nav("instruments"), t: "Instruments", x: "Read any Act, Scheme or Rules. Cross-references are links, and amendments carry their dates." },
    { el: nav("transition"), t: "Transition map", x: "Where each 1952-era provision went under the Code and the 2026 Schemes." },
    { el: nav("cases"), t: "Judgments", x: "Court rulings that shape how a provision is read, placed beside the provision." },
    { el: nav("calc"), t: "Calculator", x: "Contributions and benefits under the old and new rules, with the paragraph behind each figure." },
    { el: nav("conflicts"), t: "Clarifications register", x: "Drafting and implementation points that need a clarification, each with its evidence. \"Suspected\" means not yet confirmed." },
    { el: nav("stories"), t: "Area stories", x: "Short illustrated stories (International Workers, Joint Declaration, Exemption): from the Code down to today's circulars, every statement referenced." },
    { el: nav("sources"), t: "Sources & parameters", x: "Every source document with its fingerprint, and dated values such as the wage ceiling." },
    { el: "#gate-badge", when: () => document.querySelector(".locked-link") && !document.body.classList.contains("nl-unlocked"), t: "Staff pages", x: "Tabs with a lock are for EPFO staff. Open them with the weekly access key shared within EPFO." },
    { el: ".tour-btn", t: "Take the tour again", x: "This button runs the tour again at any time.", last: true },
  ];
  const STAFF = [
    { t: "Staff pages are open", x: "A quick look at every tab the access key opens: the Board's memory, the full text, circulars, knowledge releases and EPFO finances. Your access stays in this browser until the date shown at the foot of the menu." },
    { el: nav("brain"), t: "The Board's memory", x: "Every CBT and EC agenda item since 1953, tied to the law it cites and the circulars that followed." },
    { el: nav("brain/loom"), t: "Board and Head Office", x: "Board meetings above, Head Office circulars below by division: a thread runs from each decision to the circulars that carried it out." },
    { el: nav("brain/law"), t: "Law in practice", x: "How often each provision is cited in Board papers, circulars, manuals, reports and accounts, beside its amendments. Click one for its trail." },
    { el: nav("brain/search"), t: "Find a decision", x: "Search Board and EC decisions by words, body and topic." },
    { el: nav("text"), t: "Search the full text", x: "About 1.9 lakh pages of circulars, CBT/EC papers, Annual Reports and manuals. Use \"exact phrase\", OR, and pens* for a prefix. Results open on the page, words highlighted." },
    { el: nav("lineage"), t: "How instructions change", x: "Which circular supersedes, amends or clarifies which: the chain behind the instructions in force." },
    { el: nav("circs"), t: "Circulars index", x: "All 10,026 circulars by division and topic, with the provisions each one cites. Each is also kept as an Akoma Ntoso record with its amendments." },
    { el: nav("stories"), t: "Area stories", x: "The links in each story now open the circulars and Board items behind it." },
    { el: nav("master"), t: "Code readiness & Master Circulars", x: "What each area's Master Circular has to carry forward under the Code, following the DARPG OM of 22.03.2022." },
    { el: nav("kis"), t: "Knowledge releases", x: "Every change to the knowledge base is versioned, explained and sealed in a numbered release. Nothing changes silently." },
    { el: nav("kis"), t: "The law as on a date", x: "On the same page, pick a date to see which provisions of each Act and Scheme were in force then, and which circulars applied." },
    { el: nav("kis"), t: "Review and sign-off", x: "Each record shows who has reviewed it, by role: the division first, then Head Office approval. A sign-off holds only for the version it was given on." },
    { el: nav("fin/story"), t: "EPFO finances: the story", x: "Seventy-three years of one fund, from the audited accounts since 1952." },
    { el: nav("fin/q"), t: "Questions", x: "Start from a question a trustee or officer would ask; each answer sits beside the law, the Board's decision and what the figures cannot tell." },
    { el: nav("fin/flow"), t: "Money flow", x: "Where the money comes from and where it goes, across EPF, EPS, EDLI and the Administration Account." },
    { el: nav("fin/interest"), t: "Interest rate brief", x: "How the EPF rate has moved since 1952 and how each year's rate is arrived at." },
    { el: nav("fin/admin"), t: "Administration account", x: "What it costs to run EPFO, what pays for it, and how the administrative charge has tracked the cost." },
    { el: nav("fin/findings"), t: "Pre-audit checks", x: "Consistency checks on EPFO's published numbers (restatements, mismatched tables, series breaks), best settled before an auditor or court raises them." },
    { el: nav("fin/data"), t: "Download the data", x: "Every figure behind these pages as one Excel workbook, or a CSV per sheet." },
    { el: "#gate-badge", when: () => !!document.getElementById("gate-lock"), t: "Lock when you leave", x: "On a shared computer, press Lock. Next week's key replaces this one for everyone." },
    { el: ".tour-btn", t: "Tour, any time", x: "This button runs the tours again. The staff tour is offered at the end of the site tour.", last: true },
  ];

  const seen = (k) => { try { return !!localStorage.getItem(KEY[k]); } catch (e) { return true; } };
  const mark = (k, v) => { try { localStorage.setItem(KEY[k], v); } catch (e) { /* private mode */ } };
  const staffOpen = () => !!document.querySelector(nav("brain")) && (!document.querySelector(".locked-link") || document.body.classList.contains("nl-unlocked"));
  const narrow = () => window.matchMedia("(max-width: 1100px)").matches;

  let ui = null;
  function run(kind, at = 0) {
    stop(false);
    const steps = (kind === "staff" ? STAFF : SITE).filter((s) => (!s.when || s.when()) && (!s.el || document.querySelector(s.el)));
    let i = Math.min(at, steps.length - 1);
    const back = document.createElement("div"); back.className = "tour-back";
    const spot = document.createElement("div"); spot.className = "tour-spot";
    const card = document.createElement("div"); card.className = "tour-card";
    card.setAttribute("role", "dialog"); card.setAttribute("aria-modal", "true"); card.setAttribute("aria-labelledby", "tour-h"); card.tabIndex = -1;
    document.body.append(back, spot, card);
    const prevFocus = document.activeElement;
    ui = { back, spot, card, kind, prevFocus, done: false };

    function place() {
      const s = steps[i], el = s.el && document.querySelector(s.el);
      if (el && el.closest("nav.side") && narrow() && !document.body.classList.contains("nav-open")) {
        document.body.classList.add("nav-open");          // the drawer slides in; measure once it has arrived
        spot.style.display = "none";
        setTimeout(place, 280);
        return;
      }
      if (narrow() && !(el && el.closest("nav.side"))) document.body.classList.remove("nav-open");
      if (el) el.scrollIntoView({ block: "nearest" });
      const r = el && el.getBoundingClientRect();
      const vis = r && r.width > 0 && r.height > 0;
      spot.style.display = vis ? "block" : "none";
      back.classList.toggle("dim", !vis);
      if (vis) Object.assign(spot.style, { left: r.left - 6 + "px", top: r.top - 6 + "px", width: r.width + 12 + "px", height: r.height + 12 + "px" });
      const cw = Math.min(340, window.innerWidth - 24), ch = card.offsetHeight || 170;
      let x, y;
      if (!vis) { x = (window.innerWidth - cw) / 2; y = Math.max(24, (window.innerHeight - ch) / 2); }
      else if (narrow()) {                                // phone/tablet: dock the card at the edge away from the tab
        x = 12; y = r.bottom > window.innerHeight - ch - 30 ? 12 : window.innerHeight - ch - 12;
        Object.assign(card.style, { left: x + "px", top: y + "px", width: window.innerWidth - 24 + "px" });
        return;
      }
      else if (r.right + 18 + cw < window.innerWidth) { x = r.right + 18; y = Math.min(Math.max(12, r.top - 20), window.innerHeight - ch - 12); }
      else { x = Math.min(Math.max(12, r.left), window.innerWidth - cw - 12); y = r.bottom + 14 + ch < window.innerHeight ? r.bottom + 14 : Math.max(12, r.top - ch - 14); }
      Object.assign(card.style, { left: x + "px", top: y + "px", width: cw + "px" });
    }
    function draw() {
      const s = steps[i], end = i === steps.length - 1;
      const offerStaff = kind === "site" && end && staffOpen();
      card.innerHTML = `<div class="tour-n">${i + 1} of ${steps.length}${kind === "staff" ? " · staff tour" : ""}</div>
        <h3 id="tour-h">${NL.esc(s.t)}</h3><p>${NL.esc(s.x)}</p>
        <div class="tour-act"><button class="tour-skip" data-a="skip">${end ? "Close" : "Skip tour"}</button><span class="spacer"></span>
          ${i > 0 ? `<button data-a="prev">Back</button>` : ""}
          ${offerStaff ? `<button class="tour-next" data-a="staff">Staff tour →</button>` : `<button class="tour-next" data-a="${end ? "done" : "next"}">${end ? "Done" : "Next"}</button>`}</div>`;
      card.querySelectorAll("button").forEach((b) => (b.onclick = () => act(b.dataset.a)));
      place();
      card.querySelector(".tour-next").focus();
    }
    function act(a) {
      if (a === "next") { i++; draw(); }
      else if (a === "prev") { i--; draw(); }
      else if (a === "staff") { mark(kind, "done"); run("staff"); }
      else { mark(kind, a === "done" ? "done" : "skipped"); stop(true); }
    }
    ui.key = (e) => {
      if (e.key === "Escape") act("skip");
      else if (e.key === "ArrowRight" && i < steps.length - 1) act("next");
      else if (e.key === "ArrowLeft" && i > 0) act("prev");
      else if (e.key === "Tab") { const f = [...card.querySelectorAll("button")]; const k = f.indexOf(document.activeElement); if (e.shiftKey ? k <= 0 : k === f.length - 1) { e.preventDefault(); f[e.shiftKey ? f.length - 1 : 0].focus(); } }
    };
    ui.re = () => place();
    ui.nav = document.querySelector("nav.side");
    document.addEventListener("keydown", ui.key, true);
    window.addEventListener("resize", ui.re);
    if (ui.nav) ui.nav.addEventListener("transitionend", ui.re);      // the phone drawer has finished sliding: measure again
    back.onclick = () => act("skip");
    draw();
  }
  function stop(restore) {
    if (!ui) return;
    document.removeEventListener("keydown", ui.key, true);
    window.removeEventListener("resize", ui.re);
    if (ui.nav) ui.nav.removeEventListener("transitionend", ui.re);
    ui.back.remove(); ui.spot.remove(); ui.card.remove();
    if (narrow()) document.body.classList.remove("nav-open");
    if (restore && ui.prevFocus && ui.prevFocus.focus) ui.prevFocus.focus();
    ui = null;
  }

  // the button at the top: always there, runs the site tour (which offers the staff tour at its end when open)
  const btn = document.createElement("button");
  btn.className = "tour-btn"; btn.type = "button"; btn.title = "Take the tour"; btn.setAttribute("aria-label", "Take the tour");
  btn.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6v.6M12 17v.5"/></svg><span>Tour</span>`;
  btn.onclick = () => run("site");
  document.body.appendChild(btn);

  NL.tour = { run, reset: () => { mark("site", ""); mark("staff", ""); } };
  const home = () => !location.hash || location.hash === "#/" || location.hash === "#";
  setTimeout(() => { if (!ui && !seen("site") && home()) run("site"); }, 900);
  // the staff tour starts the first time the staff pages open (hosted build: tools/host/gate.js fires nl:unlocked)
  window.addEventListener("nl:unlocked", () => setTimeout(() => { if (!ui && !seen("staff")) run("staff"); }, 600));
})();
