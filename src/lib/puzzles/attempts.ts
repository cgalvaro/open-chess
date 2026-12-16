import type { PuzzleSource } from "./srs";

/**
 * One immutable record per puzzle attempt in "puzzleAttempts", written once
 * the result is known: at the clean solve, or at the first wrong move, hint
 * or shown solution.
 */
export interface PuzzleAttempt {
  v: 1;
  puzzleId: string;
  source: PuzzleSource;
  /**
   * Puzzle rating (Lichess puzzles only). Absent for the owner's own mistakes,
   * which have no rating. Older records stored 0 there; `attemptsOf` drops it.
   */
  rating?: number;
  solved: boolean;
  /** Why a failed attempt failed. */
  failure?: "wrong" | "hint" | "solution";
  /** True for the owner's first attempt at this puzzle: the rated one. */
  first: boolean;
  /** How the puzzle was reached. */
  mode: "mixed" | "review" | "mine";
  /** Milliseconds from the first position to the result. */
  ms: number;
  /** Rating change from this attempt, when it was rated. */
  ratingDelta?: number;
  at: string;
}

type AttemptLike = PuzzleAttempt | { data: PuzzleAttempt };

const unwrap = (a: AttemptLike): PuzzleAttempt =>
  "data" in a ? a.data : (a as PuzzleAttempt);

const isAttempt = (a: unknown): a is PuzzleAttempt => {
  const d = a as Partial<PuzzleAttempt> | null;
  return !!d && typeof d.puzzleId === "string" && typeof d.at === "string";
};

/** A usable puzzle rating, or undefined for missing, zero or invalid values. */
export const validPuzzleRating = (r: unknown): number | undefined =>
  typeof r === "number" && Number.isFinite(r) && r > 0 ? r : undefined;

/** Attempts with an unusable rating (old records stored 0) lose that field. */
export const attemptsOf = (list: readonly AttemptLike[]): PuzzleAttempt[] =>
  list
    .map(unwrap)
    .filter(isAttempt)
    .map((a) => {
      if (validPuzzleRating(a.rating) !== undefined) return a;
      if (!("rating" in a)) return a;
      const { rating: _unused, ...rest } = a;
      void _unused;
      return rest;
    });

/** Every puzzle id the owner has tried, to keep them out of new picks. */
export const attemptedIds = (list: readonly AttemptLike[]): Set<string> =>
  new Set(attemptsOf(list).map((a) => a.puzzleId));

/** Local calendar day "YYYY-MM-DD" of a date. */
export const localDateKey = (date: Date): string => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
};

export interface DaySummary {
  attempted: number;
  solved: number;
}

/** Attempts and clean solves on the local day of `now`. */
export const daySummary = (
  list: readonly AttemptLike[],
  now: Date
): DaySummary => {
  const key = localDateKey(now);
  let attempted = 0;
  let solved = 0;
  for (const a of attemptsOf(list)) {
    const t = new Date(a.at);
    if (Number.isNaN(t.getTime()) || localDateKey(t) !== key) continue;
    attempted++;
    if (a.solved) solved++;
  }
  return { attempted, solved };
};

/**
 * The "activity" record of a training day. Its id is the local date, shared
 * with other features, so a write keeps every field it finds and only adds
 * "puzzles" to the list of kinds. Counts are not stored here: they are
 * recomputed from puzzleAttempts.
 */
export interface ActivityDay {
  v: 1;
  date: string;
  kinds: string[];
  [key: string]: unknown;
}

export const mergeActivityDay = (
  existing: unknown,
  date: string,
  kind: string
): ActivityDay => {
  const base =
    existing && typeof existing === "object"
      ? (existing as Record<string, unknown>)
      : {};
  const kinds = Array.isArray(base.kinds)
    ? base.kinds.filter((k): k is string => typeof k === "string")
    : [];
  return {
    ...base,
    v: 1,
    date,
    kinds: kinds.includes(kind) ? kinds : [...kinds, kind].sort(),
  };
};

/** True when the day record already lists the kind, so no write is needed. */
export const activityHasKind = (existing: unknown, kind: string): boolean =>
  !!existing &&
  typeof existing === "object" &&
  Array.isArray((existing as { kinds?: unknown }).kinds) &&
  ((existing as { kinds: unknown[] }).kinds as unknown[]).includes(kind);
