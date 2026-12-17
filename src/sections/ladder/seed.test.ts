import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import { playRating } from "@/lib/bots/playRating";
import { foldRatings, ratingEvents } from "@/lib/rating";
import { resetStorageForTests } from "@/lib/storage/testing";
import {
  buildSeedEvent,
  ensureDefaultSeed,
  needsSeed,
  ratedGameCount,
  readSeed,
  writeSeed,
} from "./seed";

describe("seed", () => {
  beforeEach(async () => {
    await resetStorageForTests();
  });

  it("moves the default rating to the start: deviation 150 from chess.com, 200 otherwise", () => {
    const event = buildSeedEvent(
      { rating: 813, origin: "chesscom", username: "me", timeClass: "rapid" },
      "2026-12-15T00:00:00.000Z"
    );
    const r = playRating([event]);
    expect(Math.round(r.rating)).toBe(813);
    expect(Math.round(r.deviation)).toBe(150);
    expect(r.provisional).toBe(true);
    // The stored record says the same, so older readers agree on the start.
    expect(Math.round(foldRatings([event], "play").deviation)).toBe(150);
    const d = playRating([buildSeedEvent({ rating: 800, origin: "default" })]);
    expect(Math.round(d.rating)).toBe(800);
    expect(Math.round(d.deviation)).toBe(200);
  });

  it("reads back what was used", () => {
    const records = [
      {
        id: "play-seed",
        data: buildSeedEvent({
          rating: 813,
          origin: "chesscom",
          username: "me",
          timeClass: "rapid",
        }),
      },
    ];
    expect(readSeed(records)).toEqual({
      rating: 813,
      origin: "chesscom",
      timeClass: "rapid",
      username: "me",
    });
    expect(ratedGameCount(records)).toBe(0);
    expect(needsSeed(records)).toBe(false);
    expect(needsSeed([])).toBe(true);
  });

  it("writes once, and never over existing play events", async () => {
    expect(await ensureDefaultSeed()).toBe(true);
    expect(await writeSeed({ rating: 1200, origin: "chesscom" })).toBe(false);
    const all = await ratingEvents.list();
    expect(all).toHaveLength(1);
    expect(Math.round(foldRatings(all, "play").rating)).toBe(800);
    expect(readSeed(all)?.origin).toBe("default");
  });
});
