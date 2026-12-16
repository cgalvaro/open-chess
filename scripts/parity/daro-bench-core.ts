// The Daro speed benchmark itself, shared by Node and headless Chromium
// (scripts/parity/daro-bench.ts bundles this file for the browser), so both
// run exactly the same code and workload.
//
// Workload per position: a fresh full-strength search (cleared 2^19
// transposition table, as the engine's full strength uses) capped at `nodes`
// nodes, no time limit, through benchSearch of rust/daro-wasm (one call per
// position, no JSON). The node cap makes the work identical on every machine.
// The binary's bytes are passed in, so Node and the browser load it the same
// way. The TypeScript engine ran the same workload until B1f
// (parity/b1f/daro-bench.json): node counts were identical per position.

import {
  benchSearch,
  initSync,
} from "../../src/lib/engines/daro/wasm/daro_wasm";

export interface BenchOptions {
  /** Node cap per position. */
  nodes: number;
  /** Timed runs over all positions; the median run is reported. */
  runs: number;
  /** Untimed positions searched first to warm the JIT. */
  warmup: number;
}

export interface BenchRun {
  nodes: number;
  ms: number;
  nps: number;
}

export interface BenchResult {
  positions: number;
  options: BenchOptions;
  runs: BenchRun[];
  median: BenchRun;
  /** Nodes and depth reached per position in the first run (identical in every run). */
  perPosition: { nodes: number; depth: number }[];
}

const now = (): number =>
  typeof performance !== "undefined" ? performance.now() : Date.now();

type SearchOne = (fen: string) => { ms: number; nodes: number; depth: number };

const wasmSearchOne =
  (options: BenchOptions): SearchOne =>
  (fen) => {
    const start = now();
    const [nodes, depth] = benchSearch(fen, options.nodes);
    return { ms: now() - start, nodes, depth };
  };

/** Base64 of the .wasm file, decoded here so the browser needs no fetch. */
export const loadWasmFromBase64 = (base64: string): void => {
  const text = atob(base64);
  const bytes = new Uint8Array(text.length);
  for (let i = 0; i < text.length; i++) bytes[i] = text.charCodeAt(i);
  initSync({ module: bytes });
};

/** `wasmBase64`: the binary to load (base64 of daro_bg.wasm). */
export const runDaroBench = (
  fens: string[],
  options: BenchOptions,
  wasmBase64: string
): BenchResult => {
  loadWasmFromBase64(wasmBase64);
  const searchOne = wasmSearchOne(options);

  for (let i = 0; i < Math.min(options.warmup, fens.length); i++) {
    searchOne(fens[i]);
  }

  const runs: BenchRun[] = [];
  let perPosition: BenchResult["perPosition"] = [];
  for (let r = 0; r < options.runs; r++) {
    let nodes = 0;
    let ms = 0;
    const per: BenchResult["perPosition"] = [];
    for (const fen of fens) {
      const one = searchOne(fen);
      nodes += one.nodes;
      ms += one.ms;
      per.push({ nodes: one.nodes, depth: one.depth });
    }
    runs.push({ nodes, ms, nps: Math.round((nodes / ms) * 1000) });
    if (r === 0) perPosition = per;
  }
  const sorted = [...runs].sort((a, b) => a.nps - b.nps);
  return {
    positions: fens.length,
    options,
    runs,
    median: sorted[Math.floor(sorted.length / 2)],
    perPosition,
  };
};
