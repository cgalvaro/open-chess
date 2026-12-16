// Game and match helpers used by the tests and the calibration script.
// Games are refereed by DaroBoard, the board of the Rust build (the same rules
// and game status as the engine), so the binary must be loaded first: in Node
// call loadDaroWasmNode() from ./wasm/node.

import type { DaroMoveRequest, DaroMoveResult } from "./protocol";
import { DaroBoard } from "./wasm/daro_wasm";
import { getDaroMoveWasm } from "./wasm/loader";

export const START_FEN =
  "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";

// Returns a UCI move for the position reached by `moves` from START_FEN.
export type Player = (moves: string[]) => string | Promise<string>;

export type GameResult = "1-0" | "0-1" | "1/2-1/2";

export interface PlayedGame {
  result: GameResult;
  reason: string;
  moves: string[];
}

// A few short, common, roughly balanced openings. Each one is played twice
// in a match, once with each colour, so the colours and openings cancel out.
export const OPENINGS: string[][] = [
  ["e2e4", "e7e5", "g1f3", "b8c6"],
  ["e2e4", "c7c5", "g1f3", "d7d6"],
  ["e2e4", "e7e6", "d2d4", "d7d5"],
  ["e2e4", "c7c6", "d2d4", "d7d5"],
  ["d2d4", "d7d5", "c2c4", "e7e6"],
  ["d2d4", "g8f6", "c2c4", "g7g6"],
  ["d2d4", "d7d5", "g1f3", "g8f6"],
  ["c2c4", "e7e5", "b1c3", "g8f6"],
  ["g1f3", "d7d5", "g2g3", "g8f6"],
  ["e2e4", "e7e5", "f1c4", "g8f6"],
  ["e2e4", "d7d5", "e4d5", "d8d5"],
  ["d2d4", "g8f6", "c2c4", "e7e6"],
  ["e2e4", "g7g6", "d2d4", "f8g7"],
  ["e2e4", "c7c5", "b1c3", "b8c6"],
  ["d2d4", "f7f5", "g2g3", "g8f6"],
  ["e2e4", "e7e5", "g1f3", "g8f6"],
  ["c2c4", "c7c5", "g1f3", "b8c6"],
  ["e2e4", "d7d6", "d2d4", "g8f6"],
  ["d2d4", "d7d5", "c1f4", "g8f6"],
  ["e2e4", "b8c6", "d2d4", "d7d5"],
];

export const playGame = async (
  white: Player,
  black: Player,
  opening: string[] = [],
  maxPlies = 300
): Promise<PlayedGame> => {
  const pos = new DaroBoard(START_FEN);
  try {
    const moves: string[] = [];
    for (const uci of opening) {
      pos.playUci(uci);
      moves.push(uci);
    }
    while (moves.length < maxPlies) {
      const whiteToMove = pos.fen().split(" ")[1] === "w";
      const status = pos.gameStatus();
      if (status === "checkmate") {
        return { result: whiteToMove ? "0-1" : "1-0", reason: status, moves };
      }
      if (status !== "ongoing")
        return { result: "1/2-1/2", reason: status, moves };
      const player = whiteToMove ? white : black;
      const uci = await player(moves.slice());
      if (pos.parseUci(uci) === undefined) {
        // An illegal move loses on the spot; the tests assert this never happens.
        return {
          result: whiteToMove ? "0-1" : "1-0",
          reason: `illegal move ${uci}`,
          moves,
        };
      }
      pos.playUci(uci);
      moves.push(uci);
    }
    return { result: "1/2-1/2", reason: "move limit", moves };
  } finally {
    pos.free();
  }
};

// `getMove` defaults to the engine (the Rust build, loaded); tests can pass
// a stub.
export const daroPlayer =
  (
    elo: number,
    seed: number,
    moveTimeMs?: number,
    getMove: (request: DaroMoveRequest) => DaroMoveResult = getDaroMoveWasm
  ): Player =>
  (moves) => {
    const result = getMove({
      moves,
      elo,
      seed: seed + moves.length,
      moveTimeMs,
    });
    if (!result.move) throw new Error("Daro returned no move");
    return result.move;
  };

export interface MatchScore {
  wins: number;
  draws: number;
  losses: number;
  games: number;
  // Points of the first player divided by games.
  score: number;
}

export const addResult = (
  acc: MatchScore,
  result: GameResult,
  firstIsWhite: boolean
): MatchScore => {
  const firstWon =
    (result === "1-0" && firstIsWhite) || (result === "0-1" && !firstIsWhite);
  const draw = result === "1/2-1/2";
  const wins = acc.wins + (firstWon ? 1 : 0);
  const draws = acc.draws + (draw ? 1 : 0);
  const losses = acc.losses + (!firstWon && !draw ? 1 : 0);
  const games = acc.games + 1;
  return { wins, draws, losses, games, score: (wins + draws / 2) / games };
};

export const emptyScore = (): MatchScore => ({
  wins: 0,
  draws: 0,
  losses: 0,
  games: 0,
  score: 0,
});

// Elo difference implied by a score fraction, clamped to +-800.
export const eloFromScore = (score: number): number => {
  const s = Math.min(0.99, Math.max(0.01, score));
  return Math.max(-800, Math.min(800, -400 * Math.log10(1 / s - 1)));
};

// Rough 95% error margin in Elo for a match, from the trinomial variance.
export const eloMargin = (m: MatchScore): number => {
  if (m.games === 0) return Infinity;
  const s = m.score;
  const w = m.wins / m.games;
  const d = m.draws / m.games;
  const l = m.losses / m.games;
  const variance =
    (w * (1 - s) ** 2 + d * (0.5 - s) ** 2 + l * (0 - s) ** 2) / m.games;
  const sd = Math.sqrt(variance);
  const hi = eloFromScore(Math.min(0.99, s + 1.96 * sd));
  const lo = eloFromScore(Math.max(0.01, s - 1.96 * sd));
  return (hi - lo) / 2;
};
