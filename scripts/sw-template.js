/* Open Chess service worker. Generated at build time by
 * scripts/generate-sw.mjs from this template; the generator prepends
 * `const MANIFEST = {...}`. Do not edit out/sw.js by hand.
 *
 * Strategy
 * - Install: precache the small app shell (route HTML, JS, CSS, fonts,
 *   icons and the default piece sets) in a cache named by the build
 *   version.
 * - After the first visit the page posts {type: "warm"}: the worker then
 *   fetches the puzzles, explorer, lessons, openings and the default engines
 *   (Stockfish for analysis, Daro for the first ladder rungs)
 *   in the background, so those work offline without being opened first.
 * - Every public file outside the shell (data, engines, other piece sets) is
 *   kept in one unversioned cache under its content hash: a deploy keeps the
 *   files that did not change and drops only the ones that did.
 * - Navigations: network first with a short timeout, falling back to the
 *   cached route HTML (so /play maps to play.html).
 * - _next/static: cache first (file names are content hashed).
 * - Worker scripts are answered with a fresh Response, so the worker keeps
 *   the URL it was started with (Turbopack and Stockfish read their
 *   parameters from the query or the fragment).
 * - maia/ is left to the Maia worker, which caches those files itself.
 * - The previous build's shell is kept, so a tab left open across a deploy
 *   can still load its chunks.
 * - Never touches other origins (api.github.com, lichess.org, chess.com) or
 *   non-GET requests.
 */
/* global MANIFEST */
const PREFIX = "chessdaro-";
const PRECACHE = `${PREFIX}precache-${MANIFEST.version}`;
const RUNTIME = `${PREFIX}runtime-${MANIFEST.version}`;
const FILES = `${PREFIX}files`;
const META = `${PREFIX}meta`;
/** Caches owned by the app itself (the Maia model and runtime). */
const FOREIGN = [`${PREFIX}maia-`];
const SCOPE_PATH = new URL(self.registration.scope).pathname; // ends with "/"
const NAV_TIMEOUT_MS = 3500;
const WARM_CONCURRENCY = 4;

const abs = (rel) => new URL(rel, self.registration.scope).toString();
const ROUTES = new Map(Object.entries(MANIFEST.routes)); // "play" -> "play.html"
const ASSETS = new Map(Object.entries(MANIFEST.assets)); // rel -> content hash
/** Cache key of a public file: its URL plus its content hash. */
const assetKey = (rel) => `${abs(rel)}?v=${ASSETS.get(rel)}`;

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(PRECACHE);
      for (const rel of MANIFEST.precache) {
        const url = abs(rel);
        if (await cache.match(url)) continue;
        const res = await fetch(new Request(url, { cache: "reload" }));
        if (!res.ok) throw new Error(`Precache failed for ${rel}: ${res.status}`);
        await cache.put(url, res);
      }
      await self.skipWaiting();
    })()
  );
});

/** Versions whose shell is kept: this build and the one before it. */
const keptVersions = async () => {
  const meta = await caches.open(META);
  const key = abs("__versions");
  let list = [];
  try {
    const res = await meta.match(key);
    if (res) list = await res.json();
  } catch {
    list = [];
  }
  list = [...list.filter((v) => v !== MANIFEST.version), MANIFEST.version].slice(-2);
  await meta.put(key, new Response(JSON.stringify(list)));
  return list;
};

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const versions = await keptVersions();
      const keep = new Set([FILES, META]);
      for (const v of versions) {
        keep.add(`${PREFIX}precache-${v}`);
        keep.add(`${PREFIX}runtime-${v}`);
      }
      for (const name of await caches.keys()) {
        if (!name.startsWith(PREFIX) || keep.has(name)) continue;
        if (FOREIGN.some((p) => name.startsWith(p))) continue;
        await caches.delete(name);
      }
      // Drop files this build no longer ships or that changed.
      const wanted = new Set([...ASSETS.keys()].map(assetKey));
      const files = await caches.open(FILES);
      for (const req of await files.keys()) {
        if (!wanted.has(req.url)) await files.delete(req);
      }
      await self.clients.claim();
    })()
  );
});

