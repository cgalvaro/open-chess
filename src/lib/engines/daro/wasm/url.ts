// URL of the Rust build of Daro. Kept apart from loader.ts so the main thread
// can compute it without bundling the WebAssembly glue.

import { assetPath } from "@/lib/assetPath";
import { DARO_WASM_BUILD } from "./build";

/** Public path of the binary, relative to the site root. */
export const DARO_WASM_PATH = "/engines/daro/daro_bg.wasm";

/** URL of the binary; the hash busts HTTP caches when the build changes. */
export const daroWasmUrl = (): string =>
  `${assetPath(DARO_WASM_PATH)}?v=${DARO_WASM_BUILD.sha256.slice(0, 12)}`;
