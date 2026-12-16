// Request and result types of the Daro engine, the messages between the Daro
// client and its Web Worker, and the handler the worker runs (kept here so it
// can be tested without a worker). The engine itself is the Rust build in
// rust/daro-wasm (wasm/loader.ts); these types are its JSON contract.

export interface DaroMoveRequest {
  // Starting position, defaults to the standard start.
  fen?: string;
  // UCI moves played from `fen`. Passing the game moves (rather than only the
  // current FEN) lets the engine see repetitions.
  moves?: string[];
  // Target strength, clamped to [DARO_MIN_ELO, DARO_MAX_ELO]. Defaults to
  // full strength.
  elo?: number;
  // Seed for the human model. Same seed, position and level give the same
  // move (unless a time limit cuts the search). Random when omitted.
  seed?: number;
  // Time cap. Full strength uses it as its thinking time (default 1000 ms);
  // weaker levels are limited by nodes and only use it as a safety cap
  // (default 5000 ms).
  moveTimeMs?: number;
  // Optional node cap for the full-strength search (handy for tests).
  nodes?: number;
}

export interface DaroEvaluation {
  // From White's point of view, like the rest of the app. Exactly one of
  // cp and mate is set.
  cp?: number;
  // Moves to mate, positive if White mates.
  mate?: number;
}

export interface DaroMoveResult {
  // UCI move, null when the game is already over.
  move: string | null;
  evaluation: DaroEvaluation;
  depth: number;
  nodes: number;
  timeMs: number;
  // Principal variation (full strength only, else just the move).
  pv: string[];
  // Elo label actually used after clamping.
  elo: number;
}

// Strength scale (rust/daro-core/src/human.rs, calibration in README.md).
/** Weakest level: the first knob anchor. */
export const DARO_MIN_ELO = 375;
/** Elo label of full strength (no handicap at all). */
export const DARO_MAX_ELO = 2350;
/** Mate in one is always played from this level up. */
export const MATE_GUARD_ELO = 500;

export type WorkerMoveRequest = DaroMoveRequest;

// Sent with every request: the worker loads the binary from `url` once,
// then answers with it.
export interface WorkerWasmOption {
  url: string;
}

export type DaroWorkerInput =
  | { type: "ping"; id: number; wasm: WorkerWasmOption }
  | {
      type: "move";
      id: number;
      request: WorkerMoveRequest;
      wasm: WorkerWasmOption;
    };

export type DaroWorkerOutput =
  | { type: "pong"; id: number }
  | { type: "result"; id: number; result: DaroMoveResult }
  | { type: "error"; id: number; message: string };

export const errorMessage = (error: unknown): string =>
  error instanceof Error ? error.message : String(error);

/** Prefix of the error the worker sends when the binary cannot be loaded. */
export const WASM_LOAD_ERROR = "Daro WebAssembly failed to load";

export const handleDaroMessage = (
  data: DaroWorkerInput,
  getMove: (request: WorkerMoveRequest) => DaroMoveResult
): DaroWorkerOutput => {
  if (data.type === "ping") return { type: "pong", id: data.id };
  try {
    return { type: "result", id: data.id, result: getMove(data.request) };
  } catch (error) {
    return { type: "error", id: data.id, message: errorMessage(error) };
  }
};

/**
 * What the worker answers: loads the binary (once; `load` caches it), then
 * runs the request. A failed load becomes an error reply, so a request is
 * never left unanswered; the next request tries the load again.
 */
export const respondWithWasm = async (
  data: DaroWorkerInput,
  load: (url: string) => Promise<void>,
  getMove: (request: WorkerMoveRequest) => DaroMoveResult
): Promise<DaroWorkerOutput> => {
  try {
    await load(data.wasm.url);
  } catch (error) {
    return {
      type: "error",
      id: data.id,
      message: `${WASM_LOAD_ERROR}: ${errorMessage(error)}`,
    };
  }
  return handleDaroMessage(data, getMove);
};
