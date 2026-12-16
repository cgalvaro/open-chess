// The engines the app can run, one entry per EngineName (spec A06 section 5).
import { ENGINE_LABELS } from "@/constants";
import { EngineName } from "@/types/enums";
import { isWasmSupported } from "./support";

export interface EngineLabel {
  small: string;
  full: string;
  sizeMb: number;
}

export interface UciEngineEntry {
  name: EngineName;
  /** Public files of the engine; the first one is the worker script. */
  files: string[];
  /** Extra start-up commands beyond MultiPV (sent before `isready`). */
  options: string[];
  label: EngineLabel;
  isSupported: () => boolean;
  /** Factor applied to returned centipawns; 1 keeps them untouched. */
  cpScale: number;
}

export const ENGINE_REGISTRY: Record<EngineName, UciEngineEntry> = {
  [EngineName.Stockfish18Lite]: {
    name: EngineName.Stockfish18Lite,
    files: [
      "engines/stockfish-18/stockfish-18-lite-single.js",
      "engines/stockfish-18/stockfish-18-lite-single.wasm",
    ],
    options: [],
    label: ENGINE_LABELS[EngineName.Stockfish18Lite],
    isSupported: () => isWasmSupported(),
    cpScale: 1,
  },
};

const ENGINE_NAMES: readonly string[] = Object.values(EngineName);

const isKnownEngine = (name: unknown): name is EngineName =>
  typeof name === "string" &&
  ENGINE_NAMES.includes(name) &&
  Object.prototype.hasOwnProperty.call(ENGINE_REGISTRY, name);

export const getEngineEntry = (name: EngineName): UciEngineEntry => {
  if (!isKnownEngine(name)) throw new Error(`Unknown engine: ${String(name)}`);
  return ENGINE_REGISTRY[name];
};

/** True when the name is a known engine and this browser can run it. */
export const isEngineSupported = (name: EngineName): boolean =>
  isKnownEngine(name) && ENGINE_REGISTRY[name].isSupported();
