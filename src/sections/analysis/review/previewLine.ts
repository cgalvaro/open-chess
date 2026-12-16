import { Chess } from "chess.js";
import { uciMoveParams } from "@/lib/chess";

/** The longest best line a preview plays. */
export const PREVIEW_MAX_PLIES = 8;

/** A line of engine moves played out from one position. */
export interface PreviewLine {
  /** The position the line starts from (before the played move). */
  baseFen: string;
  /** Moves in UCI; ends at the first one that is not legal. */
  ucis: string[];
  /** The same moves in SAN. */
  sans: string[];
  /** Ply index of the first move (0 = White's first move). */
  startPly: number;
}

/** Index (0 = White's first move) of the next ply to be played at `fen`. */
function plyOfFen(fen: string): number {
  const parts = fen.split(" ");
  const fullMove = Number(parts[5]) || 1;
  return (fullMove - 1) * 2 + (parts[1] === "b" ? 1 : 0);
}

/**
 * Plays a PV from `fen` and keeps the legal moves up to `max`. The line
 * starts with `bestMove` when the PV is empty or does not begin with it.
 */
export function buildPreviewLine(
  fen: string,
  pv: string[],
  bestMove?: string,
  max = PREVIEW_MAX_PLIES
): PreviewLine | undefined {
  const line = bestMove && pv[0] !== bestMove ? [bestMove] : pv;
  let board: Chess;
  try {
    board = new Chess(fen);
  } catch {
    return undefined;
  }
  const ucis: string[] = [];
  const sans: string[] = [];
  for (const uci of line.slice(0, max)) {
    try {
      const move = board.move(uciMoveParams(uci));
      ucis.push(uci);
      sans.push(move.san);
    } catch {
      break;
    }
  }
  if (ucis.length === 0) return undefined;
  return { baseFen: fen, ucis, sans, startPly: plyOfFen(fen) };
}

/**
 * The "why" line: the played move, then the engine's best reply line from the
 * position after it (`replyPv`). Starts at `fen`, the position before the move.
 */
export function buildWhyLine(
  fen: string,
  playedUci: string,
  replyPv: string[],
  max = PREVIEW_MAX_PLIES
): PreviewLine | undefined {
  return buildPreviewLine(fen, [playedUci, ...replyPv], undefined, max);
}

/** The board after the first `count` moves of the line. */
export function previewBoard(line: PreviewLine, count: number): Chess {
  const board = new Chess(line.baseFen);
  for (const uci of line.ucis.slice(0, count)) board.move(uciMoveParams(uci));
  return board;
}

/** The line cut to its first move: the "Best" preview of one move. */
export function firstMoveOnly(line: PreviewLine): PreviewLine {
  return {
    ...line,
    ucis: line.ucis.slice(0, 1),
    sans: line.sans.slice(0, 1),
  };
}
