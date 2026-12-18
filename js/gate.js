/* Nidhi-Lex hosted site: the gate. Public pages work for everyone. The internal pages, their data and the full-text
   search open with the access key: the key unwraps the content key (locked/keyring.json), which is kept in this browser
   as a non-extractable key until the key's last valid day, and used by the service worker (sw.js) to decrypt. */
(function () {
  "use strict";
  const NL = window.NL;
  if (!NL) return;
  const enc = (s) => new TextEncoder().encode(s);
  const b64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
  const today = () => new Date().toISOString().slice(0, 10);
  const fmt = (d) => `${d.slice(8, 10)}.${d.slice(5, 7)}.${d.slice(0, 4)}`;
  let manifest = null, state = { open: false, to: "" };

  function idb() { return new Promise((res, rej) => { const r = indexedDB.open("nidhi-lex", 1); r.onupgradeneeded = () => r.result.createObjectStore("k"); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }); }
  async function idbDo(mode, fn) { const db = await idb(); return new Promise((res) => { const t = db.transaction("k", mode); const q = fn(t.objectStore("k")); t.oncomplete = () => res(q && q.result); t.onerror = () => res(null); }); }
  const getRec = () => idbDo("readonly", (s) => s.get("dek"));
  const putRec = (v) => idbDo("readwrite", (s) => s.put(v, "dek"));
  const delRec = () => idbDo("readwrite", (s) => s.delete("dek"));
  const tellSW = (m) => navigator.serviceWorker && navigator.serviceWorker.controller && navigator.serviceWorker.controller.postMessage(m);

  async function keyring() { return (await fetch("locked/keyring.json", { cache: "no-store" })).json(); }

  async function unlock(pass) {
    const phrase = pass.trim().toLowerCase().split(/[\s\-_.,]+/).filter(Boolean).join("-");
    const kr = await keyring();
    for (const k of kr.keys) {
      if (!(k.from <= today() && today() < k.to)) continue;
      const base = await crypto.subtle.importKey("raw", enc(phrase), "PBKDF2", false, ["deriveKey"]);
      const kek = await crypto.subtle.deriveKey({ name: "PBKDF2", hash: "SHA-256", salt: b64(k.salt), iterations: kr.kdf.rounds }, base, { name: "AES-GCM", length: 256 }, false, ["decrypt"]);
      try {
        const raw = await crypto.subtle.decrypt({ name: "AES-GCM", iv: b64(k.iv), additionalData: enc("nidhi-lex keyring") }, kek, b64(k.wrapped));
        const dek = await crypto.subtle.importKey("raw", raw, "AES-GCM", false, ["decrypt"]);      // not extractable
        await putRec({ key: dek, id: k.id, to: k.to, content: k.content });
        return k.to;
      } catch (e) { /* wrong passphrase for this key */ }
    }
    return null;
  }

  // On every load: the stored key must still be in the published keyring and inside its window.
  async function stillValid() {
    const rec = await getRec();
    if (!rec) return null;
    if (!(rec.to > today())) { await delRec(); return null; }
    try {
      const kr = await keyring();
      if (!kr.keys.some((k) => k.id === rec.id && k.content === rec.content)) { await delRec(); tellSW("lock"); return null; }
    } catch (e) { /* offline: keep the key until its last day */ }
    return rec.to;
  }

  // Two ways to open the staff pages. "sw": the service worker decrypts (and caches) every locked request. "page": where
  // a service worker cannot run (blocked by policy, private browsing, some embedded browsers), this page decrypts itself:
  // locked <script>s, fetch() calls, downloads and the /api/ft search are intercepted here instead.
  let mode = null;
  async function ready() {
    if (mode) return mode;
    let forcePage = false;
    try { forcePage = localStorage.getItem("nl-nosw") === "1"; } catch (e) { /* ignore */ }
    if (!forcePage && "serviceWorker" in navigator) {
      try {
        await navigator.serviceWorker.register("sw.js", { scope: "./" });
        await navigator.serviceWorker.ready;
        if (!navigator.serviceWorker.controller) await new Promise((res) => { navigator.serviceWorker.addEventListener("controllerchange", res, { once: true }); setTimeout(res, 3000); });
        if (navigator.serviceWorker.controller) return (mode = "sw");
      } catch (e) { /* fall through to page mode */ }
    }
    if (!(window.crypto && crypto.subtle && window.DecompressionStream)) throw new Error("This browser is too old to open the staff pages. Please use a current Chrome, Edge or Firefox.");
    return (mode = "page");
  }

  const BASEP = new URL(".", location.href).pathname;
  const rawFetch = window.fetch.bind(window);
  let dek = null;
  const pathOf = (u) => { const url = new URL(u, location.href); return url.origin === location.origin && url.pathname.startsWith(BASEP) ? decodeURIComponent(url.pathname.slice(BASEP.length)) : null; };
  async function decrypt(buf) {
    const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: buf.slice(0, 12) }, dek, buf.slice(12));
    return new Response(new Blob([plain]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).arrayBuffer();
  }
  async function cached(name, key, fetcher) {
    let c = null;
    try { c = await caches.open(name); const hit = await c.match(key); if (hit) return hit.arrayBuffer(); } catch (e) { c = null; }
    const buf = await fetcher();
    if (c) c.put(key, new Response(buf)).catch(() => {});
    return buf;
  }
  async function openLocked(p) {
    const name = manifest.files[p][0];
    return decrypt(await cached("nl-locked", new URL("locked/" + name, location.href).href, async () => {
      const r = await rawFetch("locked/" + name); if (!r.ok) throw new Error(p + " " + r.status); return r.arrayBuffer();
    }));
  }
  const blobUrl = async (p) => URL.createObjectURL(new Blob([await openLocked(p)], { type: manifest.files[p][1] }));

  async function pageMode() {
    dek = (await getRec()).key;
    // locked <script src> anywhere in the page (including scripts that load their data later)
    for (const m of ["appendChild", "insertBefore"]) {
      const orig = Node.prototype[m];
      Node.prototype[m] = function (node, ...rest) {
        const p = node && node.tagName === "SCRIPT" && node.src && !node.dataset.nl ? pathOf(node.src) : null;
        if (p && manifest.files[p]) {
          node.dataset.nl = "1";
          blobUrl(p).then((u) => { node.src = u; orig.call(this, node, ...rest); }).catch(() => node.dispatchEvent(new Event("error")));
          return node;
        }
        return orig.call(this, node, ...rest);
      };
    }
    // the full-text search engine runs in this page
    await new Promise((res, rej) => { const s = document.createElement("script"); s.src = "js/ftengine.js?b=" + manifest.build; s.onload = res; s.onerror = rej; document.head.appendChild(s); });
    FT.setup({
      file: async (path) => decrypt(await cached("nl-ft", new URL(path, location.href).href, async () => { const r = await rawFetch(path, { cache: "no-cache" }); if (!r.ok) throw new Error(path + " " + r.status); return r.arrayBuffer(); })),
      bytes: async (pack, off, len) => {
        const url = new URL(`ft/p${pack}.bin`, location.href).href;
        return decrypt(await cached("nl-ft", `${url}?o=${off}&l=${len}`, async () => {
          const r = await rawFetch(url, { headers: { Range: `bytes=${off}-${off + len - 1}` } });
          if (r.status === 206) return r.arrayBuffer();
          if (r.ok) return (await r.arrayBuffer()).slice(off, off + len);
          throw new Error(url + " " + r.status);
        }));
      },
    });
    window.fetch = async (input, init) => {
      const u = typeof input === "string" ? input : input.url;
      const p = pathOf(u);
      if (p && p.startsWith("api/ft/")) return new Response(JSON.stringify(await FT.api(p.slice(7), Object.fromEntries(new URL(u, location.href).searchParams))), { headers: { "Content-Type": "application/json" } });
      if (p && manifest.files[p]) return new Response(await openLocked(p), { headers: { "Content-Type": manifest.files[p][1] } });
      return rawFetch(input, init);
    };
    // downloads of locked files (Excel/CSV export)
    document.addEventListener("click", async (e) => {
      const a = e.target.closest && e.target.closest("a[href]");
      const p = a && pathOf(a.href);
      if (!p || !manifest.files[p]) return;
      e.preventDefault();
      const t = document.createElement("a"); t.href = await blobUrl(p); t.download = a.getAttribute("download") || p.split("/").pop(); t.click();
    }, true);
  }

  function loadScripts() {
    return manifest.scripts.reduce((p, src) => p.then(() => new Promise((res) => {
      const s = document.createElement("script");
      s.src = src + "?b=" + manifest.build;
      s.onload = res; s.onerror = () => { s.remove(); res(); };
      document.body.appendChild(s);
    })), Promise.resolve());
  }

  async function open(to) {
    state = { open: true, to };
    if (mode === "sw") tellSW("unlock"); else await pageMode();
    await loadScripts();
    document.body.classList.add("nl-unlocked");
    badge();
    window.dispatchEvent(new HashChangeEvent("hashchange"));
    window.dispatchEvent(new Event("nl:unlocked"));
  }

  function lockPage() {
    NL.main.innerHTML = `<div class="gate card">
      <div class="gate-ic" aria-hidden="true"><svg viewBox="0 0 24 24"><rect x="5" y="10" width="14" height="10" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg></div>
      <h1>For EPFO staff</h1>
      <p>This part of Nidhi-Lex (the Board's memory, circulars index and lineage, full-text search of ${"circulars, CBT/EC papers, Annual Reports and manuals"}, Master Circulars, knowledge releases and EPFO finances) opens with the access key shared within EPFO.</p>
      <form id="gate-f" class="row"><input id="gate-k" type="password" autocomplete="off" spellcheck="false" placeholder="access key: six words" style="flex:1;min-width:220px" aria-label="Access key">
        <button id="gate-b">Unlock</button></form>
      <p class="small muted" id="gate-m">The key works for a week and is kept only in this browser. The public pages (overview, law, calculator, clarifications, area stories, sources) need no key.</p></div>`;
    document.getElementById("gate-k").focus();
    document.getElementById("gate-f").onsubmit = async (e) => {
      e.preventDefault();
      const m = document.getElementById("gate-m"), b = document.getElementById("gate-b");
      b.disabled = true; m.textContent = "Checking…";
      try {
        await ready();
        const to = await unlock(document.getElementById("gate-k").value);
        if (!to) { m.textContent = "That key is not valid, or it has expired. Ask for this week's key."; b.disabled = false; return; }
        m.textContent = "Opening…";
        await open(to);
      } catch (err) { m.textContent = String(err.message || err); b.disabled = false; }
    };
  }

  function badge() {
    let el = document.getElementById("gate-badge");
    if (!el) { el = document.createElement("div"); el.id = "gate-badge"; el.className = "gate-badge small"; document.querySelector(".foot").before(el); }
    el.innerHTML = state.open ? `Staff access until ${fmt(state.to)} · <a href="javascript:void 0" id="gate-lock">Lock</a>` : `<a href="#/unlock">Staff access</a>`;
    const l = document.getElementById("gate-lock");
    if (l) l.onclick = async () => { await delRec(); tellSW("lock"); location.hash = "#/"; location.reload(); };
  }

  (async function start() {
    try { manifest = await (await fetch("locked/manifest.json", { cache: "no-cache" })).json(); } catch (e) { return; }
    NL.routes.unlock = lockPage;
    const orig = {};
    for (const r of manifest.routes) if (!NL.routes[r]) { NL.routes[r] = lockPage; orig[r] = true; }
    const to = await stillValid();
    badge();
    if (to) {
      try { await ready(); await open(to); return; } catch (e) { /* fall back to the lock page */ }
    } else if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("sw.js", { scope: "./" }).catch(() => {});      // ready for offline public pages
    }
    window.dispatchEvent(new HashChangeEvent("hashchange"));
  })();
})();
