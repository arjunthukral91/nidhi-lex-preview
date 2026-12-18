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

  async function swReady() {
    if (!("serviceWorker" in navigator)) throw new Error("This browser cannot open the staff pages (no service worker support).");
    await navigator.serviceWorker.register("sw.js", { scope: "./" });
    await navigator.serviceWorker.ready;
    if (!navigator.serviceWorker.controller) await new Promise((res) => { navigator.serviceWorker.addEventListener("controllerchange", res, { once: true }); setTimeout(res, 3000); });
    if (!navigator.serviceWorker.controller) { location.reload(); await new Promise(() => {}); }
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
    tellSW("unlock");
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
        await swReady();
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
      try { await swReady(); await open(to); return; } catch (e) { /* fall back to the lock page */ }
    } else if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("sw.js", { scope: "./" }).catch(() => {});      // ready for offline public pages
    }
    window.dispatchEvent(new HashChangeEvent("hashchange"));
  })();
})();
