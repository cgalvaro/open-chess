import { describe, expect, it } from "vitest";
import { DEFAULT_RATING } from "@/lib/rating";
import { resignRatingChange, resignRatingLine } from "./resignPreview";

const current = { ...DEFAULT_RATING, games: 0, provisional: true };

describe("resign preview", () => {
  it("is a loss for rated modes and nothing for custom games", () => {
    const change = resignRatingChange("ladder", current, 1500);
    expect(change).toBeLessThan(0);
    expect(resignRatingChange("friendly", current, 1500)).toBe(change);
    expect(resignRatingChange("custom", current, 1500)).toBeUndefined();
  });
  it("loses less against a weaker bot", () => {
    const weak = resignRatingChange("ladder", current, 800)!;
    const strong = resignRatingChange("ladder", current, 1500)!;
    expect(weak).toBeLessThan(strong);
  });
  it("words the line", () => {
    expect(resignRatingLine(-250, "ladder")).toBe(
      "You'd lose about 250 points."
    );
    expect(resignRatingLine(-1, "ladder")).toBe("You'd lose about 1 point.");
    expect(resignRatingLine(undefined, "custom")).toBe("Not rated.");
  });
});
