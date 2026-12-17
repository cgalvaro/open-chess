import {
  createRatingEvent,
  replayRatings,
  type CurrentRating,
  type Glicko2Rating,
  type RatingEvent,
  type RatingEventLike,
  type RatingHistoryOptions,
  type RatingPoint,
  type RatingReplay,
  type ReplayStep,
} from "@/lib/rating";

type EventLike = RatingEventLike;

/**
 * Starting volatility of the puzzle rating (Glicko's usual value is 0.06).
 * With one puzzle per rating period the deviation settles where the
 * volatility's growth balances what a result teaches: about 61 at 0.06, which
 * is about 10.5 points for an even puzzle. At 0.045 it would settle near 53,
 * below the puzzle floor, so the floor (`PUZZLE_MIN_DEVIATION`) sets the
 * settled step. Erratic results still raise the volatility, and the rating
 * then moves more, as Glicko-2 intends.
 */
export const PUZZLE_VOLATILITY = 0.045;

/**
 * The owner's puzzle rating: Glicko-2 starting at 1000. Without chess.com
 * data the deviation starts at 200 (not Glicko's 350), so the first puzzles
 * move the rating calmly.
 *
 * The rating is a replay, not a sum of stored deltas: the stored seed (if
 * any) gives the start, then every rated puzzle result (puzzle rating, score,
 * time) is scored again with the rules below, oldest first (ties by record
 * id). Stored records are never rewritten; their `before` and `delta` only
 * say what the recording device showed at the time. Two devices holding the
 * same records reach the same rating, and results recorded under earlier
 * rules (start deviation 350) are re-scored with the current ones. Read the
 * puzzle rating only through `puzzleRating` or `replayPuzzleRating`.
 */
export const PUZZLE_INITIAL_RATING: Readonly<Glicko2Rating> = Object.freeze({
  rating: 1000,
  deviation: 200,
  volatility: PUZZLE_VOLATILITY,
});

/** Largest rating change one puzzle may cause. */
export const PUZZLE_MAX_CHANGE = 32;

/** Deviation above which the puzzle rating is shown as provisional ("1150?"). */
export const PUZZLE_PROVISIONAL_DEVIATION = 110;

/**
 * Deviation floor of the puzzle rating. At 56 a settled player gains or loses
 * about 8.7 points on a puzzle at their own level (tau 0.5, volatility 0.045,
 * puzzle deviation 80); Glicko's usual floor of 30 would allow about 2. The
 * play rating keeps the default floor.
 */
export const PUZZLE_MIN_DEVIATION = 56;

export const PUZZLE_RATING_OPTIONS: RatingHistoryOptions = {
  initial: PUZZLE_INITIAL_RATING,
  maxRatingChange: PUZZLE_MAX_CHANGE,
  provisionalDeviation: PUZZLE_PROVISIONAL_DEVIATION,
  minDeviation: PUZZLE_MIN_DEVIATION,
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

/**
 * True for a stored puzzle result that cannot be rated: no usable puzzle
 * rating (absent, 0 on old records, not a number) or no valid score.
 */
export const isUnratedPuzzleEvent = (e: RatingEvent): boolean =>
  !isPuzzleSeedEvent(e) &&
  !(
    !!e.opponent &&
    Number.isFinite(e.opponent.rating) &&
    e.opponent.rating > 0 &&
    Number.isFinite(e.opponent.deviation) &&
    e.opponent.deviation > 0 &&
    (e.score === 0 || e.score === 0.5 || e.score === 1)
  );

/** Rated puzzle results, the seed and unrated attempts excluded. */
export const ratedPuzzleCount = (events: EventLike[]): number =>
  events.filter((e) => {
    const d = dataOf(e);
    return (
      d?.kind === "puzzle" && !isPuzzleSeedEvent(d) && !isUnratedPuzzleEvent(d)
    );
  }).length;

/** True when a seed from chess.com tactics should still be written. */
export const needsPuzzleSeed = (events: EventLike[]): boolean =>
  !events.some((e) => isPuzzleSeedEvent(dataOf(e))) &&
  ratedPuzzleCount(events) < PUZZLE_SEED_MAX_ATTEMPTS;

/** Lichess does not ship a deviation per puzzle; this is a typical settled value. */
export const PUZZLE_DEVIATION = 80;

/** The start a stored seed gives: its rating, deviation 150 (pure). */
export const puzzleSeedStart = (seed: RatingEvent): Glicko2Rating => {
  const rating = seed.before.rating + seed.delta.rating;
  return {
    rating: Number.isFinite(rating) ? rating : PUZZLE_INITIAL_RATING.rating,
    deviation: PUZZLE_SEED_DEVIATION,
    volatility: PUZZLE_INITIAL_RATING.volatility,
  };
};

const PUZZLE_REPLAY_RULES = {
  kind: "puzzle" as const,
  isSeed: isPuzzleSeedEvent,
  start: (seed: RatingEvent | undefined) =>
    seed ? puzzleSeedStart(seed) : { ...PUZZLE_INITIAL_RATING },
  options: PUZZLE_RATING_OPTIONS,
  ignore: isUnratedPuzzleEvent,
};

export interface PuzzleRatingReplay {
  /** Current rating; `games` counts rated puzzles, not the seed. */
  rating: CurrentRating;
  /** Rating the replay started from (the seed or 1000). */
  start: Glicko2Rating;
  seeded: boolean;
  /** Rating after the seed and after each rated puzzle, oldest first. */
  series: RatingPoint[];
  /** One step per rated puzzle. */
  steps: ReplayStep[];
}

const toPuzzleReplay = (r: RatingReplay): PuzzleRatingReplay => ({
  rating: {
    ...r.state,
    games: r.steps.length,
    lastAt: r.lastAt,
    provisional: r.state.deviation > PUZZLE_PROVISIONAL_DEVIATION,
  },
  start: r.start,
  seeded: r.seeded,
  series: r.series,
  steps: r.steps,
});

/** Replays the whole puzzle history under the current rules (pure). */
export const replayPuzzleRating = (events: EventLike[]): PuzzleRatingReplay =>
  toPuzzleReplay(replayRatings(events, PUZZLE_REPLAY_RULES));

/** The current puzzle rating; `games` counts rated puzzles, not the seed. */
export const puzzleRating = (events: EventLike[]): CurrentRating =>
  replayPuzzleRating(events).rating;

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
 * Rating after each puzzle, oldest first, starting with the start rating so
 * a single result already draws a line. Accepts the events or a replay.
 */
export const puzzleRatingHistory = (
  input: EventLike[] | PuzzleRatingReplay
): number[] => {
  const r = Array.isArray(input) ? replayPuzzleRating(input) : input;
  if (r.series.length === 0) return [];
  const points = r.series.map((p) => p.rating);
  return r.seeded ? points : [r.start.rating, ...points];
};

/**
 * Rating change from rated puzzles played at or after `sinceMs` (for "+24 in
 * 30 days"), or undefined when there were none.
 */
export const puzzleRatingChangeSince = (
  replay: PuzzleRatingReplay,
  sinceMs: number
): number | undefined => {
  const first = replay.steps.find((s) => Date.parse(s.event.at) >= sinceMs);
  if (!first) return undefined;
  return replay.rating.rating - first.before.rating;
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
