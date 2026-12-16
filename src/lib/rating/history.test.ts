import { describe, expect, it } from "vitest";
import { DEFAULT_RATING, rateGame } from "./glicko2";
import {
  createRatingEvent,
  foldRatings,
  RatingEvent,
  ratingSeries,
} from "./history";
import { mergeRecordSets } from "@/lib/storage/merge";
import { StoredRecord } from "@/lib/storage/types";

const bot = (rating: number) => ({ rating, deviation: 50 });

const play = (
  events: RatingEvent[],
  rating: number,
  score: 0 | 0.5 | 1,
  at: string
) => {
  const current = foldRatings(events, "play");
  const { event } = createRatingEvent(current, {
    kind: "play",
    opponent: bot(rating),
    score,
    at,
  });
  return [...events, event];
};

describe("rating history", () => {
  it("starts from the defaults", () => {
    const r = foldRatings([], "play");
    expect(r).toMatchObject({ ...DEFAULT_RATING, games: 0, provisional: true });
  });

  it("folds deltas back into the same rating as a direct update", () => {
    const at = "2026-01-01T10:00:00.000Z";
    const events = play([], 1400, 1, at);
    const direct = rateGame(DEFAULT_RATING, bot(1400), 1);
    const folded = foldRatings(events, "play");
    expect(folded.rating).toBeCloseTo(direct.rating, 9);
    expect(folded.deviation).toBeCloseTo(direct.deviation, 9);
    expect(folded.games).toBe(1);
    expect(folded.lastAt).toBe(at);
  });

  it("chains several results and builds a time series", () => {
    let events: RatingEvent[] = [];
    events = play(events, 1400, 1, "2026-01-01T10:00:00Z");
    events = play(events, 1450, 1, "2026-01-01T11:00:00Z");
    events = play(events, 1600, 0, "2026-01-01T12:00:00Z");
    const series = ratingSeries(events, "play");
    expect(series).toHaveLength(3);
    expect(series[1].rating).toBeGreaterThan(series[0].rating);
    expect(series[2].rating).toBeLessThan(series[1].rating);
    expect(series[2].rating).toBeCloseTo(foldRatings(events, "play").rating, 9);
  });

  it("keeps play and puzzle ratings apart", () => {
    const { event } = createRatingEvent(DEFAULT_RATING, {
      kind: "puzzle",
      opponent: { rating: 1800, deviation: 80 },
      score: 1,
    });
    expect(foldRatings([event], "play").games).toBe(0);
    expect(foldRatings([event], "puzzle").games).toBe(1);
  });

  it("grows the deviation after a long break", () => {
    let events: RatingEvent[] = [];
    for (let i = 0; i < 20; i++) {
      events = play(
        events,
        1500,
        i % 2 ? 1 : 0,
        `2026-01-01T${String(i).padStart(2, "0")}:00:00Z`
      );
    }
    const settled = foldRatings(events, "play");
    const soon = createRatingEvent(settled, {
      kind: "play",
      opponent: bot(1500),
      score: 1,
      at: "2026-01-02T00:00:00Z",
    }).after;
    const later = createRatingEvent(settled, {
      kind: "play",
      opponent: bot(1500),
      score: 1,
      at: "2026-07-01T00:00:00Z",
    }).after;
    expect(later.rating - settled.rating).toBeGreaterThan(
      soon.rating - settled.rating
    );
  });

  it("merges histories from two devices as a union of deltas", () => {
    const toRecord = (
      event: RatingEvent,
      id: string,
      deviceId: string
    ): StoredRecord<RatingEvent> => ({
      collection: "ratingEvents",
      id,
      data: event,
      updatedAt: event.at,
      deviceId,
    });
    const shared = play([], 1400, 1, "2026-01-01T10:00:00Z");
    const base = toRecord(shared[0], "e0", "A");

    // Device A and B each play one game offline from the same starting point.
    const a = play(shared, 1500, 1, "2026-01-02T10:00:00Z")[1];
    const b = play(shared, 1500, 0, "2026-01-02T11:00:00Z")[1];
    const deviceA = [base, toRecord(a, "eA", "A")];
    const deviceB = [base, toRecord(b, "eB", "B")];

    const merged1 = mergeRecordSets(deviceA, deviceB);
    const merged2 = mergeRecordSets(deviceB, deviceA);
    expect(merged1).toHaveLength(3);
    const r1 = foldRatings(merged1, "play");
    const r2 = foldRatings(merged2, "play");
    expect(r1.rating).toBeCloseTo(r2.rating, 9);
    expect(r1.games).toBe(3);
    const expected =
      DEFAULT_RATING.rating +
      shared[0].delta.rating +
      a.delta.rating +
      b.delta.rating;
    expect(r1.rating).toBeCloseTo(expected, 9);
  });

  it("ignores malformed events", () => {
    const junk = { data: { kind: "play" } } as unknown as RatingEvent;
    expect(foldRatings([junk], "play").games).toBe(0);
  });
});

describe("events with an unreadable time", () => {
  it("folds to the same rating whatever the input order", () => {
    const mk = (id: string, at: string, d: number) => ({
      id,
      data: {
        kind: "play" as const,
        at,
        score: 1 as const,
        opponent: { rating: 1500, deviation: 50 },
        before: { rating: 1500, deviation: 350, volatility: 0.06 },
        delta: { rating: d, deviation: -1, volatility: 0 },
      },
    });
    const list = [
      mk("a", "2026-01-02T00:00:00Z", 10.1),
      mk("b", "garbage", 20.2),
      mk("c", "2026-01-01T00:00:00Z", 30.3),
      mk("d", "", 0.7),
    ];
    const one = foldRatings(list, "play");
    const two = foldRatings([...list].reverse(), "play");
    expect(two).toEqual(one);
  });
});
