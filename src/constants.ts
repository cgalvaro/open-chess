import { board, moveQuality } from "./theme/tokens";
import { EngineName, MoveClassification } from "./types/enums";

const fills = moveQuality.fills;

export const CLASSIFICATION_COLORS: Record<MoveClassification, string> = {
  [MoveClassification.Opening]: fills.book,
  [MoveClassification.Forced]: fills.good,
  [MoveClassification.Splendid]: fills.brilliant,
  [MoveClassification.Perfect]: fills.excellent,
  [MoveClassification.Best]: fills.best,
  [MoveClassification.Excellent]: fills.excellent,
  [MoveClassification.Okay]: fills.good,
  [MoveClassification.Inaccuracy]: fills.inaccuracy,
  [MoveClassification.Mistake]: fills.mistake,
  [MoveClassification.Blunder]: fills.blunder,
};

export const DEFAULT_ENGINE: EngineName = EngineName.Stockfish18Lite;

export const ENGINE_LABELS: Record<
  EngineName,
  { small: string; full: string; sizeMb: number }
> = {
  [EngineName.Stockfish18Lite]: {
    small: "Stockfish 18 Lite",
    full: "Stockfish 18 Lite (7MB)",
    sizeMb: 7,
  },
};

const ENGINE_NAMES: readonly unknown[] = Object.values(EngineName);

/** A stored engine name that no longer exists falls back to the default. */
export const normalizeEngineName = (value: unknown): EngineName =>
  ENGINE_NAMES.includes(value) ? (value as EngineName) : DEFAULT_ENGINE;

const names = <const T extends string[]>(...list: T): T => list;

/** Literal tuple: `(typeof PIECE_SETS)[number]` is the union of the names. */
export const PIECE_SETS = names(
  "celtic",
  "chessnut",
  "fantasy",
  "firi",
  "kiwen-suwi",
  "rhosgfx",
  "spatial"
);

export type PieceSet = (typeof PIECE_SETS)[number];

/** A stored piece set that no longer exists falls back to the house set. */
export const normalizePieceSet = (value: unknown): PieceSet =>
  (PIECE_SETS as readonly unknown[]).includes(value)
    ? (value as PieceSet)
    : board.pieceSet;
