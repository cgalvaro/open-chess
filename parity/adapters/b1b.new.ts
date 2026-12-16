// B1B of docs/RUST_MIGRATION.md (Phase B): the report the frozen
// golden holds (recorded from TS by the retired b1b.old.ts), run on the
// Rust port through the committed WebAssembly build
// (public/engines/daro/daro_bg.wasm, rebuilt by `npm run wasm`).
import { b1bReport, wasmEngine } from "../lib/daro";

export const item = "b1b";

export const sources = [
  "rust/daro-core/src/board.rs",
  "rust/daro-core/src/rng.rs",
  "rust/daro-core/src/eval.rs",
  "rust/daro-wasm/src/lib.rs",
  "parity/lib/daro.ts",
];

export const run = async (): Promise<unknown> => b1bReport(wasmEngine);
