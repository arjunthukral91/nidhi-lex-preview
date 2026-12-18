/* Nidhi-Lex hosted site: service worker (build 4af4c30843).
   - Public files: network first, cached copy when offline.
   - Locked files (locked/manifest.json): fetched encrypted, cached encrypted, decrypted here with the content key the
     page stored in IndexedDB after the access key was entered. Without a valid key they answer 403.
   - /api/ft/*: answered here by ftengine.js from the encrypted static index in ft/. */
"use strict";
importScripts("js/ftengine.js?b=4af4c30843");
const BASE = new URL(self.registration.scope);
const CACHE_PUB = "nl-public-4af4c30843", CACHE_LOCK = "nl-locked", CACHE_FT = "nl-ft";
let manifest = null, keyRec = null;

self.addEventListener("install", (e) => { self.skipWaiting(); });
self.addEventListener("activate", (e) => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith("nl-public-") && k !== CACHE_PUB) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener("message", (e) => {
  if (e.data === "lock" || e.data === "unlock") { keyRec = null; manifest = null; FT.reset(); }
  if (e.data === "lock") e.waitUntil(Promise.all([caches.delete(CACHE_FT)]));
});

function idb() {
  return new Promise((res, rej) => { const r = indexedDB.open("nidhi-lex", 1); r.onupgradeneeded = () => r.result.createObjectStore("k"); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
}
async function storedKey() {
  const today = new Date().toISOString().slice(0, 10);
  if (keyRec && keyRec.to > today) return keyRec.key;
  const db = await idb();
  const rec = await new Promise((res) => { const q = db.transaction("k").objectStore("k").get("dek"); q.onsuccess = () => res(q.result); q.onerror = () => res(null); });
  if (!rec) return null;
  if (!(rec.to > today)) { db.transaction("k", "readwrite").objectStore("k").delete("dek"); return null; }      // expired: wipe
  keyRec = rec;
  return rec.key;
}
async function getManifest() {
  if (!manifest) manifest = await (await fetch(new URL("locked/manifest.json", BASE), { cache: "no-cache" })).json();
  return manifest;
}
async function open(key, buf) {
  const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: buf.slice(0, 12) }, key, buf.slice(12));
  return new Response(new Blob([plain]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).arrayBuffer();
}
async function cached(cacheName, url, fetcher) {
  const c = await caches.open(cacheName);
  const hit = await c.match(url);
  if (hit) return hit.arrayBuffer();
  const buf = await fetcher();
  await c.put(url, new Response(buf));            // stored as fetched: still encrypted
  return buf;
}

FT.setup({
  async file(path) {
    const key = await storedKey(); if (!key) throw new Error("locked");
    return open(key, await cached(CACHE_FT, new URL(path, BASE).href, async () => {
      const r = await fetch(new URL(path, BASE), { cache: "no-cache" }); if (!r.ok) throw new Error(path + " " + r.status); return r.arrayBuffer();
    }));
  },
  async bytes(pack, off, len) {
    const key = await storedKey(); if (!key) throw new Error("locked");
    const name = (manifest && manifest.ftPacks ? manifest.ftPacks[pack] : null) || `p${pack}.bin`;
    const url = new URL(`ft/${name}`, BASE);
    return open(key, await cached(CACHE_FT, `${url.href}?o=${off}&l=${len}`, async () => {
      const r = await fetch(url, { headers: { Range: `bytes=${off}-${off + len - 1}` } });
      if (r.status === 206) return r.arrayBuffer();
      if (r.ok) return (await r.arrayBuffer()).slice(off, off + len);        // a server without Range support
      throw new Error(`ft/${name} ${r.status}`);
    }));
  },
});

self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (url.origin !== BASE.origin || e.request.method !== "GET" || !url.pathname.startsWith(BASE.pathname)) return;
  const path = decodeURIComponent(url.pathname.slice(BASE.pathname.length));
  if (path.startsWith("api/ft/")) { e.respondWith(api(path.slice(7), url.searchParams)); return; }
  if (path.startsWith("locked/") || path === "sw.js") return;
  e.respondWith(route(e.request, path));
});

async function route(req, path) {
  let m = null;
  try { m = await getManifest(); } catch (err) { /* offline: fall through to the cache */ }
  if (m && m.files[path]) {
    const key = await storedKey();
    if (!key) return new Response("/* locked: enter the access key */", { status: 403, headers: { "Content-Type": "text/javascript" } });
    const [name, type] = m.files[path];
    try {
      const buf = await cached(CACHE_LOCK, new URL("locked/" + name, BASE).href, async () => {
        const r = await fetch(new URL("locked/" + name, BASE)); if (!r.ok) throw new Error(String(r.status)); return r.arrayBuffer();
      });
      return new Response(await open(key, buf), { headers: { "Content-Type": type } });
    } catch (err) {
      return new Response("/* could not open " + path + ": " + err + " */", { status: 500, headers: { "Content-Type": "text/javascript" } });
    }
  }
  try {
    const r = await fetch(req);
    if (r.ok && r.status === 200) { const c = await caches.open(CACHE_PUB); c.put(req, r.clone()); }
    return r;
  } catch (err) {
    const hit = await caches.match(req, { ignoreSearch: false }) || await caches.match(req, { ignoreSearch: true });
    return hit || new Response("offline", { status: 503 });
  }
}

async function api(path, params) {
  const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { "Content-Type": "application/json" } });
  if (!(await storedKey())) return json({ error: "locked" }, 403);
  return json(await FT.api(path, Object.fromEntries(params)));
}
