import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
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

  it("moves the default rating to the start with a wide deviation", () => {
    const event = buildSeedEvent(
      { rating: 813, origin: "chesscom", username: "me", timeClass: "rapid" },
      "2026-12-15T00:00:00.000Z"
    );
    const r = foldRatings([event], "play");
    expect(Math.round(r.rating)).toBe(813);
    expect(Math.round(r.deviation)).toBe(250);
    const d = foldRatings(
      [buildSeedEvent({ rating: 800, origin: "default" })],
      "play"
    );
    expect(Math.round(d.deviation)).toBe(300);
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
