// What one reviewed game says about its owner: the errors with their reasons,
// the chances lost in each phase, the clock and the best and worst moment.
import { Chess } from "chess.js";
import { getPositionWinPercentage } from "@/lib/review";
import { MoveClassification } from "@/types/enums";
import type { GameEval } from "@/types/eval";
import { gridFromFen, type Side } from "./grid";
import { explainMistake, type MistakeReason } from "./reason";

export type Phase = "opening" | "middlegame" | "endgame";
export const PHASES: readonly Phase[] = ["opening", "middlegame", "endgame"];

/** Share of the starting clock left: over half, a tenth to a half, less. */
export type ClockBand = "plenty" | "some" | "low";
export const CLOCK_BANDS: readonly ClockBand[] = ["plenty", "some", "low"];

export interface InsightGame {
  id: number;
  uid?: string;
  pgn: string;
  side: Side;
  opponent: string;
  outcome?: "win" | "draw" | "loss";
  opening?: string;
  /** Milliseconds, for the order of the trend. */
  playedAt?: number;
  eval: GameEval;
}

export interface ErrorFact {
  gameId: number;
  opponent: string;
  /** 0 = White's first move. */
  ply: number;
  san: string;
  side: Side;
  fenBefore: string;
  from: string;
  to: string;
  severity: "mistake" | "blunder";
  /** Winning chances lost, in points of 100. */
  lost: number;
  phase: Phase;
  band?: ClockBand;
  reason: MistakeReason;
}

export interface Tally {
  moves: number;
  errors: number;
  lost: number;
}

export interface GameFacts {
  id: number;
  opponent: string;
  side: Side;
  outcome?: InsightGame["outcome"];
  opening?: string;
  playedAt?: number;
  accuracy: number;
  errors: ErrorFact[];
  phases: Record<Phase, Tally>;
  /** Absent when the PGN has no clock times. */
  clock?: Record<ClockBand, Tally>;
  /** The owner's best and worst winning chances, and the best one's position. */
  peak: { win: number; fen: string; ply: number };
  trough: { win: number; ply: number };
}

const emptyTally = (): Tally => ({ moves: 0, errors: 0, lost: 0 });

/** Non-pawn material of both sides decides it, with the first ten moves as opening. */
export const phaseOf = (fen: string, ply: number): Phase => {
  const weight = { p: 0, k: 0, n: 3, b: 3, r: 5, q: 9 };
  const material = gridFromFen(fen).reduce(
    (sum, p) => sum + (p ? weight[p.type] : 0),
    0
  );
  if (material <= 26) return "endgame";
  return ply < 20 ? "opening" : "middlegame";
};

/** Seconds of a "[%clk 0:03:12.4]" comment. */
export const clockSeconds = (comment?: string): number | undefined => {
  const m = comment?.match(/\[%clk\s+(\d+):(\d{1,2}):(\d{1,2}(?:\.\d+)?)\]/);
  return m ? Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]) : undefined;
};

export const clockBand = (left: number, start: number): ClockBand =>
  left > start / 2 ? "plenty" : left > start / 10 ? "some" : "low";

/** Undefined when the PGN and the review do not match. */
export const buildGameFacts = (game: InsightGame): GameFacts | undefined => {
  const { side } = game;
  const positions = game.eval.positions;
  const chess = new Chess();
  let win: number[];
  try {
    chess.loadPgn(game.pgn);
    win = positions.map((p) => {
      const white = getPositionWinPercentage(p);
      return side === "w" ? white : 100 - white;
    });
  } catch {
    return undefined;
  }
  const moves = chess.history({ verbose: true });
  if (!moves.length || moves.length !== positions.length - 1) return undefined;

  const comments = new Map(
    chess.getComments().map((c) => [c.fen, c.comment ?? ""] as const)
  );
  const clocks = moves.map((m) => clockSeconds(comments.get(m.after)));
  const own = moves.map((m) => m.color === side);
  const start = clocks.find((c, i) => own[i] && c !== undefined);

  const phases: GameFacts["phases"] = {
    opening: emptyTally(),
    middlegame: emptyTally(),
    endgame: emptyTally(),
  };
  const clock: Record<ClockBand, Tally> = {
    plenty: emptyTally(),
    some: emptyTally(),
    low: emptyTally(),
  };
  const errors: ErrorFact[] = [];

  moves.forEach((move, ply) => {
    if (!own[ply]) return;
    const lost = Math.max(0, win[ply] - win[ply + 1]);
    const kind = positions[ply + 1].moveClassification;
    const isError =
      kind === MoveClassification.Mistake ||
      kind === MoveClassification.Blunder;
    const phase = phaseOf(move.before, ply);
    // The clock the move was chosen with is the one after the previous own move.
    const left = clocks[ply - 2] ?? (ply < 2 ? start : undefined);
    const band =
      left !== undefined && start ? clockBand(left, start) : undefined;
    for (const tally of [phases[phase], band && clock[band]]) {
      if (!tally) continue;
      tally.moves++;
      tally.lost += lost;
      if (isError) tally.errors++;
    }
    if (!isError) return;
    const reason = explainMistake({
      fenBefore: move.before,
      played: `${move.from}${move.to}${move.promotion ?? ""}`,
      bestLine: positions[ply].lines[0],
      replyLine: positions[ply + 1].lines[0],
    });
    if (!reason) return;
    errors.push({
      gameId: game.id,
      opponent: game.opponent,
      ply,
      san: move.san,
      side,
      fenBefore: move.before,
      from: move.from,
      to: move.to,
      severity: kind === MoveClassification.Blunder ? "blunder" : "mistake",
      lost,
      phase,
      ...(band ? { band } : {}),
      reason,
    });
  });

  const best = win.reduce((b, w, i) => (w > win[b] ? i : b), 0);
  const worst = win.reduce((b, w, i) => (w < win[b] ? i : b), 0);
  return {
    id: game.id,
    opponent: game.opponent,
    side,
    outcome: game.outcome,
    opening: game.opening,
    playedAt: game.playedAt,
    accuracy:
      side === "w" ? game.eval.accuracy.white : game.eval.accuracy.black,
    errors,
    phases,
    ...(start !== undefined ? { clock } : {}),
    peak: {
      win: win[best],
      fen: best === 0 ? moves[0].before : moves[best - 1].after,
      ply: best,
    },
    trough: { win: win[worst], ply: worst },
  };
};
