import {
  DEFAULT_OPTIONS,
  DEFAULT_RATING,
  Glicko2Options,
  Glicko2Rating,
  inflateDeviation,
  Opponent,
  rateGame,
  Score,
} from "./glicko2";

/** "play" is the rating against bots, "puzzle" the puzzle rating. */
export type RatingKind = "play" | "puzzle";

/**
 * One immutable rating change, stored as a record in the "ratingEvents"
 * collection with a unique id. The delta is what this result changed, so the
 * events from two devices can be merged as a union and summed.
 */
export interface RatingEvent {
  kind: RatingKind;
  /** When the result happened (ISO). */
  at: string;
  score: Score;
  opponent: Opponent;
  /** Rating before the result, as seen on the device that recorded it. */
  before: Glicko2Rating;
  /** After minus before. */
  delta: Glicko2Rating;
  /** Optional feature tag, for example "ladder" or "puzzles". */
  source?: string;
  /** Optional id of the related record, for example a puzzle id. */
  ref?: string;
}

export interface CurrentRating extends Glicko2Rating {
  /** Number of rated results. */
  games: number;
  /** Time of the most recent result, if any. */
  lastAt?: string;
  /** True while the deviation is high (fewer than about 10 results). */
  provisional: boolean;
}

export interface RatingHistoryOptions extends Partial<Glicko2Options> {
  /** Starting point when there is no history. */
  initial?: Glicko2Rating;
  /**
   * Length of a rating period in days. When set, the deviation grows with the
   * time since the previous result before each update. Default 7.
   * Set to 0 to disable.
   */
  periodDays?: number;
  /** Deviation above which a rating is shown as provisional. Default 110. */
  provisionalDeviation?: number;
  /**
   * Largest rating change one result may cause, in points. The change is cut
   * to this size when Glicko-2 would move the rating further. Unset: no cap.
   */
  maxRatingChange?: number;
}

const DAY_MS = 86_400_000;

export type RatingEventLike = RatingEvent | { id?: string; data: RatingEvent };

const unwrap = (x: RatingEventLike): { id: string; event: RatingEvent } =>
  "data" in x && x.data && typeof x.data === "object" && "delta" in x.data
    ? { id: x.id ?? "", event: x.data }
    : { id: "", event: x as RatingEvent };

/** Unreadable times count as 0, which keeps the sort order total. */
const timeOf = (iso: unknown) => {
  const t = typeof iso === "string" ? Date.parse(iso) : NaN;
  return Number.isNaN(t) ? 0 : t;
};

/**
 * Events of one kind sorted by time, then by id for a stable order. Records
 * and plain events are both accepted; plain events get the id "".
 */
export const sortRatingEvents = (events: RatingEventLike[], kind: RatingKind) =>
  events
    .map(unwrap)
    .filter(({ event }) => event && event.kind === kind && event.delta)
    .sort(
      (a, b) =>
        timeOf(a.event.at) - timeOf(b.event.at) ||
        (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)
    );

const clampRating = (
  r: Glicko2Rating,
  options: RatingHistoryOptions
): Glicko2Rating => {
  const min = options.minDeviation ?? DEFAULT_OPTIONS.minDeviation;
  const max = options.maxDeviation ?? DEFAULT_OPTIONS.maxDeviation;
  return {
    rating: r.rating,
    deviation: Math.min(max, Math.max(min, r.deviation)),
    volatility: Math.max(0.0001, r.volatility),
  };
};

/**
 * Current rating from a list of events (records or plain events, any order,
 * possibly merged from several devices): the initial rating plus the sum of
 * every delta. Summing makes the result independent of the order in which
 * devices synced.
 */
export const foldRatings = (
  events: RatingEventLike[],
  kind: RatingKind,
  options: RatingHistoryOptions = {}
): CurrentRating => {
  const initial = options.initial ?? DEFAULT_RATING;
  const list = sortRatingEvents(events, kind);
  const sum = { ...initial };
  for (const { event } of list) {
    sum.rating += event.delta.rating;
    sum.deviation += event.delta.deviation;
    sum.volatility += event.delta.volatility;
  }
  const clamped = clampRating(sum, options);
  return {
    ...clamped,
    games: list.length,
    lastAt: list.length ? list[list.length - 1].event.at : undefined,
    provisional: clamped.deviation > (options.provisionalDeviation ?? 110),
  };
};

export interface RatingPoint {
  at: string;
  rating: number;
  deviation: number;
}

/** Cumulative rating after each event, for charts. */
export const ratingSeries = (
  events: RatingEventLike[],
  kind: RatingKind,
  options: RatingHistoryOptions = {}
): RatingPoint[] => {
  const initial = options.initial ?? DEFAULT_RATING;
  const sum = { ...initial };
  return sortRatingEvents(events, kind).map(({ event }) => {
    sum.rating += event.delta.rating;
    sum.deviation += event.delta.deviation;
    sum.volatility += event.delta.volatility;
    const shown = clampRating(sum, options);
    return { at: event.at, rating: shown.rating, deviation: shown.deviation };
  });
};

export interface NewResult {
  kind: RatingKind;
  opponent: Opponent;
  score: Score;
  /** Defaults to now. */
  at?: string;
  source?: string;
  ref?: string;
}

/**
 * Builds the event for one new result, given the current rating (usually
 * foldRatings of the stored events). Store the returned event as a new record
 * with a unique id; `after` is the rating to display.
 */
export const createRatingEvent = (
  current: CurrentRating | Glicko2Rating,
  result: NewResult,
  options: RatingHistoryOptions = {}
): { event: RatingEvent; after: Glicko2Rating } => {
  const at = result.at ?? new Date().toISOString();
  const before: Glicko2Rating = {
    rating: current.rating,
    deviation: current.deviation,
    volatility: current.volatility,
  };
  const periodDays = options.periodDays ?? 7;
  const lastAt = "lastAt" in current ? current.lastAt : undefined;
  let start = before;
  if (periodDays > 0 && lastAt) {
    const elapsed = (Date.parse(at) - Date.parse(lastAt)) / DAY_MS;
    if (elapsed > 0)
      start = inflateDeviation(before, elapsed / periodDays, options);
  }
  let after = rateGame(start, result.opponent, result.score, options);
  const cap = options.maxRatingChange;
  if (cap !== undefined && cap >= 0) {
    const change = after.rating - before.rating;
    if (Math.abs(change) > cap)
      after = { ...after, rating: before.rating + Math.sign(change) * cap };
  }
  const event: RatingEvent = {
    kind: result.kind,
    at,
    score: result.score,
    opponent: { ...result.opponent },
    before,
    delta: {
      rating: after.rating - before.rating,
      deviation: after.deviation - before.deviation,
      volatility: after.volatility - before.volatility,
    },
  };
  if (result.source) event.source = result.source;
  if (result.ref) event.ref = result.ref;
  return { event, after };
};

/** Rounded rating for display, for example 1487. */
export const displayRating = (r: Pick<Glicko2Rating, "rating">) =>
  Math.round(r.rating);
