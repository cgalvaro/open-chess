// Public API of the Daro engine. See README.md in this folder.

export { createDaroEngine, DaroStoppedError } from "./client";
export type {
  DaroEngine,
  DaroEngineOptions,
  DaroGetMoveParams,
} from "./client";
export {
  DARO_MAX_ELO,
  DARO_MIN_ELO,
  MATE_GUARD_ELO,
  WASM_LOAD_ERROR,
} from "./protocol";
export type {
  DaroEvaluation,
  DaroMoveRequest,
  DaroMoveResult,
} from "./protocol";
