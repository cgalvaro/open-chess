#!/usr/bin/env node
// Static server for the exported build, for the UI parity scenarios.
//   node scripts/parity/serve.mjs [dir=out] [port=3400] [--prefix /sub]
// Serves dir at "/" (or under a prefix, to test a build made with
// NEXT_PUBLIC_BASE_PATH=/sub). Extensionless routes resolve to .html like
// GitHub Pages does. Read only: it never writes into dir.
import { createReadStream, existsSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, normalize } from "node:path";

const args = process.argv.slice(2).filter((a) => !a.startsWith("--"));
const dir = args[0] ?? "out";
const port = Number(args[1] ?? 3400);
const pi = process.argv.indexOf("--prefix");
const prefix = pi >= 0 ? process.argv[pi + 1].replace(/\/$/, "") : "";

const TYPES = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".mjs": "text/javascript",
  ".css": "text/css", ".json": "application/json", ".wasm": "application/wasm", ".svg": "image/svg+xml",
  ".png": "image/png", ".ico": "image/x-icon", ".webmanifest": "application/manifest+json",
  ".mp3": "audio/mpeg", ".woff2": "font/woff2", ".onnx": "application/octet-stream", ".txt": "text/plain",
};

const resolve = (urlPath) => {
  let p = decodeURIComponent(urlPath.split("?")[0]);
  if (prefix) {
    if (p !== prefix && !p.startsWith(prefix + "/")) return null;
    p = p.slice(prefix.length) || "/";
  }
  const file = normalize(join(dir, p));
  if (!file.startsWith(normalize(dir))) return null;
  for (const c of [file, file + ".html", join(file, "index.html")]) {
    if (existsSync(c) && statSync(c).isFile()) return c;
  }
  return null;
};

createServer((req, res) => {
  const file = resolve(req.url ?? "/") ?? (existsSync(join(dir, "404.html")) ? join(dir, "404.html") : null);
  if (!file) {
    res.writeHead(404).end("not found");
    return;
  }
  const missing = !resolve(req.url ?? "/");
  res.writeHead(missing ? 404 : 200, { "content-type": TYPES[extname(file)] ?? "application/octet-stream", "cache-control": "no-cache" });
  createReadStream(file).pipe(res);
}).listen(port, "127.0.0.1", () => console.log(`serving ${dir} at http://127.0.0.1:${port}${prefix}/`));
