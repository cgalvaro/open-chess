// The shipped Maia-2 model and runtime files (public/maia). Change the file
// name and these constants together when the model changes, so a cached
// copy of an older model is never used: the cache name carries the hash.

import { assetPath } from "@/lib/assetPath";
import { MAIA_CACHE_PREFIX } from "./assetCache";

export const MAIA_MODEL = Object.freeze({
  /** Path under public/. */
  path: "/maia/maia2-rapid.onnx",
  bytes: 93_246_338,
  sha256: "027ddb8c1a8b7235b6e51827cffe325f9cb95fd4523dce65a131547c034ccfc9",
  /** Maia-2 rapid weights from CSSLab/maia2 (MIT), as ONNX. */
  version: "maia2-rapid",
  license: "MIT",
});

/** ONNX Runtime WebAssembly binary, copied by scripts/copy-ort.mjs. */
export const ORT_WASM_PATH = "/maia/ort/ort-wasm-simd-threaded.wasm";

/**
 * Cache Storage names: they change with the model and the runtime. The
 * model name carries the model version and hash, so the Maia-3 cache
 * (`...model-47172964fecd`) is never read and is deleted on the next load.
 */
export const maiaModelCacheName = (): string =>
  `${MAIA_CACHE_PREFIX}model-${MAIA_MODEL.version}-${MAIA_MODEL.sha256.slice(0, 12)}`;
export const ortCacheName = (ortVersion: string): string =>
  `${MAIA_CACHE_PREFIX}ort-${ortVersion}`;

export const maiaModelUrl = (): string => assetPath(MAIA_MODEL.path);
export const ortWasmUrl = (): string => assetPath(ORT_WASM_PATH);

/** Size to show before the first download, in MB (model plus runtime). */
export const MAIA_DOWNLOAD_MB = 108;
