import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import { resetStorageForTests } from "@/lib/storage/testing";
import { ratingEvents } from "@/lib/rating";
import type { MistakePuzzle } from "@/lib/puzzles";
import { puzzleAttempts, recordPuzzleResult } from "./data";
import { seedPuzzleRating } from "./seed";

beforeEach(async () => {
  await resetStorageForTests();
});

const lichess = {
  id: "zz001",
  fen: "8/8/8/8/8/8/8/K6k w - - 0 1",
  moves: ["a1a2", "h1h2"],
  rating: 1500,
  themes: [],
  openingTags: [],
};

describe("recordPuzzleResult", () => {
  it("rates a Lichess puzzle and stores its rating", async () => {
    const res = await recordPuzzleResult({
      puzzle: lichess,
      mode: "mixed",
      solved: true,
      ms: 1000,
    });
    expect(res.rated).toBe(true);
    expect(res.delta).toBeLessThanOrEqual(32);
    const [a] = await puzzleAttempts.list();
    expect(a.data.rating).toBe(1500);
  });

  it("never stores rating 0 for the owner's own mistakes", async () => {
    const mine = {
      ...lichess,
      id: "mine-1",
      source: "mine",
      rating: 0,
    } as unknown as MistakePuzzle;
    const res = await recordPuzzleResult({
      puzzle: mine,
      mode: "mine",
      solved: false,
      failure: "wrong",
      ms: 500,
    });
    expect(res.rated).toBe(false);
    const [a] = await puzzleAttempts.list();
    expect("rating" in a.data).toBe(false);
  });
});

describe("seedPuzzleRating", () => {
  it("writes one seed and leaves a settled rating alone", async () => {
    expect(await seedPuzzleRating(undefined, "casey_rook")).toBeUndefined();
    expect(
      await seedPuzzleRating({ highest: 1800, lowest: 1000 }, "casey_rook")
    ).toBe(1600);
    expect(
      await seedPuzzleRating({ highest: 2000, lowest: 1000 }, "casey_rook")
    ).toBeUndefined();
    expect(await ratingEvents.list()).toHaveLength(1);
  });
});
