// Loads the committed binary (public/engines/daro/daro_bg.wasm) in Node, for
// tests and scripts. Not imported by the app.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { loadDaroWasmSync } from "./loader";
import { DARO_WASM_PATH } from "./url";

/** Absolute path of the committed binary. */
export const daroWasmFile = (): string =>
  join(__dirname, "..", "..", "..", "..", "..", "public", DARO_WASM_PATH);

/** Instantiates the binary once; later calls do nothing. */
export const loadDaroWasmNode = (): void => {
  loadDaroWasmSync(readFileSync(daroWasmFile()));
};
