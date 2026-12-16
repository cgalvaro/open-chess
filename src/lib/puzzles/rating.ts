import {
  createRatingEvent,
  foldRatings,
  ratingSeries,
  type CurrentRating,
  type Glicko2Rating,
  type RatingEvent,
  type RatingHistoryOptions,
} from "@/lib/rating";

/**
 * The owner's puzzle rating: Glicko-2 starting at 1000 with the widest
 * deviation, so the first results move it quickly. Every reader and writer of
 * the puzzle rating must use these options, or the numbers disagree.
 */
export const PUZZLE_INITIAL_RATING: Readonly<Glicko2Rating> = Object.freeze({
  rating: 1000,
  deviation: 350,
  volatility: 0.06,
});

export const PUZZLE_RATING_OPTIONS: RatingHistoryOptions = {
  initial: PUZZLE_INITIAL_RATING,
};

/** Lichess does not ship a deviation per puzzle; this is a typical settled value. */
export const PUZZLE_DEVIATION = 80;

type EventLike = RatingEvent | { id?: string; data: RatingEvent };

export const puzzleRating = (events: EventLike[]): CurrentRating =>
  foldRatings(events, "puzzle", PUZZLE_RATING_OPTIONS);

/**
 * Rating after each puzzle, oldest first, starting with the initial rating so
 * a single result already draws a line.
 */
export const puzzleRatingHistory = (events: EventLike[]): number[] => {
  const series = ratingSeries(events, "puzzle", PUZZLE_RATING_OPTIONS);
  if (series.length === 0) return [];
  return [PUZZLE_INITIAL_RATING.rating, ...series.map((p) => p.rating)];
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
