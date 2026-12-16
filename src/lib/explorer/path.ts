import { Chess, DEFAULT_POSITION } from "chess.js";

/**
 * The explorer's path: the moves from the starting position, kept in SAN.
 * The path lives in the URL as `?moves=e4,e5,Nf3`, so a line can be
 * bookmarked and linked from lessons.
 */

/** Strips check, mate and annotation marks, which add nothing to a path. */
const bare = (san: string) => san.replace(/[+#!?]+$/g, "");

/**
 * Reads the moves parameter. Accepts commas, spaces and plus signs as
 * separators, drops move numbers ("1.e4", "2...Nc6") and result tokens.
 */
export const parseMovesParam = (
  value: string | string[] | undefined
): string[] => {
  const text = Array.isArray(value) ? value.join(",") : (value ?? "");
  return text
    .split(/[\s,]+/)
    .map((token) => token.replace(/^\d+\.+/, ""))
    .map(bare)
    .filter((token) => token && !/^(1-0|0-1|1\/2-1\/2|\*)$/.test(token));
};

/** The moves parameter for a path: bare SAN joined by commas. */
export const formatMovesParam = (sans: readonly string[]): string =>
  sans.map(bare).join(",");

/** The explorer address of a path (relative, works under a sub-path). */
export const explorerHref = (sans: readonly string[]): string =>
  sans.length ? `/explorer?moves=${formatMovesParam(sans)}` : "/explorer";

export interface ReplayedPath {
  /** The legal moves, in SAN with check marks as chess.js writes them. */
  sans: string[];
  /** The FEN before the first move and after every move: sans.length + 1 entries. */
  fens: string[];
  /** Index of the first move that was not legal, when the path was cut there. */
  rejectedAt?: number;
}

/** Plays a path from the starting position and stops at the first illegal move. */
export const replayPath = (moves: readonly string[]): ReplayedPath => {
  const chess = new Chess();
  const sans: string[] = [];
  const fens: string[] = [DEFAULT_POSITION];
  for (let i = 0; i < moves.length; i++) {
    try {
      const move = chess.move(moves[i]);
      sans.push(move.san);
      fens.push(chess.fen());
    } catch {
      return { sans, fens, rejectedAt: i };
    }
  }
  return { sans, fens };
};

/** A chess.js game standing on the path. */
export const gameFromPath = (sans: readonly string[]): Chess => {
  const chess = new Chess();
  for (const san of sans) chess.move(san);
  return chess;
};

/** PGN of a path, for handing a line to the analysis board. */
export const pgnFromPath = (sans: readonly string[]): string =>
  gameFromPath(sans).pgn();

/**
 * How many moves back the last known position is. `known(i)` says whether the
 * position after `i` moves is in the data. Returns undefined when even the
 * starting position is unknown.
 */
export const movesBackToKnown = async (
  length: number,
  known: (index: number) => Promise<boolean>
): Promise<number | undefined> => {
  for (let back = 0; back <= length; back++) {
    if (await known(length - back)) return back;
  }
  return undefined;
};

/** Applies a SAN move to the end of a path, returning the new path or undefined when illegal. */
export const extendPath = (
  sans: readonly string[],
  move: string
): string[] | undefined => {
  try {
    const chess = gameFromPath(sans);
    return [...sans, chess.move(move).san];
  } catch {
    return undefined;
  }
};

/** Plies played before a FEN, from its move counters (0 for the starting position). */
export const plyOfFen = (fen: string): number => {
  const parts = fen.trim().split(/\s+/);
  const full = Number(parts[5]);
  const turn = parts[1] === "b" ? 1 : 0;
  return Number.isFinite(full) && full >= 1 ? (full - 1) * 2 + turn : turn;
};
