// B1C of docs/RUST_MIGRATION.md (Phase B): the report the frozen
// golden holds (recorded from TS by the retired b1c.old.ts), run on the
// Rust search through the committed WebAssembly build
// (public/engines/daro/daro_bg.wasm, rebuilt by `npm run wasm`).
import { b1cReport, wasmSearch } from "../lib/daro";

export const item = "b1c";

export const sources = [
  "rust/daro-core/src/board.rs",
  "rust/daro-core/src/eval.rs",
  "rust/daro-core/src/search.rs",
  "rust/daro-wasm/src/lib.rs",
  "parity/lib/daro.ts",
];

export const run = async (): Promise<unknown> => b1cReport(wasmSearch);
