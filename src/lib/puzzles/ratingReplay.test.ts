import { describe, expect, it } from "vitest";
import {
  createRatingEvent,
  foldRatings,
  type RatingEvent,
  type Score,
} from "@/lib/rating";
import {
  buildPuzzleSeedEvent,
  PUZZLE_DEVIATION,
  PUZZLE_INITIAL_RATING,
  PUZZLE_MAX_CHANGE,
  PUZZLE_MIN_DEVIATION,
  PUZZLE_RATING_OPTIONS,
  PUZZLE_SEED_DEVIATION,
  PUZZLE_VOLATILITY,
  puzzleRating,
  puzzleRatingChangeSince,
  puzzleRatingEvent,
  puzzleRatingHistory,
  ratedPuzzleCount,
  replayPuzzleRating,
  targetRating,
} from "./index";

type Rec = { id: string; data: RatingEvent };

const T0 = Date.parse("2026-12-10T09:00:00.000Z");
const at = (minutes: number) => new Date(T0 + minutes * 60_000).toISOString();

/** Invented puzzle ratings and results around 1000, alternating-ish. */
const PUZZLES: Array<[number, Score]> = Array.from({ length: 27 }, (_, i) => [
  950 + ((i * 37) % 160),
  (i % 3 === 2 ? 0 : 1) as Score,
]);

/**
 * A history recorded under the old rules: start 1000 / 350, Glicko's floor
 * of 30, and the rating read as the start plus the sum of stored deltas.
 */
const oldHistory = (): Rec[] => {
  const old = {
    ...PUZZLE_RATING_OPTIONS,
    initial: { ...PUZZLE_INITIAL_RATING, deviation: 350 },
    minDeviation: 30,
  };
  const recs: Rec[] = [];
  PUZZLES.forEach(([rating, score], i) => {
    const current = foldRatings(recs, "puzzle", old);
    const { event } = createRatingEvent(
      current,
      {
        kind: "puzzle",
        opponent: { rating, deviation: PUZZLE_DEVIATION },
        score,
        at: at(i * 3),
        source: "puzzles",
        ref: `p${i}`,
      },
      old
    );
    recs.push({ id: `e${String(i).padStart(2, "0")}`, data: event });
  });
  return recs;
};

/** The puzzle rating as it was read before the replay: start + sum of deltas. */
const summed = (recs: Rec[]) =>
  foldRatings(recs, "puzzle", { ...PUZZLE_RATING_OPTIONS, minDeviation: 30 });

describe("the bug: summed deltas on a lower start", () => {
  it("drives the deviation to the floor so a puzzle moves about 2 points", () => {
    const recs = oldHistory();
    const sumDev = recs.reduce((s, r) => s + r.data.delta.deviation, 0);
    expect(sumDev).toBeLessThan(-200);
    const stuck = summed(recs);
    expect(stuck.deviation).toBe(30);
    const next = createRatingEvent(
      stuck,
      {
        kind: "puzzle",
        opponent: { rating: 1300, deviation: PUZZLE_DEVIATION },
        score: 1,
        at: at(200),
      },
      { ...PUZZLE_RATING_OPTIONS, minDeviation: 30 }
    );
    expect(Math.abs(next.event.delta.rating)).toBeLessThan(5);
  });
});

