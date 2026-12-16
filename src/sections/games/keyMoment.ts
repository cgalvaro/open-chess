import { Chess } from "chess.js";
import { getPositionWinPercentage } from "@/lib/review";
import { MoveClassification } from "@/types/enums";
import { Game } from "@/types/game";
import type { Side } from "./gameSummary";

export interface KeyMoment {
  /** Ply index of the move (0 = White's first move). */
  ply: number;
  /** "16." or "16..." */
  moveLabel: string;
  san: string;
  side: Side;
  classification?: MoveClassification;
  /** Mover's winning chances before and after, 0 to 100. */
  before: number;
  after: number;
  /** Engine's preferred move in SAN, when known and different. */
  bestSan?: string;
  /** Position before the move, for a diagram. */
  fenBefore: string;
  from: string;
  to: string;
  bestFrom?: string;
  bestTo?: string;
  /** Plain-language headline, e.g. "16.Qc2 let a winning position slip." */
  headline: string;
  /** The headline without the move, e.g. "let a winning position slip". */
  phrase: string;
  /** One supporting sentence with the numbers. */
  detail: string;
}

/** Smallest drop in winning chances worth calling out (a mistake, by the review's scale). */
export const KEY_MOMENT_MIN_DROP = 10;

const describe = (before: number, after: number): string => {
  if (before >= 70 && after <= 30)
    return "turned a winning position into a losing one";
  if (before >= 70 && after < 60) return "let a winning position slip";
  if (after >= 60) return "gave back part of the advantage";
  if (before >= 40 && after <= 30)
    return "turned a balanced game into a lost one";
  if (before < 40) return "made a difficult position worse";
  return "gave away the balance";
};

/**
 * Finds the single move that cost the most winning chances, for the owner's
 * side when known. Returns undefined without a review, or when no move lost
 * at least KEY_MOMENT_MIN_DROP points.
 */
export const findKeyMoment = (
  game: Pick<Game, "pgn" | "eval">,
  side?: Side
): KeyMoment | undefined => {
  const positions = game.eval?.positions;
  if (!positions || positions.length < 2) return undefined;

  let moves;
  try {
    const chess = new Chess();
    chess.loadPgn(game.pgn);
    moves = chess.history({ verbose: true });
  } catch {
    return undefined;
  }
  if (moves.length !== positions.length - 1) return undefined;

  let win: number[];
  try {
    win = positions.map(getPositionWinPercentage);
  } catch {
    return undefined;
  }

  let best: { ply: number; drop: number } | undefined;
  for (let ply = 0; ply < moves.length; ply++) {
    const mover: Side = moves[ply].color;
    if (side && mover !== side) continue;
    // The engine's own choice is never the key mistake, however much the
    // position had already slipped (a forced recapture, for one).
    const m = moves[ply];
    if (positions[ply].bestMove === `${m.from}${m.to}${m.promotion ?? ""}`)
      continue;
    const sign = mover === "w" ? 1 : -1;
    const drop = (win[ply] - win[ply + 1]) * sign;
    if (drop >= KEY_MOMENT_MIN_DROP && (!best || drop > best.drop)) {
      best = { ply, drop };
    }
  }
  if (!best) return undefined;

  const move = moves[best.ply];
  const mover: Side = move.color;
  const before = mover === "w" ? win[best.ply] : 100 - win[best.ply];
  const after = mover === "w" ? win[best.ply + 1] : 100 - win[best.ply + 1];
  const moveNumber = Math.floor(best.ply / 2) + 1;
  const moveLabel = `${moveNumber}${mover === "w" ? "." : "..."}`;

  let bestSan: string | undefined;
  let bestFrom: string | undefined;
  let bestTo: string | undefined;
  const bestUci = positions[best.ply].bestMove;
  if (bestUci && bestUci !== `${move.from}${move.to}${move.promotion ?? ""}`) {
    try {
      const probe = new Chess(move.before);
      const played = probe.move({
        from: bestUci.slice(0, 2),
        to: bestUci.slice(2, 4),
        promotion: bestUci[4],
      });
      bestSan = played.san;
      bestFrom = played.from;
      bestTo = played.to;
    } catch {
      bestSan = undefined;
    }
  }

  const pct = (n: number) => `${Math.round(n)}%`;
  const detail =
    `Winning chances went from ${pct(before)} to ${pct(after)}.` +
    (bestSan ? ` Better was ${moveLabel}${bestSan}.` : "");

  return {
    ply: best.ply,
    moveLabel,
    san: move.san,
    side: mover,
    classification: positions[best.ply + 1].moveClassification,
    before,
    after,
    bestSan,
    fenBefore: move.before,
    from: move.from,
    to: move.to,
    bestFrom,
    bestTo,
    headline: `${moveLabel}${move.san} ${describe(before, after)}.`,
    phrase: describe(before, after),
    detail,
  };
};
