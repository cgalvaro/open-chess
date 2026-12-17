import { describe, expect, it } from "vitest";
import { PLAY_MAX_CHANGE, playRating } from "@/lib/bots";
import { DEFAULT_RATING } from "@/lib/rating";
import { buildSeedEvent } from "@/sections/ladder/seed";
import { resignRatingChange, resignRatingLine } from "./resignPreview";

const current = { ...DEFAULT_RATING, games: 0, provisional: true };
/** A settled player: small deviation, so the cap does not bite. */
const settled = {
  rating: 1000,
  deviation: 60,
  volatility: 0.06,
  games: 40,
  provisional: false,
};

describe("resign preview", () => {
  it("is a loss for rated modes and nothing for custom games", () => {
    const change = resignRatingChange("ladder", current, 1500);
    expect(change).toBeLessThan(0);
    expect(resignRatingChange("friendly", current, 1500)).toBe(change);
    expect(resignRatingChange("custom", current, 1500)).toBeUndefined();
  });
  it("loses less against a weaker bot", () => {
    const weak = resignRatingChange("ladder", settled, 800)!;
    const strong = resignRatingChange("ladder", settled, 1200)!;
    expect(weak).toBeLessThan(strong);
    expect(strong).toBeLessThan(0);
  });
  it("never shows more than the per-game cap", () => {
    expect(resignRatingChange("ladder", current, 1500)).toBe(-PLAY_MAX_CHANGE);
  });
  it("costs a new 800 player at most 40 points against Pip (600)", () => {
    const seed = buildSeedEvent(
      { rating: 800, origin: "default" },
      "2026-12-15T00:00:00.000Z"
    );
    const start = playRating([{ id: "play-seed", data: seed }]);
    const change = resignRatingChange(
      "ladder",
      start,
      600,
      "2026-12-15T00:05:00.000Z"
    )!;
    // Before the softening this was about -252 (800 to 548).
    expect(change).toBe(-40);
    expect(resignRatingLine(change, "ladder")).toBe(
      "You'd lose about 40 points."
    );
  });
  it("words the line", () => {
    expect(resignRatingLine(-250, "ladder")).toBe(
      "You'd lose about 250 points."
    );
    expect(resignRatingLine(-1, "ladder")).toBe("You'd lose about 1 point.");
    expect(resignRatingLine(undefined, "custom")).toBe("Not rated.");
  });
});
