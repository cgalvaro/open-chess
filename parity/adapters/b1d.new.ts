// B1D of docs/RUST_MIGRATION.md (Phase B): the report the frozen
// golden holds (recorded from TS by the retired b1d.old.ts),
// run on the Rust human model through the committed WebAssembly build
// (public/engines/daro/daro_bg.wasm, rebuilt by `npm run wasm`).
import { b1dReport, wasmHuman } from "../lib/daro";

export const item = "b1d";

export const sources = [
  "rust/daro-core/src/board.rs",
  "rust/daro-core/src/eval.rs",
  "rust/daro-core/src/search.rs",
  "rust/daro-core/src/human.rs",
  "rust/daro-core/src/rng.rs",
  "rust/daro-core/src/fdlibm.rs",
  "rust/daro-core/src/engine.rs",
  "rust/daro-wasm/src/lib.rs",
  "parity/lib/daro.ts",
];

export const run = async (): Promise<unknown> => b1dReport(wasmHuman);
