import { Chess } from "chess.js";
import { getLineWinPercentage } from "@/lib/review";
import { MoveClassification } from "@/types/enums";
import type { GameEval, LineEval } from "@/types/eval";
import type { Player } from "@/types/game";
import { shortenFen } from "./format";
import { parseUci, toUci } from "./san";
import type { Puzzle } from "./types";

/**
 * "My mistakes": puzzles made from the owner's reviewed games. Every position
 * where the owner's move was classified as a mistake or a blunder and the
 * engine's best move keeps clearly more winning chances becomes a puzzle. The
 * puzzle starts one move earlier, so the opponent's move that led to the
 * position is animated like in a Lichess puzzle.
 */

export interface MistakeSourceGame {
  /** Local id, for /analysis?gameId=. */
  id: number;
  uid?: string;
  pgn: string;
  white: Player;
  black: Player;
  date?: string;
  eval?: GameEval;
}

export interface MistakePuzzle extends Puzzle {
  source: "mine";
  gameId: number;
  gameUid?: string;
  /** The opponent's name, for "From your game against Mila". */
  opponent: string;
  date?: string;
  ownerSide: "w" | "b";
  /** Ply index (0 = White's first move) of the owner's mistake. */
  ply: number;
  classification: "mistake" | "blunder";
  playedSan: string;
  bestSan: string;
  /** Engine continuation after the best move, in UCI, for the solution line. */
  continuation: string[];
  /** Winning chances for the owner, 0..100, with the best move and after the move played. */
  winBest: number;
  winPlayed: number;
}

export interface ExtractOptions {
  /** The owner's side in a game, or undefined when it cannot be told. */
  sideOf: (game: MistakeSourceGame) => "w" | "b" | undefined;
  /** Smallest drop in winning chances (points of 100) that counts. Default 10. */
  minSwing?: number;
  /** Most continuation plies kept after the best move. Default 6. */
  maxContinuation?: number;
}

const MISTAKES: (MoveClassification | undefined)[] = [
  MoveClassification.Mistake,
  MoveClassification.Blunder,
];

/** FNV-1a, base 36: a short stable id from a position key. */
export const hashKey = (text: string): string => {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(36);
};

/** Puzzle id for a position and best move, the same whichever game it came from. */
export const mistakePuzzleId = (fen: string, best: string): string =>
  `mine-${hashKey(`${shortenFen(fen)} ${best}`)}`;

export const isMistakePuzzleId = (id: string): boolean =>
  id.startsWith("mine-");

const winFor = (line: LineEval | undefined, side: "w" | "b") => {
  if (!line || (line.cp === undefined && line.mate === undefined))
    return undefined;
  const white = getLineWinPercentage(line);
  return side === "w" ? white : 100 - white;
};

/** Legal prefix of a UCI line from a position. */
const legalLine = (fen: string, uci: readonly string[]): string[] => {
  const chess = new Chess(fen);
  const out: string[] = [];
  for (const m of uci) {
    try {
      chess.move(parseUci(m));
      out.push(m);
    } catch {
      break;
    }
  }
  return out;
};

interface Replay {
  fens: string[];
  uci: string[];
  san: string[];
}

const replay = (pgn: string): Replay | undefined => {
  const chess = new Chess();
  try {
    chess.loadPgn(pgn);
  } catch {
    return undefined;
  }
  const history = chess.history({ verbose: true });
  if (history.length === 0) return undefined;
  return {
    fens: [history[0].before, ...history.map((m) => m.after)],
    uci: history.map((m) =>
      toUci({ from: m.from, to: m.to, promotion: m.promotion })
    ),
    san: history.map((m) => m.san),
  };
};

const mateTheme = (line: LineEval | undefined, side: "w" | "b") => {
  if (line?.mate === undefined || line.mate === 0) return undefined;
  const forOwner = side === "w" ? line.mate > 0 : line.mate < 0;
  if (!forOwner) return undefined;
  const n = Math.abs(line.mate);
  return n <= 4 ? `mateIn${n}` : "mateIn5";
};

