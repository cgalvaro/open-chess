// Shared position handling for the bots: the game as start FEN plus UCI
// history, checked against the current FEN.

import { Chess } from "chess.js";

export const START_FEN =
  "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";

/** Board, side, castling and en passant: equal for the same position. */
export const positionKey = (fen: string): string =>
  fen.trim().split(/\s+/).slice(0, 4).join(" ");

export const parseUci = (uci: string) => ({
  from: uci.slice(0, 2),
  to: uci.slice(2, 4),
  promotion: uci.length > 4 ? uci[4] : undefined,
});

export const toUci = (m: { from: string; to: string; promotion?: string }) =>
  m.from + m.to + (m.promotion ?? "");

/** Legal moves of a position in UCI. */
export const legalUciMoves = (fen: string): string[] =>
  new Chess(fen).moves({ verbose: true }).map(toUci);

/** True when uci is a legal move in fen. */
export const isLegalUci = (fen: string, uci: string): boolean =>
  legalUciMoves(fen).includes(uci);

export interface ResolvedGame {
  /** Current position. */
  fen: string;
  /** Position the history starts from. */
  startFen: string;
  /** UCI moves from startFen to fen; empty when they did not match fen. */
  history: string[];
  /** True when history replayed from startFen reaches fen. */
  historyMatches: boolean;
  /** Half moves played: history length, or estimated from the FEN. */
  ply: number;
}

/**
 * Replays history from startFen (default the standard start) and checks it
 * reaches fen. A history that does not match is dropped, so the bots still
 * answer the position they were given.
 */
export const resolveGame = (
  fen: string,
  history: readonly string[] = [],
  startFen: string = START_FEN
): ResolvedGame => {
  const current = new Chess(fen).fen();
  try {
    const chess = new Chess(startFen);
    for (const uci of history) chess.move(parseUci(uci));
    if (positionKey(chess.fen()) === positionKey(current)) {
      return {
        fen: current,
        startFen,
        history: [...history],
        historyMatches: true,
        ply: history.length,
      };
    }
  } catch {
    // Illegal history: fall through.
  }
  const [, turn, , , , full = "1"] = current.split(" ");
  return {
    fen: current,
    startFen: current,
    history: [],
    historyMatches: false,
    ply: Math.max(0, (Number(full) - 1) * 2 + (turn === "b" ? 1 : 0)),
  };
};
