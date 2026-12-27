// The owner's profile, added up from the facts of every reviewed game.
import {
  CLOCK_BANDS,
  PHASES,
  type ClockBand,
  type ErrorFact,
  type GameFacts,
  type Phase,
  type Tally,
} from "./facts";
import { squareIndex } from "./grid";
import type { ReasonKind } from "./reason";

export type HabitId =
  | "hanging"
  | "allowedTactics"
  | "missedTactics"
  | "freeMaterial"
  | "allowedMate"
  | "missedMate"
  | "quiet";

export const HABIT_OF: Record<ReasonKind, HabitId> = {
  movedIntoDanger: "hanging",
  leftHanging: "hanging",
  unprotected: "hanging",
  missedCapture: "freeMaterial",
  allowedMate: "allowedMate",
  missedMate: "missedMate",
  stalemate: "missedMate",
  allowedFork: "allowedTactics",
  allowedPin: "allowedTactics",
  allowedSkewer: "allowedTactics",
  allowedDiscovery: "allowedTactics",
  allowedTrap: "allowedTactics",
  allowedPromotion: "allowedTactics",
  allowedTactic: "allowedTactics",
  missedFork: "missedTactics",
  missedPin: "missedTactics",
  missedSkewer: "missedTactics",
  missedDiscovery: "missedTactics",
  missedTrap: "missedTactics",
  missedPromotion: "missedTactics",
  missedTactic: "missedTactics",
  quiet: "quiet",
};

export interface Habit {
  id: HabitId;
  count: number;
  /** Games it happened in. */
  games: number;
  /** Winning chances lost to it, all games together. */
  lost: number;
  /** Its part of everything lost to mistakes and blunders, 0 to 1. */
  share: number;
  /** The theme most of these errors point to. */
  theme?: string;
  /** Its costliest errors, one per game. */
  examples: ErrorFact[];
}

export interface OpeningRow {
  name: string;
  side: "w" | "b";
  games: number;
  /** Points scored out of the games with a result, 0 to 1. */
  score?: number;
  accuracy: number;
}

export interface SlipGame {
  id: number;
  opponent: string;
  side: "w" | "b";
  /** The position where the owner stood best. */
  fen: string;
  ply: number;
  win: number;
}

export interface Profile {
  games: number;
  errors: number;
  /** Most costly first, quiet moves last. */
  habits: Habit[];
  /** The habits worth working on: at least MIN_ERRORS over two games. */
  focus: Habit[];
  phases: Record<Phase, Tally>;
  clock?: Record<ClockBand, Tally>;
  /** Games with a result where the owner once stood at 85 or better. */
  winning: { games: number; won: number; slipped: SlipGame[] };
  /** Games with a result where the owner once stood at 15 or worse. */
  losing: { games: number; saved: number };
  openings: OpeningRow[];
  /** Winning chances lost by destination square, a1 = 0. */
  squares: number[];
  /** Accuracy game by game, oldest first. */
  trend: { id: number; accuracy: number }[];
}

export const MIN_ERRORS = 3;
export const WINNING = 85;
const MIN_OPENING_GAMES = 2;

const addTally = (into: Tally, from: Tally) => {
  into.moves += from.moves;
  into.errors += from.errors;
  into.lost += from.lost;
};

const tallies = <K extends string>(keys: readonly K[]) =>
  Object.fromEntries(
    keys.map((k) => [k, { moves: 0, errors: 0, lost: 0 }])
  ) as Record<K, Tally>;

const mostCommon = (values: (string | undefined)[]): string | undefined => {
  const counts = new Map<string, number>();
  for (const v of values) if (v) counts.set(v, (counts.get(v) ?? 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1])[0]?.[0];
};

const onePerGame = (errors: ErrorFact[], limit: number): ErrorFact[] => {
  const seen = new Set<number>();
  return errors
    .filter((e) => !seen.has(e.gameId) && !!seen.add(e.gameId))
    .slice(0, limit);
};

const average = (values: number[]) =>
  values.reduce((a, b) => a + b, 0) / Math.max(1, values.length);