describe("puzzle rating replay", () => {
  it("re-scores old records from the current start", () => {
    const recs = oldHistory();
    const r = replayPuzzleRating(recs);
    expect(r.rating.games).toBe(27);
    expect(r.rating.deviation).toBeGreaterThan(PUZZLE_MIN_DEVIATION);
    expect(r.rating.deviation).toBeLessThan(110);
    expect(r.rating.provisional).toBe(false);
    // Stored deltas are not read: the replay differs from the sum.
    expect(r.rating.rating).not.toBeCloseTo(summed(recs).rating, 0);
    // At this stage a puzzle still moves the rating a normal amount.
    const win = puzzleRatingEvent(
      r.rating,
      { id: "n1", rating: Math.round(r.rating.rating) },
      true,
      at(200)
    );
    expect(win.event.delta.rating).toBeGreaterThan(8);
    expect(win.event.delta.rating).toBeLessThan(25);
    expect(win.event.before.deviation).toBeCloseTo(r.rating.deviation, 9);
  });

  it("moves 15 to 32 points per puzzle early on, from deviation 200", () => {
    const r = replayPuzzleRating(oldHistory().slice(0, 5));
    const changes = r.steps.map((s) =>
      Math.abs(s.after.rating - s.before.rating)
    );
    for (const c of changes) {
      expect(c).toBeGreaterThan(8);
      expect(c).toBeLessThanOrEqual(PUZZLE_MAX_CHANGE + 1e-9);
    }
    expect(r.steps[0].before.deviation).toBe(200);
    expect(Math.abs(changes[0])).toBeGreaterThan(15);
  });

  it("settles at about 8 to 9 points for an even puzzle", () => {
    expect(PUZZLE_INITIAL_RATING.volatility).toBe(PUZZLE_VOLATILITY);
    let recs: Rec[] = [];
    for (let i = 0; i < 120; i++) {
      const current = puzzleRating(recs);
      const { event } = puzzleRatingEvent(
        current,
        { id: `s${i}`, rating: Math.round(current.rating) },
        i % 2 === 0,
        at(i * 2)
      );
      recs = [...recs, { id: `s${String(i).padStart(3, "0")}`, data: event }];
    }
    const settled = puzzleRating(recs);
    expect(settled.deviation).toBeCloseTo(PUZZLE_MIN_DEVIATION, 6);
    const even = { id: "even", rating: settled.rating };
    const win = puzzleRatingEvent(settled, even, true, at(241)).event;
    const loss = puzzleRatingEvent(settled, even, false, at(241)).event;
    expect(win.delta.rating).toBeGreaterThanOrEqual(7);
    expect(win.delta.rating).toBeLessThanOrEqual(10);
    expect(-loss.delta.rating).toBeGreaterThanOrEqual(7);
    expect(-loss.delta.rating).toBeLessThanOrEqual(10);
  });

  it("starts from the seed at deviation 150", () => {
    const seed = {
      id: "puzzle-seed",
      data: buildPuzzleSeedEvent(1400, at(-10), "casey_rook"),
    };
    // A seed stored when the start deviation was 350 still gives 150.
    const oldSeed = {
      id: "puzzle-seed",
      data: {
        ...seed.data,
        before: { ...PUZZLE_INITIAL_RATING, deviation: 350 },
        delta: { rating: 400, deviation: -200, volatility: 0 },
      },
    };
    for (const s of [seed, oldSeed]) {
      const r = replayPuzzleRating([s, ...oldHistory()]);
      expect(r.seeded).toBe(true);
      expect(r.start).toMatchObject({
        rating: 1400,
        deviation: PUZZLE_SEED_DEVIATION,
      });
      expect(r.steps[0].before.deviation).toBe(PUZZLE_SEED_DEVIATION);
      expect(r.rating.games).toBe(27);
      expect(puzzleRatingHistory(r)[0]).toBe(1400);
      expect(puzzleRatingHistory(r)).toHaveLength(28);
    }
    expect(puzzleRatingHistory(oldHistory())[0]).toBe(1000);
  });

  it("caps one puzzle at 32 points", () => {
    const rec = (id: string, rating: number, score: Score, m: number): Rec => ({
      id,
      data: {
        ...oldHistory()[0].data,
        opponent: { rating, deviation: PUZZLE_DEVIATION },
        score,
        at: at(m),
        delta: { rating: 999, deviation: -999, volatility: 0 },
      },
    });
    const r = replayPuzzleRating([rec("a", 2400, 1, 0), rec("b", 200, 0, 1)]);
    expect(r.steps[0].after.rating).toBeCloseTo(1000 + PUZZLE_MAX_CHANGE, 9);
    expect(r.steps[1].after.rating).toBeCloseTo(1000, 9);
  });

  it("ignores unrated attempts (no rating, old rating 0)", () => {
    const recs = oldHistory().slice(0, 6);
    const base = recs[2].data;
    const unrated: Rec[] = [
      {
        id: "u0",
        data: { ...base, opponent: { rating: 0, deviation: 80 }, score: 0 },
      },
      {
        id: "u1",
        data: {
          ...base,
          opponent: { rating: NaN, deviation: 80 },
          at: at(500),
        },
      },
      {
        id: "u2",
        data: { ...base, opponent: undefined as never, at: at(501) },
      },
    ];
    const clean = replayPuzzleRating(recs);
    const mixed = replayPuzzleRating([...unrated, ...recs]);
    expect(mixed.rating).toEqual(clean.rating);
    expect(mixed.series).toEqual(clean.series);
    expect(ratedPuzzleCount([...unrated, ...recs])).toBe(6);
  });

  it("gives the same rating on two devices whatever the order", () => {
    const recs = oldHistory();
    // Device B recorded its own copies with different stored deltas.
    const otherDevice = recs.map((r) => ({
      ...r,
      data: {
        ...r.data,
        before: { rating: 1234, deviation: 30, volatility: 0.06 },
        delta: { rating: 1, deviation: 0, volatility: 0 },
      },
    }));
    const a = replayPuzzleRating(recs);
    const b = replayPuzzleRating([...otherDevice].reverse());
    expect(b.rating).toEqual(a.rating);
    expect(b.series).toEqual(a.series);
    // Same time, different ids: ordered by id.
    const tie1: Rec = { id: "t1", data: { ...recs[0].data, at: at(1000) } };
    const tie2: Rec = {
      id: "t2",
      data: { ...recs[1].data, score: 0, at: at(1000) },
    };
    expect(replayPuzzleRating([...recs, tie2, tie1]).rating).toEqual(
      replayPuzzleRating([tie1, ...recs, tie2]).rating
    );
  });

  it("picks puzzles near the replayed rating", () => {
    const recs = oldHistory();
    const r = puzzleRating(recs);
    expect(targetRating(r.rating, "normal")).toBe(Math.round(r.rating));
    expect(targetRating(r.rating, "harder")).toBe(Math.round(r.rating) + 200);
  });

  it("measures the 30-day change from the replay", () => {
    const r = replayPuzzleRating(oldHistory());
    const since = Date.parse(at(30));
    const first = r.steps.findIndex((s) => Date.parse(s.event.at) >= since);
    expect(puzzleRatingChangeSince(r, since)).toBeCloseTo(
      r.rating.rating - r.steps[first].before.rating,
      9
    );
    expect(puzzleRatingChangeSince(r, Date.parse(at(9999)))).toBeUndefined();
  });
});
