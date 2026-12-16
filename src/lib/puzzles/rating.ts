import {
  createRatingEvent,
  foldRatings,
  ratingSeries,
  type CurrentRating,
  type Glicko2Rating,
  type RatingEvent,
  type RatingHistoryOptions,
} from "@/lib/rating";

type EventLike = RatingEvent | { id?: string; data: RatingEvent };

/**
 * The owner's puzzle rating: Glicko-2 starting at 1000. Without chess.com
 * data the deviation starts at 200 (not Glicko's 350), so the first puzzles
 * move the rating calmly. Every reader and writer of the puzzle rating must
 * use these options, or the numbers disagree.
 */
export const PUZZLE_INITIAL_RATING: Readonly<Glicko2Rating> = Object.freeze({
  rating: 1000,
  deviation: 200,
  volatility: 0.06,
});

/** Largest rating change one puzzle may cause. */
export const PUZZLE_MAX_CHANGE = 32;

/** Deviation above which the puzzle rating is shown as provisional ("1150?"). */
export const PUZZLE_PROVISIONAL_DEVIATION = 110;

export const PUZZLE_RATING_OPTIONS: RatingHistoryOptions = {
  initial: PUZZLE_INITIAL_RATING,
  maxRatingChange: PUZZLE_MAX_CHANGE,
  provisionalDeviation: PUZZLE_PROVISIONAL_DEVIATION,
};

/** Deviation of a rating seeded from chess.com tactics. */
export const PUZZLE_SEED_DEVIATION = 150;
export const PUZZLE_SEED_EVENT_ID = "puzzle-seed";
export const PUZZLE_SEED_SOURCE = "seed";
/** Seed only while the owner has fewer rated puzzles than this. */
export const PUZZLE_SEED_MAX_ATTEMPTS = 10;

/**
 * Starting puzzle rating from chess.com tactics ratings. The peak overstates
 * today's level and the lowest understates it, so take 75% of the way from
 * lowest to highest; with only one of them, use it (the peak minus 100).
 * Clamped to 600..2600.
 */
export const seedFromTactics = (tactics: {
  highest?: number;
  lowest?: number;
}): number | undefined => {
  const { highest, lowest } = tactics;
  const ok = (n: unknown): n is number =>
    typeof n === "number" && Number.isFinite(n) && n > 0;
  let r: number;
  if (ok(highest) && ok(lowest)) r = lowest + 0.75 * (highest - lowest);
  else if (ok(highest)) r = highest - 100;
  else if (ok(lowest)) r = lowest;
  else return undefined;
  return Math.round(Math.min(2600, Math.max(600, r)));
};

/** The seed event: moves the initial rating and deviation (pure). */
export const buildPuzzleSeedEvent = (
  rating: number,
  at: string,
  username: string
): RatingEvent => ({
  kind: "puzzle",
  at,
  score: 0.5,
  opponent: { rating, deviation: PUZZLE_INITIAL_RATING.deviation },
  before: { ...PUZZLE_INITIAL_RATING },
  delta: {
    rating: rating - PUZZLE_INITIAL_RATING.rating,
    deviation: PUZZLE_SEED_DEVIATION - PUZZLE_INITIAL_RATING.deviation,
    volatility: 0,
  },
  source: PUZZLE_SEED_SOURCE,
  ref: `chesscom:tactics:${username}`,
});

const dataOf = (e: EventLike): RatingEvent | undefined =>
  e && "data" in e ? e.data : (e as RatingEvent);

export const isPuzzleSeedEvent = (e: RatingEvent | undefined | null) =>
  !!e && e.kind === "puzzle" && e.source === PUZZLE_SEED_SOURCE;

/** Rated puzzle results, the seed excluded. */
export const ratedPuzzleCount = (events: EventLike[]): number =>
  events.filter((e) => {
    const d = dataOf(e);
    return d?.kind === "puzzle" && !isPuzzleSeedEvent(d);
  }).length;

/** True when a seed from chess.com tactics should still be written. */
export const needsPuzzleSeed = (events: EventLike[]): boolean =>
  !events.some((e) => isPuzzleSeedEvent(dataOf(e))) &&
  ratedPuzzleCount(events) < PUZZLE_SEED_MAX_ATTEMPTS;

/** Lichess does not ship a deviation per puzzle; this is a typical settled value. */
export const PUZZLE_DEVIATION = 80;

/** The current puzzle rating; `games` counts rated puzzles, not the seed. */
export const puzzleRating = (events: EventLike[]): CurrentRating => {
  const r = foldRatings(events, "puzzle", PUZZLE_RATING_OPTIONS);
  return { ...r, games: ratedPuzzleCount(events) };
};

/** True while the rating is still settling (deviation above 110). */
export const isProvisionalPuzzleRating = (
  r: Pick<CurrentRating, "deviation">
): boolean => r.deviation > PUZZLE_PROVISIONAL_DEVIATION;

/** "1150?" while provisional, "1150" otherwise. */
export const formatPuzzleRating = (
  r: Pick<CurrentRating, "rating" | "deviation">
): string =>
  `${Math.round(r.rating)}${isProvisionalPuzzleRating(r) ? "?" : ""}`;

/**
 * Rating after each puzzle, oldest first, starting with the initial rating so
 * a single result already draws a line.
 */
export const puzzleRatingHistory = (events: EventLike[]): number[] => {
  const series = ratingSeries(events, "puzzle", PUZZLE_RATING_OPTIONS);
  if (series.length === 0) return [];
  const seeded = events.some((e) => isPuzzleSeedEvent(dataOf(e)));
  const points = series.map((p) => p.rating);
  return seeded ? points : [PUZZLE_INITIAL_RATING.rating, ...points];
};

/** Builds the rating event for a first attempt at a rated puzzle. */
export const puzzleRatingEvent = (
  current: CurrentRating,
  puzzle: { id: string; rating: number },
  solved: boolean,
  at: string
) =>
  createRatingEvent(
    current,
    {
      kind: "puzzle",
      opponent: { rating: puzzle.rating, deviation: PUZZLE_DEVIATION },
      score: solved ? 1 : 0,
      at,
      source: "puzzles",
      ref: puzzle.id,
    },
    PUZZLE_RATING_OPTIONS
  );

export type Difficulty = "easier" | "normal" | "harder";

export const DIFFICULTIES: readonly Difficulty[] = [
  "easier",
  "normal",
  "harder",
];

export const DIFFICULTY_OFFSET: Readonly<Record<Difficulty, number>> = {
  easier: -200,
  normal: 0,
  harder: 200,
};

export const DIFFICULTY_LABEL: Readonly<Record<Difficulty, string>> = {
  easier: "Easier",
  normal: "Normal",
  harder: "Harder",
};

/** Rating to pick puzzles around: the owner's rating plus the offset, never below 600. */
export const targetRating = (rating: number, difficulty: Difficulty): number =>
  Math.max(600, Math.round(rating + DIFFICULTY_OFFSET[difficulty]));
