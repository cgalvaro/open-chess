// Generates out/sw.js after `next build` (runs as the "postbuild" script).
// Lists the static export, picks the app shell to precache, versions the
// shell cache by a hash of the precached files, lists every other public file
// with its own content hash (so unchanged files survive a deploy), and writes
// the service worker from scripts/sw-template.js.
// Usage: node scripts/generate-sw.mjs [outDir]. Without an argument it uses
// NEXT_DIST_DIR when set (a static export with a custom distDir is written
// there), else out/.
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const outDir = resolve(
  root,
  process.argv[2] ?? (process.env.NEXT_DIST_DIR || "out")
);

/**
 * Engine files fetched after the first visit: the default analysis engine
 * (Stockfish 18 Lite, keep in sync with src/constants.ts) and Daro's
 * WebAssembly build, which plays the lowest ladder rungs (keep in sync with
 * DARO_WASM_PATH in src/lib/engines/daro/wasm/url.ts).
 */
const DEFAULT_ENGINE_FILES = [
  "engines/daro/daro_bg.wasm",
  "engines/stockfish-18/stockfish-18-lite-single.js",
  "engines/stockfish-18/stockfish-18-lite-single.wasm",
];
/**
 * Piece sets precached: the featured sets of the Appearance settings
 * (src/sections/settings/appearance.tsx, FEATURED) (the house set serves
 * captured pieces and figurines too). Other sets are cached the first time they are used.
 */
const DEFAULT_PIECE_SETS = ["chessnut", "celtic", "fantasy", "firi"];

const toPosix = (p) => p.split(sep).join("/");

const walk = (dir) =>
  readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? walk(p) : [toPosix(relative(outDir, p))];
  });

/**
 * Data fetched in the background after the first visit, so Puzzles, Learn,
 * the photographs, the explorer and the default analysis engine work offline without having
 * been opened online first. Not part of the install precache, which stays
 * the small app shell.
 */
const isWarmed = (f) =>
  /^(puzzles|explorer|lessons|openings)\/.+\.json$/.test(f) ||
  /^scenes\/.+\.webp$/.test(f) ||
  DEFAULT_ENGINE_FILES.includes(f);

/** Pure selection logic, exported for tests. */
export const buildManifest = (files, contentHash) => {
  const isPrecached = (f) =>
    (f.endsWith(".html") && !f.startsWith("dev/")) ||
    (f.startsWith("_next/static/") && /\.(js|css|woff2|ttf)$/.test(f)) ||
    DEFAULT_PIECE_SETS.some((set) => f.startsWith(`piece/${set}/`)) ||
    /^(favicon\.ico|site\.webmanifest|apple-touch-icon\.png|android-chrome-\d+x\d+\.png|maskable-\d+x\d+\.png|favicon-\d+x\d+\.png)$/.test(f);

  const precache = files.filter((f) => f !== "sw.js" && isPrecached(f)).sort();
  const routes = {};
  for (const f of files) {
    // The /dev pages are not part of the app: no offline route for them.
    if (!f.endsWith(".html") || f === "index.html" || f.startsWith("dev/")) continue;
    const route = f.slice(0, -".html".length);
    if (route.endsWith("/index")) routes[route.slice(0, -"/index".length)] = f;
    else routes[route] = f;
  }
  // Every other public file: kept in one unversioned cache under its content
  // hash. The Maia files are left out: the Maia worker caches them itself.
  const isAsset = (f) =>
    f !== "sw.js" &&
    !f.startsWith("_next/") &&
    !f.startsWith("maia/") &&
    !f.endsWith(".html") &&
    !isPrecached(f);
  const assets = {};
  for (const f of files.filter(isAsset).sort()) assets[f] = contentHash(f);
  const warm = Object.keys(assets).filter(isWarmed);
  const hash = createHash("sha256");
  for (const f of precache) hash.update(`${f}\n${contentHash(f)}\n`);
  return {
    version: hash.digest("hex").slice(0, 12),
    precache,
    routes,
    assets,
    warm,
  };
};

/**
 * Content hash of one file of the export: the first 12 hex digits of its
 * sha1. Every file is keyed by content, engines included, so a rebuilt
 * binary of the same size (daro_bg.wasm after `npm run wasm`) replaces the
 * cached copy on the next deploy.
 */
export const fileHash = (dir, f) =>
  createHash("sha1").update(readFileSync(join(dir, f))).digest("hex").slice(0, 12);

const main = () => {
  if (!existsSync(outDir)) {
    console.error(`generate-sw: ${outDir} does not exist. Run next build first.`);
    process.exit(1);
  }
  const files = walk(outDir);
  const manifest = buildManifest(files, (f) => fileHash(outDir, f));
  const template = readFileSync(join(root, "scripts", "sw-template.js"), "utf8");
  const body = `const MANIFEST = ${JSON.stringify(manifest)};\n${template}`;
  writeFileSync(join(outDir, "sw.js"), body);
  const size = (list) =>
    (list.reduce((n, f) => n + statSync(join(outDir, f)).size, 0) / 1048576).toFixed(1);
  console.log(
    `generate-sw: version ${manifest.version}, ${manifest.precache.length} files precached (${size(manifest.precache)} MB), ${manifest.warm.length} fetched after the first visit (${size(manifest.warm)} MB), ${Object.keys(manifest.routes).length} routes.`
  );
};

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main();
}
