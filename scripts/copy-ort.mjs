// Copies the ONNX Runtime WebAssembly files that the Maia worker loads at
// run time from node_modules/onnxruntime-web/dist to public/maia/ort.
// Runs before dev and build (package.json predev and prebuild), so the files
// always match the installed onnxruntime-web version. Files that are already
// up to date are left alone.
import { copyFileSync, existsSync, mkdirSync, readdirSync, statSync, unlinkSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const source = join(root, "node_modules", "onnxruntime-web", "dist");
const target = join(root, "public", "maia", "ort");

// The worker imports the "onnxruntime-web/wasm" bundle, which embeds the
// JavaScript glue, so only the binary is fetched. The glue module is copied
// too in case a build resolves the non-bundled entry.
const FILES = ["ort-wasm-simd-threaded.wasm", "ort-wasm-simd-threaded.mjs"];

if (!existsSync(source)) {
  console.error("copy-ort: onnxruntime-web is not installed; run npm install");
  process.exit(1);
}
mkdirSync(target, { recursive: true });

let copied = 0;
for (const name of FILES) {
  const from = join(source, name);
  const to = join(target, name);
  if (!existsSync(from)) {
    console.error(`copy-ort: missing ${from}`);
    process.exit(1);
  }
  const a = statSync(from);
  if (existsSync(to)) {
    const b = statSync(to);
    if (b.size === a.size && b.mtimeMs >= a.mtimeMs) continue;
  }
  copyFileSync(from, to);
  copied++;
}
// Remove files of other runtime flavours left by older versions.
for (const name of readdirSync(target)) {
  if (!FILES.includes(name)) unlinkSync(join(target, name));
}
console.log(`copy-ort: ${copied} file(s) copied to public/maia/ort`);
