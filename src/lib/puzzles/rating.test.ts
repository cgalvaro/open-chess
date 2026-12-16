import { describe, expect, it } from "vitest";
import { createRatingEvent, type RatingEvent } from "@/lib/rating";
import { rateGame } from "@/lib/rating";
import {
  attemptsOf,
  buildPuzzleSeedEvent,
  formatPuzzleRating,
  isProvisionalPuzzleRating,
  needsPuzzleSeed,
  PUZZLE_INITIAL_RATING,
  PUZZLE_MAX_CHANGE,
  puzzleRating,
  puzzleRatingEvent,
  schedulePuzzleCard,
  seedFromTactics,
} from "./index";

const at = "2026-12-01T10:00:00.000Z";

describe("puzzle rating start", () => {
  it("starts calmer than Glicko's default", () => {
    expect(PUZZLE_INITIAL_RATING.deviation).toBe(200);
    expect(puzzleRating([]).rating).toBe(1000);
    expect(puzzleRating([]).games).toBe(0);
  });

  it("caps one puzzle's change at 32 points", () => {
    const current = puzzleRating([]);
    const uncapped = rateGame(current, { rating: 2200, deviation: 80 }, 1);
    expect(uncapped.rating - current.rating).toBeGreaterThan(PUZZLE_MAX_CHANGE);
    const win = puzzleRatingEvent(
      current,
      { id: "a1", rating: 2200 },
      true,
      at
    );
    expect(win.event.delta.rating).toBeCloseTo(PUZZLE_MAX_CHANGE, 9);
    const loss = puzzleRatingEvent(
      current,
      { id: "a2", rating: 300 },
      false,
      at
    );
    expect(loss.event.delta.rating).toBeCloseTo(-PUZZLE_MAX_CHANGE, 9);
    expect(puzzleRating([win.event]).rating).toBeCloseTo(1032, 6);
  });

  it("does not cap when no cap is given", () => {
    const { event } = createRatingEvent(PUZZLE_INITIAL_RATING, {
      kind: "puzzle",
      opponent: { rating: 2200, deviation: 80 },
      score: 1,
      at,
    });
    expect(event.delta.rating).toBeGreaterThan(PUZZLE_MAX_CHANGE);
  });
});

describe("provisional puzzle rating", () => {
  it("flags a deviation above 110 and adds a question mark", () => {
    expect(isProvisionalPuzzleRating({ deviation: 111 })).toBe(true);
    expect(isProvisionalPuzzleRating({ deviation: 110 })).toBe(false);
    expect(formatPuzzleRating({ rating: 1149.6, deviation: 200 })).toBe(
      "1150?"
    );
    expect(formatPuzzleRating({ rating: 1150, deviation: 90 })).toBe("1150");
  });
});

describe("seed from chess.com tactics", () => {
  it("picks a value between lowest and highest", () => {
    expect(seedFromTactics({ highest: 1800, lowest: 1000 })).toBe(1600);
    expect(seedFromTactics({ highest: 1800 })).toBe(1700);
    expect(seedFromTactics({ lowest: 900 })).toBe(900);
    expect(seedFromTactics({})).toBeUndefined();
    expect(seedFromTactics({ highest: 9000, lowest: 8000 })).toBe(2600);
  });

  it("sets rating and deviation 150, and does not count as a puzzle", () => {
    const seed = buildPuzzleSeedEvent(1600, at, "casey_rook");
    const r = puzzleRating([seed]);
    expect(r.rating).toBe(1600);
    expect(r.deviation).toBe(150);
    expect(r.games).toBe(0);
    expect(r.provisional).toBe(true);
    // A later puzzle builds on the seed.
    const { event } = puzzleRatingEvent(
      r,
      { id: "b1", rating: 1600 },
      true,
      "2026-12-02T10:00:00.000Z"
    );
    const after = puzzleRating([seed, event]);
    expect(after.rating).toBeGreaterThan(1600);
    expect(after.games).toBe(1);
  });

  it("seeds once and only while there are few rated puzzles", () => {
    expect(needsPuzzleSeed([])).toBe(true);
    const seed = buildPuzzleSeedEvent(1600, at, "casey_rook");
    expect(needsPuzzleSeed([{ id: "puzzle-seed", data: seed }])).toBe(false);
    const many: RatingEvent[] = Array.from({ length: 10 }, (_, i) => {
      const prev = puzzleRating([]);
      return puzzleRatingEvent(
        prev,
        { id: `p${i}`, rating: 1000 },
        true,
        `2026-12-01T10:0${i}:00.000Z`
      ).event;
    });
    expect(needsPuzzleSeed(many)).toBe(false);
    expect(needsPuzzleSeed(many.slice(0, 9))).toBe(true);
  });
});

describe("attempts without a rating", () => {
  const base = {
    v: 1 as const,
    puzzleId: "mine-1",
    source: "mine" as const,
    solved: false,
    first: true,
    mode: "mine" as const,
    ms: 1000,
    at,
  };

  it("ignores a stored rating of 0 on old records", () => {
    const list = attemptsOf([
      { data: { ...base, rating: 0 } },
      { ...base, puzzleId: "x", source: "lichess" as const, rating: 1500 },
      { ...base, puzzleId: "y" },
    ]);
    expect(list).toHaveLength(3);
    expect("rating" in list[0]).toBe(false);
    expect(list[1].rating).toBe(1500);
    expect(list[2].rating).toBeUndefined();
  });

  it("does not store rating 0 on a retry card", () => {
    const card = schedulePuzzleCard(
      undefined,
      { puzzleId: "mine-1", source: "mine", rating: 0, solved: false },
      new Date(at)
    );
    expect(card && "rating" in card).toBe(false);
  });
});
