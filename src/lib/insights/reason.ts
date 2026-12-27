// Why a move was a mistake, in words. Every claim is read off the engine's own
// line: material counts only when the line really wins it and the position is
// quiet afterwards, and a fork or a pin is named only when the line then takes
// the piece. When nothing concrete is found, the reason says so.
import { Chess, type Move } from "chess.js";
import type { LineEval } from "@/types/eval";
import {
  attackersOf,
  attacksFrom,
  exchangeGain,
  gridFromFen,
  materialOf,
  otherSide,
  PIECE_VALUE,
  piecesAlong,
  slidingWays,
  squareIndex,
  type Grid,
  type PieceType,
  type Side,
} from "./grid";

export type ReasonKind =
  | "allowedMate"
  | "missedMate"
  | "stalemate"
  | "movedIntoDanger"
  | "leftHanging"
  | "unprotected"
  | "missedCapture"
  | "allowedFork"
  | "allowedPin"
  | "allowedSkewer"
  | "allowedDiscovery"
  | "allowedTrap"
  | "allowedPromotion"
  | "allowedTactic"
  | "missedFork"
  | "missedPin"
  | "missedSkewer"
  | "missedDiscovery"
  | "missedTrap"
  | "missedPromotion"
  | "missedTactic"
  | "quiet";

/** Text, or a move to draw with figurines. */
export type ReasonPart = string | { san: string; side: Side };

export interface MistakeReason {
  kind: ReasonKind;
  parts: ReasonPart[];
  /** The Lichess puzzle theme that trains this, when one fits. */
  theme?: string;
  /** Squares the sentence talks about. */
  squares: string[];
  /** The move that punishes the mistake, or the one that was missed. */
  arrow?: { from: string; to: string };
  /** Material that changed hands, in points, when it is about material. */
  points?: number;
}

export interface MistakeInput {
  fenBefore: string;
  /** The move played, in UCI. */
  played: string;
  /** The engine's line before the move: what should have been played. */
  bestLine?: LineEval;
  /** The engine's line after the move: how it gets punished. */
  replyLine?: LineEval;
}

/** How deep into a line material is followed. Deeper plies are guesswork. */
const HORIZON = 8;

const NAME: Record<PieceType, string> = {
  p: "pawn",
  n: "knight",
  b: "bishop",
  r: "rook",
  q: "queen",
  k: "king",
};

const COUNT = ["no", "one", "two", "three", "four", "five", "six"];

const moveOf = (uci: string) => ({
  from: uci.slice(0, 2),
  to: uci.slice(2, 4),
  promotion: uci[4] || undefined,
});

/** The legal moves of a line, up to a number of plies. */
export const playLine = (
  fen: string,
  line: readonly string[],
  limit: number
): Move[] => {
  const chess = new Chess(fen);
  const out: Move[] = [];
  for (const uci of line.slice(0, limit)) {
    try {
      out.push(chess.move(moveOf(uci)));
    } catch {
      break;
    }
  }
  return out;
};

const balance = (fen: string, side: Side): number => {
  const grid = gridFromFen(fen);
  return materialOf(grid, side) - materialOf(grid, otherSide(side));
};

/**
 * The last ply of a line where no capture is under way, or -1. A line that
 * stops in the middle of an exchange proves nothing about material.
 */
const lastQuietPly = (moves: readonly Move[]): number => {
  for (let i = moves.length - 1; i >= 0; i--) {
    const next = moves[i + 1];
    if (next) {
      if (!next.captured && !next.promotion) return i;
      continue;
    }
    if (!moves[i].captured && !moves[i].promotion) return i;
    const grid = gridFromFen(moves[i].after);
    if (
      exchangeGain(
        grid,
        squareIndex(moves[i].to),
        otherSide(moves[i].color)
      ) === 0
    )
      return i;
  }
  return -1;
};