/** Puzzles from one game, in move order. */
export const extractGameMistakes = (
  game: MistakeSourceGame,
  options: ExtractOptions
): MistakePuzzle[] => {
  const side = options.sideOf(game);
  const positions = game.eval?.positions;
  if (!side || !positions?.length) return [];
  const played = replay(game.pgn);
  if (!played) return [];
  const minSwing = options.minSwing ?? 10;
  const maxContinuation = options.maxContinuation ?? 6;
  const opponent = side === "w" ? game.black.name : game.white.name;
  const out: MistakePuzzle[] = [];
  const count = Math.min(positions.length, played.fens.length);

  // positions[i] is the position after ply i - 1; its classification is the
  // classification of that move. The move was played from fens[i - 1].
  for (let i = 2; i < count; i++) {
    const before = played.fens[i - 1];
    if (before.split(" ")[1] !== side) continue;
    const classification = positions[i]?.moveClassification;
    if (!MISTAKES.includes(classification)) continue;
    const prev = positions[i - 1];
    const best = prev?.bestMove ?? prev?.lines?.[0]?.pv?.[0];
    const playedUci = played.uci[i - 1];
    if (!best || best === playedUci) continue;
    const bestLine = prev.lines.find((l) => l.pv[0] === best) ?? prev.lines[0];
    const winBest = winFor(bestLine, side);
    const winPlayed = winFor(positions[i]?.lines?.[0], side);
    if (winBest === undefined || winPlayed === undefined) continue;
    if (winBest - winPlayed < minSwing) continue;

    let bestSan: string;
    try {
      bestSan = new Chess(before).move(parseUci(best)).san;
    } catch {
      continue;
    }
    const afterBest = new Chess(before);
    afterBest.move(parseUci(best));
    const continuation =
      bestLine.pv[0] === best
        ? legalLine(afterBest.fen(), bestLine.pv.slice(1, 1 + maxContinuation))
        : [];

    // Other engine lines that keep about the same chances are accepted too.
    const altMoves = prev.lines
      .filter((l) => l.pv[0] && l.pv[0] !== best && l.pv[0] !== playedUci)
      .filter((l) => {
        const w = winFor(l, side);
        return w !== undefined && winBest - w <= 2 && w - winPlayed >= minSwing;
      })
      .map((l) => l.pv[0]);

    const mate = mateTheme(bestLine, side);
    out.push({
      id: mistakePuzzleId(before, best),
      source: "mine",
      fen: played.fens[i - 2],
      moves: [played.uci[i - 2], best],
      ...(altMoves.length ? { altMoves } : {}),
      rating: 0,
      themes: mate ? [mate] : [],
      openingTags: [],
      gameId: game.id,
      ...(game.uid ? { gameUid: game.uid } : {}),
      opponent: opponent || (side === "w" ? "Black" : "White"),
      ...(game.date ? { date: game.date } : {}),
      ownerSide: side,
      ply: i - 1,
      classification:
        classification === MoveClassification.Blunder ? "blunder" : "mistake",
      playedSan: played.san[i - 1],
      bestSan,
      continuation,
      winBest: Math.round(winBest),
      winPlayed: Math.round(winPlayed),
    });
  }
  return out;
};

/**
 * Puzzles from every reviewed game, in the order of `games` (pass newest
 * first). The same position with the same best move appears once, from the
 * first game that has it.
 */
export const extractMistakePuzzles = (
  games: readonly MistakeSourceGame[],
  options: ExtractOptions
): MistakePuzzle[] => {
  const seen = new Set<string>();
  const out: MistakePuzzle[] = [];
  for (const game of games) {
    for (const p of extractGameMistakes(game, options)) {
      if (seen.has(p.id)) continue;
      seen.add(p.id);
      out.push(p);
    }
  }
  return out;
};

export const isMistakePuzzle = (p: Puzzle): p is MistakePuzzle =>
  (p as Partial<MistakePuzzle>).source === "mine";
