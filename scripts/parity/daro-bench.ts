// Nodes per second of the Daro engine (the committed WebAssembly build of
// rust/daro-wasm) on 50 FX-POS positions, in Node and in headless Chromium,
// with the ratio to the TypeScript engine's last measurement.
//
//   npm run bench:daro                       # Node and Chromium
//   npm run bench:daro -- --no-browser       # Node only
//   npm run bench:daro -- --nodes 200000 --runs 5 --out /tmp/x.json
//
// Writes parity/b1f/daro-bench-wasm.json by default. The TypeScript engine was
// removed in B1f; its numbers stay in parity/b0/daro-bench.json (B0) and
// parity/b1f/daro-bench.json (B1f: TS and WASM measured in the same session,
// the speed gate: 2.77 times in Chromium). The ratio printed here is against
// that B1f TS measurement, so it only means something on the same machine.
//
// Positions: 50 FX-POS positions (parity/fixtures/positions.json) evenly
// spaced over the file, skipping finished games. Workload and timing are in
// daro-bench-core.ts; the browser runs the same file, bundled with esbuild
// and injected into about:blank (main thread, no server needed).
// Chromium comes from the preinstalled Playwright (require("playwright")).

import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { cpus } from "node:os";
import { dirname, join, relative, resolve } from "node:path";
import { build } from "esbuild";
import {
  BenchOptions,
  BenchResult,
  loadWasmFromBase64,
  runDaroBench,
} from "./daro-bench-core";
import { DaroBoard } from "../../src/lib/engines/daro/wasm/daro_wasm";

const root = join(__dirname, "..", "..");
const args = process.argv.slice(2);
const flag = (name: string, fallback: string): string => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 && args[i + 1] !== undefined ? args[i + 1] : fallback;
};

const COUNT = Number(flag("positions", "50"));
const options: BenchOptions = {
  nodes: Number(flag("nodes", "100000")),
  runs: Number(flag("runs", "3")),
  warmup: Number(flag("warmup", "5")),
};
const outPath = resolve(root, flag("out", "parity/b1f/daro-bench-wasm.json"));
const TS_BASELINE = join(root, "parity", "b1f", "daro-bench.json");
const withBrowser = !args.includes("--no-browser");
const wasmPath = join(root, "public", "engines", "daro", "daro_bg.wasm");
const wasmBase64 = (): string => readFileSync(wasmPath).toString("base64");

const selectPositions = (count: number): string[] => {
  const all = (
    JSON.parse(
      readFileSync(join(root, "parity", "fixtures", "positions.json"), "utf8")
    ) as { positions: { fen: string }[] }
  ).positions.map((p) => p.fen);
  const picked: string[] = [];
  const step = all.length / count;
  for (let i = 0; i < count; i++) {
    for (let j = Math.floor(i * step); j < all.length; j++) {
      const fen = all[j];
      if (picked.includes(fen)) continue;
      const board = new DaroBoard(fen);
      const ongoing = board.gameStatus() === "ongoing";
      board.free();
      if (!ongoing) continue;
      picked.push(fen);
      break;
    }
  }
  return picked;
};

// Just the Playwright surface used here (Playwright is preinstalled globally,
// not a dependency of the app, so its types are not available to tsc).
interface Page {
  addScriptTag(options: { content: string }): Promise<unknown>;
  evaluate<R, A>(fn: (arg: A) => R, arg: A): Promise<R>;
}
interface Browser {
  newPage(): Promise<Page>;
  version(): string;
  close(): Promise<void>;
}
const launchChromium = (): Promise<Browser> => {
  const requireHere = createRequire(__filename);
  const { chromium } = requireHere("playwright") as {
    chromium: { launch(): Promise<Browser> };
  };
  return chromium.launch();
};