interface Outcome {
  /** Points the side gains (negative: loses) against the start position. */
  net: number;
  /** Pieces lost by each side between the two positions. */
  lost: Record<Side, PieceType[]>;
  ply: number;
}

const outcomeOf = (
  fen: string,
  moves: readonly Move[],
  side: Side
): Outcome | undefined => {
  const ply = lastQuietPly(moves);
  if (ply < 0) return undefined;
  const end = moves[ply].after;
  const lost: Record<Side, PieceType[]> = { w: [], b: [] };
  for (const m of moves.slice(0, ply + 1)) {
    if (m.captured) lost[otherSide(m.color)].push(m.captured);
  }
  return { net: balance(end, side) - balance(fen, side), lost, ply };
};

/** "a knight for a pawn", equal trades left out. */
const tradeWords = (
  won: PieceType[],
  paid: PieceType[]
): string | undefined => {
  const left = won.slice();
  const rest: PieceType[] = [];
  for (const p of paid) {
    const same = left.findIndex((w) => PIECE_VALUE[w] === PIECE_VALUE[p]);
    if (same >= 0) left.splice(same, 1);
    else rest.push(p);
  }
  const words = (pieces: PieceType[]) =>
    (["q", "r", "b", "n", "p"] as const)
      .map((t) => [t, pieces.filter((p) => p === t).length] as const)
      .filter(([, n]) => n > 0)
      .map(([t, n]) =>
        n === 1 ? `a ${NAME[t]}` : `${COUNT[n] ?? n} ${NAME[t]}s`
      )
      .join(" and ");
  if (!left.length) return undefined;
  return rest.length ? `${words(left)} for ${words(rest)}` : words(left);
};

type TacticName = "Fork" | "Pin" | "Skewer" | "Discovery" | "Trap";

interface Tactic {
  name: TacticName;
  /** Follows the move: "{Nc7+}, a fork of the king and the rook". */
  words: string;
  squares: string[];
  theme: string;
}

const at = (grid: Grid, i: number) => `the ${NAME[grid[i]!.type]} on ${sq(i)}`;
const sq = (i: number) => `${"abcdefgh"[i % 8]}${Math.floor(i / 8) + 1}`;
const the = (grid: Grid, i: number) =>
  grid[i]!.type === "k" ? "the king" : at(grid, i);

/**
 * The tactic the first move of a line sets up, named only when the same side
 * collects on it within its next two moves.
 */
