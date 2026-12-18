/* Nidhi-Lex hosted site: full-text search inside the service worker, over the encrypted static index in ft/
   (built by tools/build_host.py). Answers the same API as tools/serve.py: /api/ft/status, search, page, doc.
   Only the dictionary blocks, postings and page records a query touches are fetched (HTTP Range into ft/p<n>.bin),
   then kept in memory and, still encrypted, in Cache Storage. */
(function () {
  "use strict";
  const WORD = /(?:[\p{L}\p{N}_\u0300-\u036f]|[\u0900-\u0903\u093a-\u094f\u0951-\u0957\u0962\u0963])+/gu;
  const norm = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const okTok = (w) => w.length && w.length <= 40 && /[^_]/.test(w);
  let H = null;                    // helpers from sw.js: { bytes(pack, off, len) -> ArrayBuffer (decrypted, inflated), file(name) }
  let M = null, P = null, loading = null;
  const blocks = new Map(), posts = new Map(), recs = new Map();
  const K1 = 1.2, B = 0.75, PAGE = 50, VERIFY_MAX = 400;

  function lru(map, k, v, max) { map.set(k, v); if (map.size > max) map.delete(map.keys().next().value); return v; }

  async function load() {
    if (M) return;
    if (!loading) loading = (async () => {
      const meta = JSON.parse(new TextDecoder().decode(await H.file("ft/meta.bin")));
      const tb = await H.file("ft/pages.bin");
      const n = meta.npages, r = meta.nrec;
      let o = 0;
      const take = (T, count, size) => { const a = new T(tb.slice(o, o + count * size)); o += count * size; return a; };
      P = { doc: take(Uint16Array, n, 2), no: take(Uint16Array, n, 2), len: take(Uint16Array, n, 2), rec: take(Uint32Array, n, 4), pos: take(Uint8Array, n, 1),
            rpack: take(Uint8Array, r, 1), roff: take(Uint32Array, r, 4), rlen: take(Uint32Array, r, 4) };
      // first page index of each doc (pages are ordered by doc)
      P.first = new Int32Array(meta.docs.length).fill(-1);
      for (let i = 0; i < n; i++) if (P.first[P.doc[i]] < 0) P.first[P.doc[i]] = i;
      meta.docIndex = new Map(meta.docs.map((d, i) => [d[0], i]));
      M = meta;
    })().catch((e) => { loading = null; throw e; });
    await loading;
  }

  function varints(u8, from, to) { const out = []; let i = from; while (i < to) { let n = 0, s = 0, b; do { b = u8[i++]; n += (b & 0x7f) * 2 ** s; s += 7; } while (b & 0x80); out.push(n); } return out; }

  // ---- dictionary ----
  function blockFor(term) {          // last block whose first term <= term
    const bl = M.blocks; let lo = 0, hi = bl.length - 1, ans = 0;
    while (lo <= hi) { const mid = (lo + hi) >> 1; if (bl[mid][0] <= term) { ans = mid; lo = mid + 1; } else hi = mid - 1; }
    return ans;
  }
  async function block(i) {
    if (blocks.has(i)) return blocks.get(i);
    const [, p, off, len] = M.blocks[i];
    const u8 = new Uint8Array(await H.bytes(p, off, len));
    const entries = []; let k = 0; const td = new TextDecoder();
    const vi = () => { let n = 0, s = 0, b; do { b = u8[k++]; n += (b & 0x7f) * 2 ** s; s += 7; } while (b & 0x80); return n; };
    while (k < u8.length) {
      const tl = vi(); const term = td.decode(u8.subarray(k, k + tl)); k += tl;
      const df = vi(), kind = vi();
      if (kind === 0) { const n = vi(); entries.push({ term, df, inline: u8.subarray(k, k + n) }); k += n; }
      else entries.push({ term, df, ext: [vi(), vi(), vi()] });
    }
    return lru(blocks, i, entries, 400);
  }
  async function lookup(term) {
    const es = await block(blockFor(term));
    return es.find((e) => e.term === term) || null;
  }
  async function expand(prefix, cap = 300) {
    const out = []; let i = blockFor(prefix);
    for (let tries = 0; i < M.blocks.length && tries < 4; i++, tries++) {
      for (const e of await block(i)) { if (e.term.startsWith(prefix)) { out.push(e); if (out.length >= cap) return out; } else if (e.term > prefix) return out; }
    }
    return out;
  }
  async function postings(e) {
    if (posts.has(e.term)) return posts.get(e.term);
    const u8 = e.inline || new Uint8Array(await H.bytes(...e.ext));
    const v = varints(u8, 0, u8.length), pages = new Uint32Array(v.length / 2), tf = new Uint8Array(v.length / 2);
    let p = 0;
    for (let j = 0, k = 0; j < v.length; j += 2, k++) { p += v[j]; pages[k] = p; tf[k] = v[j + 1]; }
    return lru(posts, e.term, { pages, tf, df: e.df }, 200);
  }

  // ---- query ----
  function parse(q) {
    const re = /"([^"]+)"|(\bOR\b)|((?:[\p{L}\p{N}_]|[\u0900-\u0903\u093a-\u094f\u0951-\u0957\u0962\u0963])+\*?)/gu;
    const alts = [[]]; let m;
    while ((m = re.exec(q))) {
      if (m[1]) { const ws = (norm(m[1]).match(WORD) || []).filter(okTok); if (ws.length) alts[alts.length - 1].push(ws.length > 1 ? { phrase: ws } : { word: ws[0] }); }
      else if (m[2]) { if (alts[alts.length - 1].length) alts.push([]); }
      else { const raw = m[3], pre = raw.endsWith("*"); const w = (norm(pre ? raw.slice(0, -1) : raw).match(WORD) || [])[0]; if (w && okTok(w)) alts[alts.length - 1].push(pre ? { prefix: w } : { word: w }); }
    }
    return alts.filter((a) => a.length);
  }
  const shown = (alts) => alts.map((a) => a.map((x) => x.phrase ? `"${x.phrase.join(" ")}"` : x.prefix ? `"${x.prefix}"*` : `"${x.word}"`).join(" ")).join(" OR ");

  function bm25(tf, len, df) {
    const idf = Math.log(1 + (M.npages - df + 0.5) / (df + 0.5));
    return idf * (tf * (K1 + 1)) / (tf + K1 * (1 - B + B * len / M.avglen));
  }
  function scoreMap(post) { const m = new Map(); for (let i = 0; i < post.pages.length; i++) { const p = post.pages[i]; m.set(p, bm25(post.tf[i], P.len[p], post.df)); } return m; }

  async function item(x, common) {
    // -> { map: Map(page -> score) } or { skip: true } for a very common word inside a longer query
    if (x.word) {
      const e = await lookup(x.word);
      if (!e) return { map: new Map() };
      if (common && e.df > 0.25 * M.npages) return { skip: true };
      return { map: scoreMap(await postings(e)) };
    }
    if (x.prefix) {
      const es = await expand(x.prefix); const m = new Map();
      for (const e of es) for (const [p, s] of scoreMap(await postings(e))) m.set(p, (m.get(p) || 0) + s);
      return { map: m };
    }
    const parts = [];
    for (const w of x.phrase) { const r = await item({ word: w }, true); if (!r.skip) parts.push(r); }
    if (!parts.length) return { skip: true };
    return { map: intersect(parts.map((r) => r.map)), phrase: x.phrase };
  }
  function intersect(maps) {
    maps.sort((a, b) => a.size - b.size);
    const out = new Map();
    for (const [p, s] of maps[0]) { let t = s, ok = true; for (let i = 1; i < maps.length && ok; i++) { const v = maps[i].get(p); if (v === undefined) ok = false; else t += v; } if (ok) out.set(p, t); }
    return out;
  }

  async function record(r) {
    if (recs.has(r)) return recs.get(r);
    const data = JSON.parse(new TextDecoder().decode(await H.bytes(P.rpack[r], P.roff[r], P.rlen[r])));
    return lru(recs, r, data, 300);
  }
  async function pageData(p) { const rec = await record(P.rec[p]); return rec[P.pos[p]]; }        // [pageNo, item, text]

  function tokSpans(text) { const out = []; let m; WORD.lastIndex = 0; while ((m = WORD.exec(text))) { const t = norm(m[0]); if (okTok(t)) out.push([t, m.index, m.index + m[0].length]); } return out; }
  function hasPhrase(spans, ph) {
    outer: for (let i = 0; i + ph.length <= spans.length; i++) { for (let j = 0; j < ph.length; j++) if (spans[i + j][0] !== ph[j]) continue outer; return true; }
    return false;
  }
  function snippet(text, spans, alts) {
    const words = new Set(), pres = [];
    alts.forEach((a) => a.forEach((x) => { if (x.word) words.add(x.word); if (x.prefix) pres.push(x.prefix); if (x.phrase) x.phrase.forEach((w) => words.add(w)); }));
    const hit = (t) => words.has(t) || pres.some((p) => t.startsWith(p));
    if (!spans.length) return text.slice(0, 200);
    let best = 0, bestN = -1;
    for (let i = 0; i < spans.length; i++) if (hit(spans[i][0])) { const n = spans.slice(i, i + 28).filter((s) => hit(s[0])).length; if (n > bestN) { bestN = n; best = Math.max(0, i - 4); } }
    const win = spans.slice(best, best + 28);
    let s = best > 0 ? " … " : "", at = win[0][1];
    for (const [t, a, b] of win) { s += text.slice(at, a) + (hit(t) ? "\u0002" + text.slice(a, b) + "\u0003" : text.slice(a, b)); at = b; }
    return (s + (best + 28 < spans.length ? " … " : "")).replace(/\s+/g, " ");
  }

  async function search(p) {
    await load();
    const alts = parse(p.q || "");
    if (!alts.length) return { q: "", hits: [], total: 0, by_coll: {} };
    let all = new Map(); const phrases = [];
    for (const a of alts) {
      const res = [];
      for (const x of a) { const r = await item(x, a.length > 1); if (!r.skip) { res.push(r.map); if (r.phrase) phrases.push(r.phrase); } }
      if (!res.length) { const only = await item(a[0], false); if (only.map) res.push(only.map); }
      for (const [pg, s] of intersect(res)) all.set(pg, (all.get(pg) || 0) + s);
    }
    const from = +p.from || 0, to = +p.to || 9999;
    const keep = (pg) => { const d = M.docs[P.doc[pg]]; return (!p.kind || d[2] === p.kind) && (d[5] || 0) >= from && (d[5] || 9999) <= to; };
    let rows = [];
    for (const [pg, sc] of all) if (keep(pg)) rows.push([pg, sc]);
    rows.sort((a, b) => b[1] - a[1]);
    let approx = false, est = 0;
    if (phrases.length) {                       // phrases: check the words are adjacent, best-ranked first, up to VERIFY_MAX pages
      const ok = []; let i = 0;
      for (; i < rows.length && i < VERIFY_MAX; i++) {
        const [, , text] = await pageData(rows[i][0]); const sp = tokSpans(text || "");
        if (phrases.every((ph) => hasPhrase(sp, ph))) ok.push(rows[i]);
      }
      approx = i < rows.length;
      est = approx ? Math.round(rows.length * ok.length / Math.max(i, 1)) : 0;
      rows = ok;
    }
    const by = {};
    for (const [pg] of rows) { const c = M.docs[P.doc[pg]][1]; by[c] = (by[c] || 0) + 1; }
    if (p.coll) rows = rows.filter(([pg]) => M.docs[P.doc[pg]][1] === p.coll);
    const yr = (pg) => M.docs[P.doc[pg]][5] || 0;
    if (p.sort === "new") rows.sort((a, b) => yr(b[0]) - yr(a[0]) || b[1] - a[1]);
    if (p.sort === "old") rows.sort((a, b) => yr(a[0]) - yr(b[0]) || b[1] - a[1]);
    const off = Math.max(0, +p.off || 0);
    const total = rows.length, pageRows = rows.slice(off, off + PAGE);
    const hits = [];
    for (const [pg] of pageRows) {
      const d = M.docs[P.doc[pg]], [no, it, text] = await pageData(pg);
      hits.push({ doc: d[0], page: no, snip: snippet(text || "", tokSpans(text || ""), alts), title: d[3], coll: d[1], kind: d[2], date: d[4], link: d[6], item: it || null });
    }
    const docs = new Set(rows.map((r) => P.doc[r[0]])).size;
    return { q: shown(alts), total, docs, by_coll: by, off, hits, approx, estimate: est };
  }

  async function page(p) {
    await load();
    const di = M.docIndex.get(p.doc || p.id);
    if (di === undefined) return { error: "no_doc" };
    const d = M.docs[di], f = P.first[di];
    const nums = []; for (let i = f; i >= 0 && i < M.npages && P.doc[i] === di; i++) nums.push(P.no[i]);
    const want = +p.page || nums[0];
    const k = nums.indexOf(want);
    const [, it, text] = k >= 0 ? await pageData(f + k) : [0, null, null];
    const keys = ["id", "coll", "kind", "title", "date", "year", "link", "file", "npages"];
    return { doc: Object.fromEntries(keys.map((x, i) => [x, d[i]])), page: want, pages: nums, text, item: it || null };
  }
  async function status() { await load(); return { built: M.built, docs: M.docs.length, pages: M.npages, docs_by_coll: M.docs_by_coll, sample: 0, hosted: true }; }

  self.FT = {
    setup(h) { H = h; },
    reset() { M = P = loading = null; blocks.clear(); posts.clear(); recs.clear(); },
    async api(path, params) {
      try {
        if (path === "search") return await search(params);
        if (path === "page" || path === "doc") return await page(params);
        if (path === "status") return await status();
        return { error: "no_route" };
      } catch (e) { return { error: "index_unavailable", detail: String(e && e.message || e) }; }
    },
  };
})();
