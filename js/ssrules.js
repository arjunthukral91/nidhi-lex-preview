/* Browser/Node port of engine/py/ssrules.py. Keep logic identical; tests/test_parity.py enforces it.
   Money: integer paise (Number; all values stay far below 2^53). Rates: integer per ten-thousand. */
(function (root) {
  "use strict";
  const CORE = ["basic", "da", "retaining"];
  const EXCL_AI = ["bonus_statutory", "amenity_value", "employer_pf_contribution", "conveyance",
    "special_expenses", "hra", "award_settlement", "overtime", "commission"];
  const EXCL_JK = ["gratuity", "retrenchment_retirement"];
  const KINDS = CORE.concat(EXCL_AI, EXCL_JK, ["other_allowance", "in_kind"]);
  const COSS_CLAUSE = {
    basic: "incl. (a) basic pay", da: "incl. (b) dearness allowance", retaining: "incl. (c) retaining allowance",
    bonus_statutory: "excl. (a)", amenity_value: "excl. (b)", employer_pf_contribution: "excl. (c)",
    conveyance: "excl. (d)", special_expenses: "excl. (e)", hra: "excl. (f)", award_settlement: "excl. (g)",
    overtime: "excl. (h)", commission: "excl. (i)", gratuity: "excl. (j)", retrenchment_retirement: "excl. (k)",
    other_allowance: "main clause: 'all remuneration' not excluded", in_kind: "Explanation: remuneration in kind",
  };
  const S288 = "coss_2020__sec_2__cl_88", S2B = "epf_act_1952__sec_2__cl_b", S6 = "epf_act_1952__sec_6";
  const DEFAULT_INTERP = {
    coss_50pct_base: "all_remuneration",
    coss_in_kind_base: "wages_before_in_kind",
    epf1952_allowance_test: "universality",
    eps_higher_extra: "excess_over_threshold",
    transition_wage_concept: "coss_wages_from_commencement",
    edli_20pct: "not_applied",
    damages_boundary: "higher_rate",
    damages_method: "flat_bracket",
    eps_prorata: "per_ceiling_period",
  };

  const idiv = (a, b) => Math.floor(a / b); // operands are non-negative integers
  function roundRupee(num, den) { return idiv(num + den * 50, den * 100) * 100; }
  function pct(paise, pm) { return roundRupee(paise * pm, 10000); }
  function ratePm(s) {
    s = String(s); const i = s.indexOf(".");
    const whole = i < 0 ? s : s.slice(0, i); const frac = ((i < 0 ? "" : s.slice(i + 1)) + "0000").slice(0, 4);
    return parseInt(whole || "0", 10) * 10000 + parseInt(frac, 10);
  }
  function param(P, name, asOn) {
    let cur = null;
    for (const s of P[name].segments) if (s.from <= asOn) cur = s;
    if (!cur) throw new Error("parameter " + name + " undefined on " + asOn);
    return cur;
  }
  const maxStr = (a, b) => (a > b ? a : b);
  const merge = (interp) => Object.assign({}, DEFAULT_INTERP, interp || {});

  function wagesCoss(components, P, asOn, interp) {
    asOn = asOn || "2026-12-11"; const it = merge(interp); const tr = []; const tot = {};
    KINDS.forEach((k) => (tot[k] = 0));
    for (const c of components) {
      if (KINDS.indexOf(c.kind) < 0) throw new Error("unknown kind " + c.kind);
      tot[c.kind] += Math.trunc(c.amount);
    }
    const included = CORE.reduce((a, k) => a + tot[k], 0) + tot.other_allowance;
    tr.push({ step: "Included remuneration (basic + DA + retaining + non-excluded allowances)", value: included, cites: [S288] });
    const exclAi = EXCL_AI.reduce((a, k) => a + tot[k], 0);
    const exclJk = EXCL_JK.reduce((a, k) => a + tot[k], 0);
    tr.push({ step: "Exclusions (a)-(i)", value: exclAi, cites: [S288] });
    tr.push({ step: "Exclusions (j)-(k) (not counted toward the 50% test)", value: exclJk, cites: [S288] });
    const cashAll = included + exclAi + exclJk;
    const base = it.coss_50pct_base === "all_remuneration" ? cashAll : cashAll - exclJk;
    tr.push({ step: "Base for the proviso ('all remuneration')", value: base, cites: [S288], interp: it.coss_50pct_base });
    const capSeg = param(P, "coss_wage_exclusion_cap", maxStr(asOn, "2025-11-21"));
    const cap = idiv(base * ratePm(capSeg.value), 10000);
    const addback = Math.max(0, exclAi - cap);
    tr.push({ step: "Permitted exclusions = " + capSeg.value + " x base", value: cap, cites: [capSeg.authority] });
    tr.push({ step: "Excess of exclusions (a)-(i) over the cap, deemed wages", value: addback, cites: [S288] });
    let w = included + addback; let inKindDeemed = 0;
    if (tot.in_kind) {
      const kSeg = param(P, "coss_in_kind_cap", maxStr(asOn, "2025-11-21"));
      const kbase = it.coss_in_kind_base === "wages_before_in_kind" ? w : cashAll + tot.in_kind;
      const lim = idiv(kbase * ratePm(kSeg.value), 10000);
      inKindDeemed = Math.min(tot.in_kind, lim);
      tr.push({ step: "Remuneration in kind deemed wages (max 15%)", value: inKindDeemed, cites: [kSeg.authority], interp: it.coss_in_kind_base });
    }
    w += inKindDeemed;
    tr.push({ step: "Wages under CoSS s.2(88)", value: w, cites: [S288] });
    return { result: { wages: w, included: included, excluded_ai: exclAi, excluded_jk: exclJk, addback: addback, in_kind_deemed: inKindDeemed, all_remuneration: cashAll }, trace: tr };
  }

  function basicWagesEpf1952(components, interp) {
    const it = merge(interp); const tr = []; let core = 0, allowIn = 0, excluded = 0;
    for (const c of components) {
      const k = c.kind, a = Math.trunc(c.amount);
      if (CORE.indexOf(k) >= 0) core += a;
      else if (k === "other_allowance") {
        const label = c.label || k;
        if (it.epf1952_allowance_test === "universality") {
          const universal = c.universal === undefined ? true : !!c.universal;
          if (universal && !c.variable_linked) {
            allowIn += a;
            tr.push({ step: "'" + label + "' is paid universally, necessarily and ordinarily to all; not linked to extra work, so it is part of basic wages", value: a, cites: [S2B, "sc_1963_bridge_roof", "sc_2019_vivekananda"] });
          } else {
            excluded += a;
            tr.push({ step: "'" + label + "' is variable or not universal, so it is excluded", value: a, cites: [S2B, "sc_2019_vivekananda"] });
          }
        } else {
          excluded += a;
          tr.push({ step: "'" + label + "' is treated as an 'other similar allowance' and excluded (narrow reading)", value: a, cites: [S2B] });
        }
      } else excluded += a;
    }
    tr.push({ step: "Basic wages + DA + retaining allowance (s.6 contribution base)", value: core + allowIn, cites: [S6, S2B], interp: it.epf1952_allowance_test });
    return { result: { wages: core + allowIn, core: core, allowances_included: allowIn, excluded: excluded }, trace: tr };
  }

  function contribution(asOn, wages, member, est, P, interp) {
    const it = merge(interp); const tr = [];
    const g = (k, d) => (member[k] === undefined ? d : member[k]);
    const regime = param(P, "regime", asOn);
    tr.push({ step: "Regime in force: " + regime.value, value: null, cites: [regime.authority] });
    const ceilSeg = param(P, "wage_ceiling", asOn); const ceiling = ceilSeg.value * 100;
    tr.push({ step: "Wage ceiling", value: ceiling, cites: [ceilSeg.authority] });
    const new26 = regime.value === "COSS_2026_SCHEMES";
    const exclRef = new26 ? "epf_scheme_2026__para_2" : "epf_scheme_1952__para_2";
    if (!g("existing_member", true) && wages > ceiling && !g("joint_option_pf", false)) {
      tr.push({ step: "Excluded employee: wages above the ceiling on joining, and no joint option", value: 0, cites: [exclRef] });
      return { result: { ee: 0, er_total: 0, er_epf: 0, er_eps: 0, edli: 0, admin: 0, govt_eps: 0, pf_base: 0, eps_base: 0, excluded: true }, trace: tr };
    }
    const rateSeg = param(P, est.reduced_rate ? "pf_rate_reduced" : "pf_rate_standard", asOn);
    const r = ratePm(rateSeg.value);
    const pfBase = g("joint_option_pf", false) ? wages : Math.min(wages, ceiling);
    const para18 = new26 ? "epf_scheme_2026__para_18" : "epf_scheme_1952__para_26";
    tr.push({ step: "PF contribution base" + (g("joint_option_pf", false) ? " (joint option: actual wages)" : " (limited to ceiling)"), value: pfBase, cites: [para18] });
    const ee = pct(pfBase, r), erTotal = pct(pfBase, r);
    tr.push({ step: "Employee share @ " + rateSeg.value, value: ee, cites: [rateSeg.authority] });
    tr.push({ step: "Employer share @ " + rateSeg.value, value: erTotal, cites: [rateSeg.authority] });
    const ageLim = param(P, "eps_age_limit", asOn).value;
    const epsMember = g("eps_member", true) && g("age", 30) < ageLim;
    let erEps = 0, epsBase = 0, govt = 0;
    const epsRef = new26 ? "eps_2026__para_4" : "eps_1995__para_3";
    if (epsMember) {
      const epsSeg = param(P, "eps_rate", asOn);
      if (g("higher_pension", false)) {
        epsBase = wages;
        const thrSeg = param(P, "eps_higher_pension_threshold", asOn);
        const extraSeg = param(P, "eps_higher_extra_rate", asOn);
        const mode = it.eps_higher_extra;
        let extraOn;
        if (mode === "whole_wage") extraOn = wages;
        else if (mode === "excess_over_ceiling") extraOn = Math.max(0, wages - ceiling);
        else extraOn = Math.max(0, wages - thrSeg.value * 100);
        erEps = roundRupee(wages * ratePm(epsSeg.value) + extraOn * ratePm(extraSeg.value), 10000);
        const what = mode === "whole_wage" ? "wages" : "excess over " + (mode === "excess_over_ceiling" ? "ceiling" : "Rs " + thrSeg.value);
        tr.push({ step: "EPS (higher-pension joint option): " + epsSeg.value + " x wages + " + extraSeg.value + " x " + what, value: erEps, cites: [epsRef, "sc_2022_sunil_kumar_b"], interp: mode });
      } else {
        epsBase = Math.min(wages, ceiling);
        erEps = pct(epsBase, ratePm(epsSeg.value));
        tr.push({ step: "Employer share to Pension Fund @ " + epsSeg.value + " of wages up to ceiling", value: erEps, cites: [epsRef] });
      }
      const gSeg = param(P, "govt_eps_rate", asOn);
      govt = pct(Math.min(wages, ceiling), ratePm(gSeg.value));
      tr.push({ step: "Central Government contribution @ " + gSeg.value + " (not paid by employer)", value: govt, cites: [gSeg.authority] });
    } else {
      tr.push({ step: "Not an EPS member (or above superannuation age), so the whole employer share goes to EPF", value: 0, cites: [epsRef] });
    }
    const erEpf = erTotal - erEps; const flags = [];
    if (erEpf < 0) flags.push("EPS share exceeds the employer PF share: EPF part is negative");
    tr.push({ step: "Employer share to EPF account (employer share minus EPS)", value: erEpf, cites: [para18] });
    const edliSeg = param(P, "edli_rate", asOn);
    const edliRef = new26 ? "edli_2026__para_5" : "edli_1976__para_7";
    const edli = pct(Math.min(wages, ceiling), ratePm(edliSeg.value));
    tr.push({ step: "EDLI contribution @ " + edliSeg.value + " of wages up to ceiling", value: edli, cites: [edliRef] });
    const admSeg = param(P, "admin_charge_rate", asOn);
    const admin = pct(pfBase, ratePm(admSeg.value));
    tr.push({ step: "Administrative charges @ " + admSeg.value + " of PF wages (establishment minimum not applied per member)", value: admin, cites: [admSeg.authority] });
    return { result: { ee: ee, er_total: erTotal, er_epf: erEpf, er_eps: erEps, edli: edli, admin: admin, govt_eps: govt, pf_base: pfBase, eps_base: epsBase, excluded: false, flags: flags }, trace: tr };
  }

  function edliBenefit(asOn, avgWages, avgBalance, continuous12m, P, interp) {
    const it = merge(interp); const tr = []; const ceiling = param(P, "wage_ceiling", asOn).value * 100;
    const ref = asOn >= "2026-06-29" ? "edli_2026__para_21" : "edli_1976__para_22";
    const fiftyK = 50000 * 100; let b1;
    if (avgBalance <= fiftyK) b1 = avgBalance;
    else b1 = Math.min(fiftyK + idiv((avgBalance - fiftyK) * 40, 100), 100000 * 100);
    b1 = Math.max(b1, fiftyK);
    tr.push({ step: "Sub-para (1)/(2): average-balance benefit (min Rs 50,000; above 50k: +40%, max Rs 1 lakh)", value: b1, cites: [ref] });
    if (it.edli_20pct === "on_subpara_1_3_only" || it.edli_20pct === "on_all") {
      b1 = b1 + idiv(b1 * 20, 100);
      tr.push({ step: "Sub-para (5): +20% on the sub-para (1) amount", value: b1, cites: [ref], interp: it.edli_20pct });
    }
    let best = b1;
    if (continuous12m) {
      const mult = param(P, "edli_wage_multiplier", asOn).value;
      const capBal = param(P, "edli_balance_component_cap", asOn).value * 100;
      const mn = param(P, "edli_min_benefit", asOn).value * 100;
      const mx = param(P, "edli_max_benefit", asOn).value * 100;
      const w = Math.min(avgWages, ceiling); const a = w * mult; const b = Math.min(idiv(avgBalance, 2), capBal);
      let b4 = Math.min(Math.max(a + b, mn), mx);
      tr.push({ step: "Sub-para (4)(i): " + mult + " x avg wages (capped at the ceiling) = " + a + "; plus 50% avg balance (max " + capBal + ") = " + b + "; clamped to [" + mn + ", " + mx + "]", value: b4, cites: [ref] });
      if (it.edli_20pct === "on_all") {
        b4 = b4 + idiv(b4 * 20, 100);
        tr.push({ step: "Sub-para (5) read as also covering sub-para (4): +20%", value: b4, cites: [ref, "cf_edli_20pct_reference"], interp: it.edli_20pct });
      }
      best = Math.max(b1, b4);
    }
    tr.push({ step: "Assurance benefit (higher of the applicable amounts)", value: best, cites: [ref] });
    return { result: { benefit: best }, trace: tr };
  }

  function damageRate(months, boundary) {
    if (months < 2 || (months === 2 && boundary === "lower_rate")) return 25;
    if (months < 4 || (months === 4 && boundary === "lower_rate")) return 50;
    return 100;
  }
  function damages(asOn, arrears, months, interp) {
    const it = merge(interp); const ref = "epf_scheme_2026__para_23"; const tr = [];
    if (asOn < "2024-06-14") throw new Error("damages scope covers defaults from 14.06.2024 (para 23(2)); earlier periods use para 32-A rates (not encoded)");
    if (months === 2 || months === 4) tr.push({ step: "Default of exactly " + months + " months is not covered by any row of the Table; using the " + it.damages_boundary.replace("_", " "), value: null, cites: [ref, "cf_damages_table_gaps"], interp: it.damages_boundary });
    let pmMonths = 0;
    if (it.damages_method === "slab") {
      for (let m = 1; m <= months; m++) pmMonths += m <= 2 ? 25 : (m <= 4 ? 50 : 100);
      tr.push({ step: "Slab reading: 0.25% for months 1-2, 0.50% for months 3-4, 1% thereafter", value: null, cites: [ref], interp: "slab" });
    } else {
      const r = damageRate(months, it.damages_boundary); pmMonths = r * months;
      tr.push({ step: "Bracket rate " + (r / 100) + "% per month x " + months + " months", value: null, cites: [ref], interp: "flat_bracket" });
    }
    const amt = roundRupee(arrears * pmMonths, 10000); const capped = Math.min(amt, arrears);
    tr.push({ step: "Damages (not exceeding the arrears)", value: capped, cites: [ref] });
    return { result: { damages: capped, rate_month_pm: pmMonths }, trace: tr };
  }

  const YEAR_DAYS_X100 = 36525;
  function ord(d) { const [y, m, dd] = d.split("-").map(Number); return Math.round(Date.UTC(y, m - 1, dd) / 86400000); }
  function iso(o) { return new Date(o * 86400000).toISOString().slice(0, 10); }
  function epsPension(exit, joined, avg, age, P, higher, interp) {
    const it = merge(interp); const tr = [];
    const p11 = "eps_2026__para_11", p12 = "eps_2026__para_12", p9 = "eps_2026__para_9", p10 = "eps_2026__para_10";
    if (joined < "1995-11-16") throw new Error("existing members (service before 16.11.1995) need past-service pension (para 12(3)-(5)); not encoded");
    const a = ord(joined), b = ord(exit) + 1;
    if (b <= a) throw new Error("exit must be after joining");
    const days = b - a;
    const fullYears = idiv(days * 100, YEAR_DAYS_X100);
    const rem = days * 100 - fullYears * YEAR_DAYS_X100;
    const elig = fullYears + (rem * 2 >= YEAR_DAYS_X100 ? 1 : 0);
    tr.push({ step: "Eligible service " + days + " days = " + fullYears + " years + remainder; rounded (6 months or more counts as a year) = " + elig + " years", value: null, cites: [p9] });
    if (elig < 10) {
      tr.push({ step: "Less than 10 years of eligible service: no monthly pension; withdrawal benefit applies instead", value: 0, cites: [p12, "eps_2026__para_13"] });
      return { result: { pension: 0, eligible_years: elig, flags: ["withdrawal_benefit"] }, trace: tr };
    }
    const sup = Number(param(P, "eps_age_limit", exit).value);
    const segs = P.wage_ceiling.segments; const periods = [];
    segs.forEach((sg, i) => {
      const s0 = ord(sg.from), s1 = i + 1 < segs.length ? ord(segs[i + 1].from) : 1e9;
      const lo = Math.max(a, s0), hi = Math.min(b, s1);
      if (hi > lo) periods.push({ from: iso(lo), days: hi - lo, ceiling: Number(sg.value) * 100, authority: sg.authority.split(" ")[0] });
    });
    if (!periods.length || periods[0].from !== joined) throw new Error("wage ceiling undefined for part of the service");
    let merged = [];
    periods.forEach((pr) => { if (merged.length && merged[merged.length - 1].ceiling === pr.ceiling) merged[merged.length - 1].days += pr.days; else merged.push(Object.assign({}, pr)); });
    if (it.eps_prorata === "single_ceiling_at_exit") {
      const L = merged[merged.length - 1];
      merged = [{ from: joined, days: days, ceiling: L.ceiling, authority: L.authority }];
      tr.push({ step: "Single pensionable wage capped at the ceiling on the date of exit (pre-2026 practice for members exiting under one ceiling)", value: null, cites: [p11], interp: "single_ceiling_at_exit" });
    }
    let num = 0;
    merged.forEach((pr) => {
      const pw = higher ? avg : Math.min(avg, pr.ceiling);
      num += pw * pr.days * 100;
      tr.push({ step: "Period from " + pr.from + ": " + pr.days + " days; pensionable wages = 60-month average " + (higher ? "(higher-pension joint option: no cap)" : "capped at " + idiv(pr.ceiling, 100)), value: pw, cites: [p11, p12, pr.authority].concat(higher ? ["case:sc_2022_sunil_kumar_b"] : []) });
    });
    if (elig >= 20 && age >= sup) {
      const L = merged[merged.length - 1]; const pw = higher ? avg : Math.min(avg, L.ceiling);
      num += pw * 2 * YEAR_DAYS_X100;
      tr.push({ step: "Weightage of 2 years (20+ years' service, superannuation), valued at the last period's pensionable wages", value: null, cites: [p10] });
    }
    let pension = roundRupee(num, 70 * YEAR_DAYS_X100);
    tr.push({ step: "Pension = sum over periods of (pensionable wages x pensionable service in years) / 70", value: pension, cites: [p12] });
    const flags = [];
    if (age < sup) {
      if (age >= 50) {
        const short = sup - age;
        pension = roundRupee(pension * (100 - 4 * short), 100);
        tr.push({ step: "Early pension drawn at " + age + ": reduced by 4% for each of " + short + " year(s) short of " + sup, value: pension, cites: [p12] });
      } else {
        flags.push("deferred_to_superannuation");
        tr.push({ step: "Exit at " + age + " (below 50): pension is payable only from age " + sup + ", without reduction", value: null, cites: [p12] });
      }
    }
    const mn = Number(param(P, "eps_min_pension", exit).value) * 100;
    if (pension < mn) { pension = mn; tr.push({ step: "Minimum pension Rs " + idiv(mn, 100) + " (para 12(8))", value: pension, cites: [p12] }); }
    return { result: { pension: pension, eligible_years: elig, flags: flags }, trace: tr };
  }

  const api = { epsPension: epsPension, damages: damages, KINDS: KINDS, COSS_CLAUSE: COSS_CLAUSE, DEFAULT_INTERP: DEFAULT_INTERP, roundRupee: roundRupee, pct: pct, ratePm: ratePm, param: param,
    wagesCoss: wagesCoss, basicWagesEpf1952: basicWagesEpf1952, contribution: contribution, edliBenefit: edliBenefit };
  root.SSRules = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