const nameTactic = (moves: readonly Move[]): Tactic | undefined => {
  const first = moves[0];
  if (!first) return undefined;
  const side = first.color;
  const grid = gridFromFen(first.after);
  const before = gridFromFen(first.before);
  const origin = squareIndex(first.from);
  const home = squareIndex(first.to);
  const piece = grid[home];
  if (!piece) return undefined;
  const taking = [moves[2], moves[4]].filter((m): m is Move => !!m?.captured);
  const takes = (target: number, from?: number) =>
    taking.some(
      (m) =>
        squareIndex(m.to) === target &&
        (from === undefined || squareIndex(m.from) === from)
    );
  const isEnemy = (i: number) => !!grid[i] && grid[i]!.color !== side;
  const worth = (i: number) => PIECE_VALUE[grid[i]!.type];

  const targets = attacksFrom(grid, home).filter(
    (i) =>
      isEnemy(i) &&
      grid[i]!.type !== "p" &&
      (worth(i) > PIECE_VALUE[piece.type] || exchangeGain(grid, i, side) > 0)
  );
  if (targets.length >= 2 && targets.some((t) => takes(t, home))) {
    const shown = targets.sort((a, b) => worth(b) - worth(a)).slice(0, 2);
    return {
      name: "Fork",
      words: `, a fork of ${the(grid, shown[0])} and ${the(grid, shown[1])}`,
      squares: [first.to, ...shown.map(sq)],
      theme: "fork",
    };
  }

  for (const way of slidingWays(piece.type)) {
    const [front, back] = piecesAlong(grid, home, way);
    if (front === undefined || back === undefined) continue;
    if (!isEnemy(front) || !isEnemy(back) || grid[back]!.type === "p") continue;
    if (worth(front) > worth(back) && takes(back, home)) {
      return {
        name: "Skewer",
        words: `, a skewer: once ${the(grid, front)} moves, ${at(grid, back)} falls`,
        squares: [first.to, sq(front), sq(back)],
        theme: "skewer",
      };
    }
    if (
      worth(back) > worth(front) &&
      grid[front]!.type !== "p" &&
      takes(front)
    ) {
      return {
        name: "Pin",
        words: `, pinning ${at(grid, front)} to ${the(grid, back)}`,
        squares: [first.to, sq(front), sq(back)],
        theme: "pin",
      };
    }
  }

  for (let from = 0; from < 64; from++) {
    const slider = grid[from];
    if (from === home || slider?.color !== side) continue;
    if (!slidingWays(slider.type).length) continue;
    const already = attacksFrom(before, from);
    // Only a line that ran through the square just left was uncovered.
    if (!already.includes(origin)) continue;
    const opened = attacksFrom(grid, from).filter(
      (i) => isEnemy(i) && grid[i]!.type !== "p" && !already.includes(i)
    );
    for (const target of opened) {
      const check = grid[target]!.type === "k";
      if (
        check ? taking.some((m) => m.from === first.to) : takes(target, from)
      ) {
        return {
          name: "Discovery",
          words: `, uncovering ${at(grid, from)} against ${the(grid, target)}`,
          squares: [first.to, sq(from), sq(target)],
          theme: check ? "discoveredCheck" : "discoveredAttack",
        };
      }
    }
  }

  for (const target of attacksFrom(grid, home)) {
    if (!isEnemy(target) || worth(target) < 3 || grid[target]!.type === "k")
      continue;
    if (exchangeGain(grid, target, side) <= 0 || !takes(target)) continue;
    const escapes = attacksFrom(grid, target).some((to) => {
      if (grid[to]?.color === grid[target]!.color) return false;
      const next = grid.slice();
      next[to] = next[target];
      next[target] = null;
      const paid = grid[to] ? worth(to) : 0;
      return exchangeGain(next, to, side) <= paid;
    });
    if (!escapes) {
      return {
        name: "Trap",
        words: `, and ${at(grid, target)} has no safe square`,
        squares: [first.to, sq(target)],
        theme: "trappedPiece",
      };
    }
  }
  return undefined;
};

/** Mate given by a rook or queen along the king's own first rank. */
const isBackRank = (moves: readonly Move[]): boolean => {
  const last = moves[moves.length - 1];
  if (!last?.san.endsWith("#")) return false;
  const home = last.color === "w" ? "8" : "1";
  const grid = gridFromFen(last.after);
  const king = grid.findIndex(
    (p) => p?.type === "k" && p.color === otherSide(last.color)
  );
  return (
    sq(king)[1] === home &&
    last.to[1] === home &&
    /[rq]/.test(last.promotion ?? last.piece)
  );
};

const mateFor = (
  line: LineEval | undefined,
  side: Side
): number | undefined => {
  if (line?.mate === undefined || line.mate === 0) return undefined;
  const n = side === "w" ? line.mate : -line.mate;
  return n > 0 ? n : undefined;
};

const mateReason = (
  kind: "allowedMate" | "missedMate",
  n: number,
  fen: string,
  pv: readonly string[]
): MistakeReason => {
  const moves = playLine(fen, pv, 2 * n - 1);
  const first = moves[0];
  const back = isBackRank(moves);
  const mate = back ? "back rank mate" : "mate";
  const how = n === 1 ? mate : `${mate} in ${n}`;
  const lead = kind === "allowedMate" ? "Allows" : "Misses";
  return {
    kind,
    parts: first
      ? [
          `${lead} ${how}${n === 1 ? ": " : ", starting with "}`,
          { san: first.san, side: first.color },
          ".",
        ]
      : [`${lead} ${how}.`],
    theme: back ? "backRankMate" : n <= 4 ? `mateIn${n}` : "mateIn5",
    squares: first ? [first.to] : [],
    ...(first ? { arrow: { from: first.from, to: first.to } } : {}),
  };
};

