/**
 * Names a game's opening from its moves with the local openings table, for
 * games whose PGN carries no Opening header and that have no review yet (every
 * game played in the app). Loaded on demand by useGameSummaries, so the table
 * stays out of the first page load.
 */
import { Chess } from "chess.js";
import { findLastOpening } from "@/lib/openings";
import type { OpeningInfo } from "./gameSummary";

/** Plies looked at: named openings end well before this. */
const MAX_PLIES = 40;

const cache = new Map<string, OpeningInfo | undefined>();

const moveTokens = (pgn: string): string[] => {
  let text = pgn
    .replace(/\[[^\]]*\]/g, " ")
    .replace(/\{[^}]*\}/g, " ")
    .replace(/;[^\n]*/g, " ");
  let previous = "";
  while (previous !== text) {
    previous = text;
    text = text.replace(/\([^()]*\)/g, " ");
  }
  return text
    .split(/\s+/)
    .map((t) => t.replace(/^\d+\.(\.\.)?/, "").replace(/[!?]+$/, ""))
    .filter(
      (t) =>
        t && !/^\$\d+$/.test(t) && !["1-0", "0-1", "1/2-1/2", "*"].includes(t)
    );
};

const startFen = (pgn: string): string | undefined =>
  /\[FEN\s+"([^"]*)"\]/.exec(pgn)?.[1];

/** The deepest named position along the first moves, if any. */
export const openingFromMoves = (pgn: string): OpeningInfo | undefined => {
  if (cache.has(pgn)) return cache.get(pgn);
  let result: OpeningInfo | undefined;
  const fens: string[] = [];
  try {
    const fen = startFen(pgn);
    const chess = fen ? new Chess(fen) : new Chess();
    for (const san of moveTokens(pgn).slice(0, MAX_PLIES)) {
      chess.move(san);
      fens.push(chess.fen());
    }
  } catch {
    // An unreadable move ends the walk; the moves before it still count.
  }
  const found = findLastOpening(fens);
  if (found) result = { eco: found.opening.eco, name: found.opening.name };
  if (cache.size > 2000) cache.clear();
  cache.set(pgn, result);
  return result;
};
