import { runParity } from "../lib/harness";

// B1b: the Rust evaluation (through the WebAssembly build) gives the same
// integer score as eval.ts (golden frozen since B1f removed the TS engine)
// on every FX-POS position, from both sides to move.
runParity("b1b");