const san = (m: Move): ReasonPart => ({ san: m.san, side: m.color });
const arrowOf = (m: Move) => ({ from: m.from, to: m.to });

/** What the opponent's line wins after the move played. */
const lossReason = (
  fenBefore: string,
  played: Move,
  line: readonly Move[],
  outcome: Outcome
): MistakeReason | undefined => {
  const reply = line[1];
  if (!reply) return undefined;
  const side = played.color;
  const points = -outcome.net;
  const cost = tradeWords(outcome.lost[side], outcome.lost[otherSide(side)]);
  const costText = cost ? ` It costs ${cost}.` : "";
  const base = { arrow: arrowOf(reply), points };

  const tactic = nameTactic(line.slice(1));
  if (tactic) {
    return {
      ...base,
      kind: `allowed${tactic.name}`,
      parts: ["Allows ", san(reply), `${tactic.words}.${costText}`],
      theme: tactic.theme,
      squares: tactic.squares,
    };
  }

  const target = squareIndex(reply.to);
  const after = gridFromFen(played.after);
  const worthTaking =
    !!reply.captured && exchangeGain(after, target, reply.color) > 0;
  if (worthTaking) {
    const victim = `the ${NAME[reply.captured!]} on ${reply.to}`;
    if (reply.to === played.to) {
      const free = attackersOf(after, target, side).length === 0;
      return {
        ...base,
        kind: "movedIntoDanger",
        parts: [
          `Puts the ${NAME[after[target]!.type]} on ${played.to}, where `,
          san(reply),
          free ? " takes it for free." : ` wins material.${costText}`,
        ],
        theme: "hangingPiece",
        squares: [played.to],
      };
    }
    const before = gridFromFen(fenBefore);
    if (exchangeGain(before, target, reply.color) > 0) {
      return {
        ...base,
        kind: "leftHanging",
        parts: [
          `${cap(victim)} was already in danger, and this leaves it to `,
          san(reply),
          ".",
        ],
        theme: "hangingPiece",
        squares: [reply.to],
      };
    }
    if (attackersOf(before, target, side).includes(squareIndex(played.from))) {
      return {
        ...base,
        kind: "unprotected",
        parts: [
          `The ${NAME[played.piece]} was guarding ${victim}. Once it moves, `,
          san(reply),
          " wins it.",
        ],
        theme: "hangingPiece",
        squares: [reply.to, played.from],
      };
    }
  }

  const promoted = line
    .slice(1, outcome.ply + 1)
    .find((m) => m.color === reply.color && m.promotion);
  if (promoted) {
    return {
      ...base,
      kind: "allowedPromotion",
      parts: ["Lets the pawn through: ", san(promoted), " cannot be stopped."],
      theme: "promotion",
      squares: [promoted.to],
    };
  }
  if (!cost) return undefined;
  return {
    ...base,
    kind: "allowedTactic",
    parts: ["Allows ", san(reply), `, which wins ${cost}.`],
    theme: "short",
    squares: [reply.to],
  };
};

const cap = (text: string) => text[0].toUpperCase() + text.slice(1);

