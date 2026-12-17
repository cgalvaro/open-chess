// The first estimate of the play rating. With no rating event yet, the
// rating would start at Glicko's 1500, far above an improving beginner. One
// "seed" event moves it to a sensible start (deviation 200, or 150 from
// chess.com; the replay in src/lib/bots/playRating.ts applies these to older
// seeds too):
// - the chess.com rapid rating (or the best class chess.com has) when the
//   owner chose to use it,
// - otherwise 800.
// The seed is one record with a fixed id, so two devices never stack seeds.

import { PLAY_SEED_DEVIATION, PLAY_SEED_SOURCE } from "@/lib/bots/playRating";
import { DEFAULT_RATING, RatingEvent, ratingEvents } from "@/lib/rating";
import { nowIso } from "@/lib/storage/ids";

export const SEED_EVENT_ID = "play-seed";
export const SEED_SOURCE = PLAY_SEED_SOURCE;
export const DEFAULT_START_RATING = 800;
/** Deviations of the seed: 200 for a fresh player, 150 from chess.com rapid. */
export const SEED_DEVIATION = PLAY_SEED_DEVIATION;

export type SeedOrigin = "default" | "chesscom";

export interface SeedInfo {
  rating: number;
  origin: SeedOrigin;
  /** chess.com username and class, when the seed came from chess.com. */
  username?: string;
  timeClass?: string;
}

/** The seed event for a start rating (pure). */
export const buildSeedEvent = (
  seed: SeedInfo,
  at: string = nowIso()
): RatingEvent => {
  const rating = Math.round(Math.min(3000, Math.max(100, seed.rating)));
  const deviation = SEED_DEVIATION[seed.origin];
  const ref =
    seed.origin === "chesscom"
      ? `chesscom:${seed.timeClass ?? "rapid"}:${seed.username ?? ""}`
      : "default";
  return {
    kind: "play",
    at,
    score: 0.5,
    opponent: { rating, deviation: DEFAULT_RATING.deviation },
    before: { ...DEFAULT_RATING },
    delta: {
      rating: rating - DEFAULT_RATING.rating,
      deviation: deviation - DEFAULT_RATING.deviation,
      volatility: 0,
    },
    source: SEED_SOURCE,
    ref,
  };
};

type EventLike = { id?: string; data: RatingEvent };

export const isSeedEvent = (e: RatingEvent | undefined | null) =>
  !!e && e.kind === "play" && e.source === SEED_SOURCE;

/** What the stored seed says, or undefined when there is none. */
export const readSeed = (
  records: readonly EventLike[]
): SeedInfo | undefined => {
  const event = records.map((r) => r.data).find(isSeedEvent);
  if (!event) return undefined;
  const rating = Math.round(DEFAULT_RATING.rating + event.delta.rating);
  const [origin, timeClass, username] = (event.ref ?? "default").split(":");
  return origin === "chesscom"
    ? { rating, origin: "chesscom", timeClass, username }
    : { rating, origin: "default" };
};

/** Rated results (seed excluded). */
export const ratedGameCount = (records: readonly EventLike[]) =>
  records.filter((r) => r.data?.kind === "play" && !isSeedEvent(r.data)).length;

/** True when the play rating has no event at all, seed included. */
export const needsSeed = (records: readonly EventLike[]) =>
  !records.some((r) => r.data?.kind === "play");

/** Writes the seed. Does nothing when any play rating event exists. */
export const writeSeed = async (seed: SeedInfo): Promise<boolean> => {
  const events = await ratingEvents.list();
  if (!needsSeed(events)) return false;
  await ratingEvents.put(SEED_EVENT_ID, buildSeedEvent(seed));
  return true;
};

/** Seeds at 800 if nothing else was chosen. Called before a rated game. */
export const ensureDefaultSeed = () =>
  writeSeed({ rating: DEFAULT_START_RATING, origin: "default" });
