// The play rating (games against bots), softened like the puzzle rating.
//
// Rules: Glicko-2 against the bots as fixed opponents (their label, deviation
// 60). A fresh player starts at deviation 200, a start taken from chess.com
// rapid at 150, one game moves the rating at most 40 points, and the rating
// reads as provisional ("850?") while the deviation is above 110.
//
// The rating is a replay, not a sum of stored deltas: the stored seed gives
// the start, then every rated result (opponent, score, time) is scored again
// with the rules above, oldest first (ties by record id). Stored records are
// never rewritten; their `before` and `delta` only say what the recording
// device showed at the time. Two devices holding the same records therefore
// reach the same rating, and games recorded under the earlier, wider rules
// (seed deviation 300 or 250, no cap) are re-scored with the current ones.

import {
  createRatingEvent,
  type CurrentRating,
  DEFAULT_RATING,
  type Glicko2Rating,
  type NewResult,
  type RatingEvent,
  type RatingEventLike,
  type RatingHistoryOptions,
  type RatingPoint,
  sortRatingEvents,
} from "@/lib/rating";

/** Source of the one seed event (fixed id "play-seed"). */
export const PLAY_SEED_SOURCE = "seed";

/** Deviation of a fresh player, and the largest a seed can start with. */
export const PLAY_START_DEVIATION = 200;

/** Seed deviations: a chess.com rapid rating is already a measurement. */
export const PLAY_SEED_DEVIATION = Object.freeze({
  default: PLAY_START_DEVIATION,
  chesscom: 150,
});

/** Largest rating change one game may cause. */
export const PLAY_MAX_CHANGE = 40;

/** Deviation above which the play rating is shown as provisional. */
export const PLAY_PROVISIONAL_DEVIATION = 110;

/**
 * Start when the history has no seed (records from before seeds existed):
 * Glicko's 1500, at the softened deviation.
 */
export const PLAY_INITIAL_RATING: Readonly<Glicko2Rating> = Object.freeze({
  rating: DEFAULT_RATING.rating,
  deviation: PLAY_START_DEVIATION,
  volatility: DEFAULT_RATING.volatility,
});

/** Options every writer of a play rating event must use. */
export const PLAY_RATING_OPTIONS: RatingHistoryOptions = Object.freeze({
  maxRatingChange: PLAY_MAX_CHANGE,
  provisionalDeviation: PLAY_PROVISIONAL_DEVIATION,
});

export const isPlaySeedEvent = (e: RatingEvent | undefined | null) =>
  !!e && e.kind === "play" && e.source === PLAY_SEED_SOURCE;

/** The start a stored seed gives, under the current seed deviations (pure). */
export const seedStart = (seed: RatingEvent): Glicko2Rating => {
  const stored = {
    rating: seed.before.rating + seed.delta.rating,
    deviation: seed.before.deviation + seed.delta.deviation,
    volatility: seed.before.volatility + seed.delta.volatility,
  };
  const origin = (seed.ref ?? "").startsWith("chesscom")
    ? "chesscom"
    : "default";
  const cap = PLAY_SEED_DEVIATION[origin];
  return {
    rating: stored.rating,
    deviation:
      Number.isFinite(stored.deviation) && stored.deviation > 0
        ? Math.min(cap, stored.deviation)
        : cap,
    volatility:
      Number.isFinite(stored.volatility) && stored.volatility > 0
        ? stored.volatility
        : DEFAULT_RATING.volatility,
  };
};

export interface PlayRatingStep {
  /** Record id ("" for a plain event). */
  id: string;
  event: RatingEvent;
  before: Glicko2Rating;
  after: Glicko2Rating;
}

export interface PlayRatingReplay {
  rating: CurrentRating;
  /** Rating after the seed and after each rated game, oldest first. */
  series: RatingPoint[];
  /** One step per rated game (the seed excluded). */
  steps: PlayRatingStep[];
}

const validResult = (e: RatingEvent) =>
  !!e.opponent &&
  Number.isFinite(e.opponent.rating) &&
  Number.isFinite(e.opponent.deviation) &&
  (e.score === 0 || e.score === 0.5 || e.score === 1);

const ratingOf = (r: Glicko2Rating): Glicko2Rating => ({
  rating: r.rating,
  deviation: r.deviation,
  volatility: r.volatility,
});

/** Replays the whole play history under the current rules (pure). */
export const replayPlayRating = (
  events: RatingEventLike[]
): PlayRatingReplay => {
  const list = sortRatingEvents(events, "play");
  const seed = list.find(({ event }) => isPlaySeedEvent(event));
  let state: Glicko2Rating = seed
    ? seedStart(seed.event)
    : { ...PLAY_INITIAL_RATING };
  let lastAt = seed?.event.at;
  const series: RatingPoint[] = seed
    ? [{ at: seed.event.at, rating: state.rating, deviation: state.deviation }]
    : [];
  const steps: PlayRatingStep[] = [];
  for (const { id, event } of list) {
    if (isPlaySeedEvent(event)) continue;
    const before = state;
    if (validResult(event)) {
      const current: CurrentRating = {
        ...before,
        games: 0,
        lastAt,
        provisional: false,
      };
      state = ratingOf(
        createRatingEvent(
          current,
          {
            kind: "play",
            opponent: event.opponent,
            score: event.score,
            at: event.at,
          },
          PLAY_RATING_OPTIONS
        ).after
      );
    }
    lastAt = event.at;
    steps.push({ id, event, before, after: state });
    series.push({
      at: event.at,
      rating: state.rating,
      deviation: state.deviation,
    });
  }
  return {
    rating: {
      ...state,
      games: list.length,
      lastAt: list.length ? lastAt : undefined,
      provisional: state.deviation > PLAY_PROVISIONAL_DEVIATION,
    },
    series,
    steps,
  };
};

/**
 * The current play rating. `games` counts the seed too, like `foldRatings`;
 * use `ratedGameCount` (src/sections/ladder/seed.ts) for rated games.
 */
export const playRating = (events: RatingEventLike[]): CurrentRating =>
  replayPlayRating(events).rating;

/** Rating after the seed and each game, for charts. */
export const playRatingSeries = (events: RatingEventLike[]): RatingPoint[] =>
  replayPlayRating(events).series;

/** The event for one new play result, from the current (replayed) rating. */
export const playRatingEvent = (
  current: CurrentRating | Glicko2Rating,
  result: Omit<NewResult, "kind">
) =>
  createRatingEvent(current, { ...result, kind: "play" }, PLAY_RATING_OPTIONS);