/** What the best line would have won. */
const missReason = (
  line: readonly Move[],
  outcome: Outcome
): MistakeReason | undefined => {
  const best = line[0];
  if (!best) return undefined;
  const side = best.color;
  const gain = tradeWords(outcome.lost[otherSide(side)], outcome.lost[side]);
  const base = { arrow: arrowOf(best), points: outcome.net };

  const tactic = nameTactic(line);
  if (tactic) {
    return {
      ...base,
      kind: `missed${tactic.name}`,
      parts: [
        "Misses ",
        san(best),
        `${tactic.words}.${gain ? ` It wins ${gain}.` : ""}`,
      ],
      theme: tactic.theme,
      squares: tactic.squares,
    };
  }
  const grid = gridFromFen(best.before);
  const target = squareIndex(best.to);
  if (best.captured && exchangeGain(grid, target, side) > 0) {
    const free = attackersOf(grid, target, otherSide(side)).length === 0;
    return {
      ...base,
      kind: "missedCapture",
      parts: [
        `The ${NAME[best.captured]} on ${best.to} was ${free ? "free" : "there to win"}: `,
        san(best),
        ".",
      ],
      theme: "hangingPiece",
      squares: [best.to],
    };
  }
  const promoted = line
    .slice(0, outcome.ply + 1)
    .find((m) => m.color === side && m.promotion);
  if (promoted) {
    return {
      ...base,
      kind: "missedPromotion",
      parts: [
        "Misses ",
        san(best),
        promoted === best
          ? ", a new queen."
          : ", and the pawn gets through to promote.",
      ],
      theme: "promotion",
      squares: [promoted.to],
    };
  }
  if (!gain) return undefined;
  return {
    ...base,
    kind: "missedTactic",
    parts: ["Misses ", san(best), `, which wins ${gain}.`],
    theme: "short",
    squares: [best.to],
  };
};

/**
 * The reason a move was a mistake. Undefined only when the move cannot be
 * played from the position. Call it for moves the review marked as errors.
 */
export const explainMistake = ({
  fenBefore,
  played: playedUci,
  bestLine,
  replyLine,
}: MistakeInput): MistakeReason | undefined => {
  const [played] = playLine(fenBefore, [playedUci], 1);
  if (!played) return undefined;
  const side = played.color;
  const enemy = otherSide(side);

  const allowed = mateFor(replyLine, enemy);
  if (allowed && !mateFor(bestLine, enemy))
    return mateReason("allowedMate", allowed, played.after, replyLine!.pv);
  const missed = mateFor(bestLine, side);
  if (missed && !mateFor(replyLine, side) && !played.san.endsWith("#"))
    return mateReason("missedMate", missed, fenBefore, bestLine!.pv);

  const after = new Chess(played.after);
  if (after.isStalemate()) {
    return {
      kind: "stalemate",
      parts: ["Stalemate: the other side has no legal move, so it is a draw."],
      squares: [played.to],
    };
  }

  const line = playLine(
    fenBefore,
    [playedUci, ...(replyLine?.pv ?? [])],
    HORIZON + 1
  );
  const best = playLine(fenBefore, bestLine?.pv ?? [], HORIZON);
  const lossOutcome =
    line.length > 1 ? outcomeOf(fenBefore, line, side) : undefined;
  const bestOutcome = best.length
    ? outcomeOf(fenBefore, best, side)
    : undefined;
  const lost = lossOutcome ? -lossOutcome.net : 0;
  const won = bestOutcome ? bestOutcome.net : 0;
  // Material that goes in both lines was not lost by this move.
  const realLoss = lost >= 1 && -won < lost;
  const realMiss = won >= 1 && -lost < won;

  const loss = () =>
    realLoss ? lossReason(fenBefore, played, line, lossOutcome!) : undefined;
  const miss = () => (realMiss ? missReason(best, bestOutcome!) : undefined);
  const reason = lost >= won ? (loss() ?? miss()) : (miss() ?? loss());
  if (reason) return reason;

  const better = best[0];
  return {
    kind: "quiet",
    parts:
      better && better.san !== played.san
        ? [
            "No piece is lost by force. ",
            san(better),
            " keeps more of the position.",
          ]
        : ["No piece is lost by force, but the position gets worse."],
    squares: better ? [better.to] : [],
    ...(better ? { arrow: arrowOf(better) } : {}),
  };
};