const routeHtml = (rel) => {
  const clean = rel.replace(/\/+$/, "");
  if (clean === "" || clean === "index") return "index.html";
  if (clean.endsWith(".html")) return clean;
  return ROUTES.get(clean) ?? null;
};

const fromCaches = async (url) =>
  (await caches.match(url, { ignoreSearch: true })) ?? null;

const handleNavigation = async (request, rel) => {
  const html = routeHtml(rel);
  const cachedUrl = html ? abs(html) : null;
  try {
    const network = fetch(request);
    const res = await Promise.race([
      network,
      new Promise((_, reject) =>
        setTimeout(() => reject(new Error("timeout")), NAV_TIMEOUT_MS)
      ),
    ]);
    if (res.ok && cachedUrl) {
      const copy = res.clone();
      caches.open(PRECACHE).then((c) => c.put(cachedUrl, copy)).catch(() => {});
    }
    return res;
  } catch {
    if (cachedUrl) {
      const cached = await fromCaches(cachedUrl);
      if (cached) return cached;
    }
    const notFound = await fromCaches(abs("404.html"));
    return notFound ?? Response.error();
  }
};

/** Only complete, same-origin successes are stored (no partial responses). */
const storable = (res) => res.ok && res.status === 200 && res.type === "basic";

const cacheFirst = async (request, cacheName) => {
  const cached = await caches.match(request, { ignoreSearch: true });
  if (cached) return cached;
  const res = await fetch(request);
  if (storable(res)) {
    const copy = res.clone();
    caches.open(cacheName).then((c) => c.put(request, copy)).catch(() => {});
  }
  return res;
};

/** A public file from the content-hashed cache, fetched and stored once. */
const assetFirst = async (request, rel) => {
  const key = assetKey(rel);
  const cache = await caches.open(FILES);
  const cached = await cache.match(key);
  if (cached) return cached;
  const res = await fetch(request);
  if (storable(res)) {
    const copy = res.clone();
    cache.put(key, copy).catch(() => {});
  }
  return res;
};

/**
 * A cached response keeps the URL it was stored under, and a worker takes
 * its location from the response, so a worker started with `#params=...` or
 * `?params=...` would lose them. A new Response has no URL of its own, so the
 * worker keeps the URL it was created with.
 */
const asWorkerScript = (res) =>
  res.ok
    ? new Response(res.body, {
        status: res.status,
        statusText: res.statusText,
        headers: res.headers,
      })
    : res;

/** Fetches the files listed in MANIFEST.warm that are not cached yet. */
let warming = null;
const warm = () => {
  warming ??= (async () => {
    const cache = await caches.open(FILES);
    const queue = [];
    for (const rel of MANIFEST.warm) {
      if (!(await cache.match(assetKey(rel)))) queue.push(rel);
    }
    const next = async () => {
      for (let rel = queue.shift(); rel; rel = queue.shift()) {
        try {
          const res = await fetch(abs(rel));
          if (storable(res)) await cache.put(assetKey(rel), res);
        } catch {
          // Offline or gone: the next visit tries again.
        }
      }
    };
    await Promise.all(Array.from({ length: WARM_CONCURRENCY }, next));
  })().finally(() => {
    warming = null;
  });
  return warming;
};

self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "warm") event.waitUntil(warm());
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (!url.pathname.startsWith(SCOPE_PATH)) return;
  if (request.headers.has("range")) return;
  const rel = decodeURIComponent(url.pathname.slice(SCOPE_PATH.length));
  if (rel === "sw.js" || rel.startsWith("maia/")) return;

  if (request.mode === "navigate") {
    event.respondWith(handleNavigation(request, rel));
    return;
  }
  const response = ASSETS.has(rel)
    ? assetFirst(request, rel)
    : cacheFirst(request, RUNTIME);
  const isWorker =
    request.destination === "worker" || request.destination === "sharedworker";
  event.respondWith(isWorker ? response.then(asWorkerScript) : response);
});
