// WebAssembly support check for the engine builds (spec A06 section 5).

/** The smallest valid module: the magic "\0asm" and version 1. */
const MINIMAL_WASM_MODULE = [0x00, 0x61, 0x73, 0x6d, 0x01, 0x00, 0x00, 0x00];

export const isWasmSupported = (): boolean => {
  try {
    if (typeof WebAssembly !== "object" || WebAssembly === null) return false;
    return WebAssembly.validate(Uint8Array.from(MINIMAL_WASM_MODULE));
  } catch {
    return false;
  }
};