/** The opening's family: "Sicilian Defense: Najdorf" counts as "Sicilian Defense". */
const family = (name: string) => name.split(/[:,]/)[0].trim();

export const buildProfile = (facts: readonly GameFacts[]): Profile => {
  const ordered = facts
    .slice()
    .sort((a, b) => (a.playedAt ?? 0) - (b.playedAt ?? 0) || a.id - b.id);
  const errors = ordered.flatMap((g) => g.errors);
  const total = errors.reduce((sum, e) => sum + e.lost, 0);

  const byHabit = new Map<HabitId, ErrorFact[]>();
  for (const e of errors) {
    const id = HABIT_OF[e.reason.kind];
    byHabit.set(id, [...(byHabit.get(id) ?? []), e]);
  }
  const habits = [...byHabit]
    .map(([id, list]): Habit => {
      const lost = list.reduce((sum, e) => sum + e.lost, 0);
      const costly = list.slice().sort((a, b) => b.lost - a.lost);
      return {
        id,
        count: list.length,
        games: new Set(list.map((e) => e.gameId)).size,
        lost,
        share: total ? lost / total : 0,
        theme: mostCommon(
          list.map((e) =>
            e.reason.theme === "short" ? undefined : e.reason.theme
          )
        ),
        examples: onePerGame(costly, 6),
      };
    })
    .sort(
      (a, b) =>
        Number(a.id === "quiet") - Number(b.id === "quiet") || b.lost - a.lost
    );

  const phases = tallies(PHASES);
  const clock = tallies(CLOCK_BANDS);
  const squares = new Array<number>(64).fill(0);
  let hasClock = false;
  for (const g of ordered) {
    for (const p of PHASES) addTally(phases[p], g.phases[p]);
    if (g.clock) {
      hasClock = true;
      for (const b of CLOCK_BANDS) addTally(clock[b], g.clock[b]);
    }
  }
  for (const e of errors) squares[squareIndex(e.to)] += e.lost;

  const decided = ordered.filter((g) => g.outcome);
  const winning = decided.filter((g) => g.peak.win >= WINNING);
  const losing = decided.filter((g) => g.trough.win <= 100 - WINNING);

  const openings = new Map<string, GameFacts[]>();
  for (const g of ordered) {
    if (!g.opening) continue;
    const key = `${g.side}|${family(g.opening)}`;
    openings.set(key, [...(openings.get(key) ?? []), g]);
  }

  return {
    games: ordered.length,
    errors: errors.length,
    habits,
    focus: habits
      .filter((h) => h.id !== "quiet" && h.count >= MIN_ERRORS && h.games >= 2)
      .slice(0, 3),
    phases,
    ...(hasClock ? { clock } : {}),
    winning: {
      games: winning.length,
      won: winning.filter((g) => g.outcome === "win").length,
      slipped: winning
        .filter((g) => g.outcome !== "win")
        .reverse()
        .map((g) => ({
          id: g.id,
          opponent: g.opponent,
          side: g.side,
          fen: g.peak.fen,
          ply: g.peak.ply,
          win: g.peak.win,
        })),
    },
    losing: {
      games: losing.length,
      saved: losing.filter((g) => g.outcome !== "loss").length,
    },
    openings: [...openings]
      .filter(([, list]) => list.length >= MIN_OPENING_GAMES)
      .map(([key, list]): OpeningRow => {
        const scored = list.filter((g) => g.outcome);
        return {
          name: key.slice(2),
          side: key[0] as "w" | "b",
          games: list.length,
          ...(scored.length
            ? {
                score: average(
                  scored.map((g) =>
                    g.outcome === "win" ? 1 : g.outcome === "draw" ? 0.5 : 0
                  )
                ),
              }
            : {}),
          accuracy: average(list.map((g) => g.accuracy)),
        };
      })
      .sort((a, b) => b.games - a.games || a.name.localeCompare(b.name)),
    squares,
    trend: ordered.map((g) => ({ id: g.id, accuracy: g.accuracy })),
  };
};
