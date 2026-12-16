// Glue shared by the adapters, written only on chess.js and the fixtures so it
// is the same for old and new adapters: rebuilds the position evaluations of
// a game the way the engine wrapper does, from FX-EVALS.
import { Chess } from "chess.js";
import { FxEvalPosition, FxGame, loadEvals, rawLines } from "./common";

export interface PositionLike {
  bestMove?: string;
  lines: { pv: string[]; cp?: number; mate?: number; depth: number; multiPv: number }[];
  [k: string]: unknown;
}

/** The two position shapes the wrapper builds without searching. */
export const terminalPosition = (fen: string): PositionLike | null => {
  const chess = new Chess(fen);
  if (chess.isCheckmate()) {
    return { lines: [{ pv: [], depth: 0, multiPv: 1, mate: chess.turn() === "w" ? -1 : 1 }] };
  }
  if (chess.isStalemate()) {
    return { lines: [{ pv: [], depth: 0, multiPv: 1, cp: 0 }] };
  }
  return null;
};

/** Raw engine lines per position of a game (mate and stalemate: none). */
export const gameRawLines = (game: FxGame): { fen: string; raw: string[]; terminal: PositionLike | null }[] => {
  const evals: FxEvalPosition[] = loadEvals(game.id);
  return game.fens.map((fen, i) => ({
    fen,
    raw: rawLines(evals[i]),
    terminal: evals[i].bestmove === null ? terminalPosition(fen) : null,
  }));
};

export const SELECTED_REVIEW_GAMES = [
  "tree-opera-annotated",
  "tree-lichess-export",
  "tree-black-to-move",
  "chesscom-style-01",
  "daro-600-s1",
  "daro-2000-s1",
];
