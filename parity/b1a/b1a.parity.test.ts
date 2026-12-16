import { describe, expect, it } from "vitest";
import { runParity } from "../lib/harness";
import { legalityFuzz, wasmEngine } from "../lib/daro";

// B1a: the Rust board (through the WebAssembly build) against the golden
// recorded from board.ts (frozen since B1f removed the TS engine): perft,
// keys, rules, FEN and UCI.
runParity("b1a");

// The legality fuzz of the former src/lib/engines/daro/fuzz.test.ts, same
// seeds, against chess.js, driven through the WASM build.
describe("parity b1a legality fuzz", () => {
  it("agrees with chess.js over the fuzz playouts", { timeout: 300_000 }, () => {
    const result = legalityFuzz(wasmEngine);
    expect(result.mismatches).toEqual([]);
    expect(result.positions).toBeGreaterThan(5000);
    expect(result.fenPositions).toBeGreaterThan(1000);
  });
});
