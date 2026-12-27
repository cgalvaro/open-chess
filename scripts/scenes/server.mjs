// Serves the scene renderer and saves what it draws to public/scenes.
// node scripts/scenes/server.mjs, then open http://localhost:3040
import { createServer } from "node:http";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const out = join(here, "../../public/scenes");
const TYPES = { ".html": "text/html", ".js": "text/javascript" };

createServer(async (req, res) => {
  const path = new URL(req.url, "http://localhost").pathname;
  if (req.method === "POST") {
    const name = path.match(/^\/save\/([a-z0-9-]+\.webp)$/)?.[1];
    if (!name) return res.writeHead(400).end();
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    await mkdir(out, { recursive: true });
    await writeFile(join(out, name), Buffer.concat(chunks));
    return res.writeHead(204).end();
  }
  const file = { "/": "index.html", "/render.js": "render.js" }[path];
  if (!file) return res.writeHead(404).end();
  res.writeHead(200, {
    "content-type": TYPES[file.slice(file.lastIndexOf("."))],
    "cache-control": "no-store",
  });
  res.end(await readFile(join(here, file)));
}).listen(3040, "127.0.0.1", () => console.log("Scenes on http://localhost:3040"));