const runInChromium = async (fens: string[]): Promise<BenchResult> => {
  const bundle = await build({
    entryPoints: [join(__dirname, "daro-bench-core.ts")],
    bundle: true,
    format: "iife",
    globalName: "DaroBench",
    platform: "browser",
    target: "es2021",
    write: false,
  });
  const browser = await launchChromium();
  try {
    const page = await browser.newPage();
    await page.addScriptTag({ content: bundle.outputFiles[0].text });
    return await page.evaluate(
      ([f, o, w]) =>
        (
          window as unknown as {
            DaroBench: { runDaroBench: typeof runDaroBench };
          }
        ).DaroBench.runDaroBench(f, o, w),
      [fens, options, wasmBase64()] as [string[], BenchOptions, string]
    );
  } finally {
    await browser.close();
  }
};

const browserVersion = async (): Promise<string> => {
  const browser = await launchChromium();
  const version = browser.version();
  await browser.close();
  return version;
};

const show = (label: string, r: BenchResult) => {
  const runs = r.runs.map((x) => x.nps.toLocaleString("en-US")).join(", ");
  console.log(
    `${label}: median ${r.median.nps.toLocaleString("en-US")} nodes/s ` +
      `(${r.median.nodes.toLocaleString("en-US")} nodes in ${Math.round(r.median.ms)} ms; runs: ${runs})`
  );
};

const sameNodes = (a: BenchResult, b: BenchResult): boolean =>
  a.perPosition.length === b.perPosition.length &&
  a.perPosition.every((p, i) => p.nodes === b.perPosition[i].nodes);

/** The TS engine's medians from the B1f report, if it is there. */
const tsBaseline = (): { node: number; chromium: number | null } | null => {
  try {
    const r = JSON.parse(readFileSync(TS_BASELINE, "utf8")) as {
      ts: {
        node: { median: { nps: number } };
        chromium: { median: { nps: number } } | null;
      };
    };
    return {
      node: r.ts.node.median.nps,
      chromium: r.ts.chromium?.median.nps ?? null,
    };
  } catch {
    return null;
  }
};

const main = async () => {
  const wasm = wasmBase64();
  loadWasmFromBase64(wasm);
  const fens = selectPositions(COUNT);
  const positionsSha = createHash("sha256")
    .update(fens.join("\n"))
    .digest("hex");
  console.log(
    `daro-bench: WebAssembly build, ${fens.length} FX-POS positions, ${options.nodes.toLocaleString("en-US")} nodes each, ${options.runs} runs`
  );
  const node = runDaroBench(fens, options, wasm);
  show(`Node ${process.version}`, node);
  let chromium: (BenchResult & { version: string }) | null = null;
  if (withBrowser) {
    const result = await runInChromium(fens);
    chromium = { ...result, version: await browserVersion() };
    show(`Chromium ${chromium.version}`, chromium);
    if (!sameNodes(result, node))
      console.warn("daro-bench: node counts differ between Node and Chromium");
  }
  const ts = tsBaseline();
  const ratio = (a: number, b: number) => Math.round((a / b) * 100) / 100;
  const versusTs = ts
    ? {
        node: ratio(node.median.nps, ts.node),
        chromium:
          chromium && ts.chromium
            ? ratio(chromium.median.nps, ts.chromium)
            : null,
      }
    : null;
  if (versusTs)
    console.log(
      `daro-bench: versus the TS engine of ${relative(root, TS_BASELINE)}: Node ${versusTs.node}x` +
        (versusTs.chromium !== null ? `, Chromium ${versusTs.chromium}x` : "")
    );
  const report = {
    item: "B1f",
    engine: "wasm",
    date: new Date().toISOString(),
    machine: { cpu: cpus()[0]?.model ?? "unknown", cores: cpus().length },
    positions: { count: fens.length, sha256: positionsSha, fens },
    options,
    node: { version: process.version, ...node },
    chromium,
    versusTs,
  };
  mkdirSync(dirname(outPath), { recursive: true });
  writeFileSync(outPath, `${JSON.stringify(report, null, 1)}\n`);
  console.log(`daro-bench: wrote ${relative(root, outPath)}`);
};

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
