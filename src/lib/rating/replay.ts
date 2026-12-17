// A rating as a replay of stored results, not a sum of stored deltas.
//
// The start comes from the seed record (if any), then every stored result is
// scored again with Glicko-2 and the current rules, oldest first (ties by
// record id). The stored `before` and `delta` only say what the recording
// device showed at the time; they are never read, so a change of rules
// re-scores the whole history and two devices with the same records reach
// exactly the same rating. Used by the play and the puzzle rating.

import type { Glicko2Rating } from "./glicko2";
import {
  createRatingEvent,
  type CurrentRating,
  type RatingEvent,
  type RatingEventLike,
  type RatingHistoryOptions,
  type RatingKind,
  type RatingPoint,
  sortRatingEvents,
} from "./history";

export interface ReplayRules {
  kind: RatingKind;
  /** The one seed event that sets the start. Only the first one counts. */
  isSeed: (e: RatingEvent) => boolean;
  /** Start rating, from the seed when there is one. */
  start: (seed: RatingEvent | undefined) => Glicko2Rating;
  /** Options every update uses (cap, deviation floor, rating period...). */
  options: RatingHistoryOptions;
  /**
   * Results left out entirely: no step, no point, no time. Results that are
   * kept but not valid make a step that leaves the rating unchanged.
   */
  ignore?: (e: RatingEvent) => boolean;
}

export interface ReplayStep {
  /** Record id ("" for a plain event). */
  id: string;
  event: RatingEvent;
  before: Glicko2Rating;
  after: Glicko2Rating;
}

export interface RatingReplay {
  /** Rating after the last result. */
  state: Glicko2Rating;
  /** Rating the replay started from (the seed or the default start). */
  start: Glicko2Rating;
  /** True when a seed record set the start. */
  seeded: boolean;
  /** Time of the last event used (seed included). */
  lastAt?: string;
  /** Events of this kind that were not ignored, seeds included. */
  total: number;
  /** Rating after the seed and after each result, oldest first. */
  series: RatingPoint[];
  /** One step per result (seeds excluded). */
  steps: ReplayStep[];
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

/** Replays a history of one kind under the given rules (pure). */
export const replayRatings = (
  events: RatingEventLike[],
  rules: ReplayRules
): RatingReplay => {
  const list = sortRatingEvents(events, rules.kind).filter(
    ({ event }) => !rules.ignore?.(event)
  );
  const seed = list.find(({ event }) => rules.isSeed(event));
  const start = ratingOf(rules.start(seed?.event));
  let state = start;
  let lastAt = seed?.event.at;
  const series: RatingPoint[] = seed
    ? [{ at: seed.event.at, rating: state.rating, deviation: state.deviation }]
    : [];
  const steps: ReplayStep[] = [];
  for (const { id, event } of list) {
    if (rules.isSeed(event)) continue;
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
            kind: rules.kind,
            opponent: event.opponent,
            score: event.score,
            at: event.at,
          },
          rules.options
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
    state,
    start,
    seeded: !!seed,
    lastAt: list.length ? lastAt : undefined,
    total: list.length,
    series,
    steps,
  };
};
