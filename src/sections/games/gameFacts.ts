import type { GameOutcome, TimeClass } from "@/components/ui";
import { HomeGame, SourceFields, toHomeGame } from "@/lib/home/recentGames";
import type { Game } from "@/types/game";
import type { GameSummary } from "./gameSummary";

/** Where a saved game came from, as the list names it. */
export type GameOrigin = "chesscom" | "lichess" | "here" | "pgn";

export const ORIGIN_LABEL: Record<GameOrigin, string> = {
  chesscom: "chess.com",
  lichess: "Lichess",
  here: "Played here",
  pgn: "PGN",
};

export const TIME_CLASSES: TimeClass[] = [
  "bullet",
  "blitz",
  "rapid",
  "classical",
  "daily",
];

/** Lichess's own thresholds: the estimated seconds of a game decide its class. */
export const timeClassFromControl = (tc?: string): TimeClass | undefined => {
  if (!tc) return undefined;
  if (/^1\/\d+$/.test(tc)) return "daily";
  const m = tc.match(/^(\d+)(?:\+(\d+))?$/);
  if (!m) return undefined;
  const total = Number(m[1]) + 40 * Number(m[2] ?? 0);
  if (total < 180) return "bullet";
  if (total < 480) return "blitz";
  if (total < 1500) return "rapid";
  return "classical";
};

const header = (pgn: string, name: string) =>
  pgn.match(new RegExp(`\\[${name}\\s+"([^"]*)"\\]`))?.[1]?.trim();

/** One row of the list: the summary plus what the stored record adds. */
export interface ListGame extends Omit<HomeGame, "source"> {
  origin: GameOrigin;
  tc?: TimeClass;
  eco?: string;
  /** Lower-case text the search looks in. */
  haystack: string;
  /** The owner's side is not known: show both players. */
  both: boolean;
}

export const toListGame = (
  s: GameSummary,
  raw: (Game & SourceFields) | undefined
): ListGame => {
  const h = toHomeGame(s, raw);
  const site = raw?.site ?? (raw ? header(raw.pgn, "Site") : undefined) ?? "";
  const origin: GameOrigin =
    h.source === "chesscom"
      ? "chesscom"
      : /lichess\.org/i.test(site)
        ? "lichess"
        : h.source;
  const control =
    raw?.timeControl ?? (raw ? header(raw.pgn, "TimeControl") : undefined);
  const known = h.timeClass && TIME_CLASSES.includes(h.timeClass as TimeClass);
  return {
    ...h,
    origin,
    tc: known ? (h.timeClass as TimeClass) : timeClassFromControl(control),
    eco: s.opening.eco,
    both: !h.ownerKnown,
    haystack: [s.white.name, s.black.name, s.opening.name, s.opening.eco]
      .filter(Boolean)
      .join(" ")
      .toLowerCase(),
  };
};

export type ResultFilter = GameOutcome;
export type ReviewFilter = "toReview" | "reviewed";

export interface Filters {
  origin?: GameOrigin;
  result?: ResultFilter;
  tc?: TimeClass;
  review?: ReviewFilter;
  query: string;
}

export const NO_FILTERS: Filters = { query: "" };

export const isFiltered = (f: Filters) =>
  !!(f.origin || f.result || f.tc || f.review || f.query.trim());

export const applyFilters = (games: ListGame[], f: Filters): ListGame[] => {
  const q = f.query.trim().toLowerCase();
  return games.filter(
    (g) =>
      (!f.origin || g.origin === f.origin) &&
      (!f.result || g.outcome === f.result) &&
      (!f.tc || g.tc === f.tc) &&
      (!f.review || (f.review === "reviewed") === g.reviewed) &&
      (!q || g.haystack.includes(q))
  );
};

export interface Record3 {
  win: number;
  draw: number;
  loss: number;
  total: number;
  accuracy?: number;
  accuracyCount: number;
  reviewed: number;
}

/** The record and the average accuracy, from the games that have them. */
export const summarize = (games: ListGame[]): Record3 => {
  const own = games.filter((g) => g.outcome);
  const accs = games
    .map((g) => g.accuracy)
    .filter((a): a is number => a !== undefined);
  return {
    win: own.filter((g) => g.outcome === "win").length,
    draw: own.filter((g) => g.outcome === "draw").length,
    loss: own.filter((g) => g.outcome === "loss").length,
    total: games.length,
    accuracy: accs.length
      ? accs.reduce((a, b) => a + b, 0) / accs.length
      : undefined,
    accuracyCount: accs.length,
    reviewed: games.filter((g) => g.reviewed).length,
  };
};
