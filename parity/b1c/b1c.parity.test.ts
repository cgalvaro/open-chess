import { runParity } from "../lib/harness";

// B1c: the Rust search (through the WebAssembly build) gives the same best
// move, score, PV, node count and iterations as search.ts (golden frozen
// since B1f removed the TS engine) on 500 FX-POS positions at depths 1 to 6
// (fresh table, same node cap), and the same scoreRootMoves scores.
runParity("b1c");
