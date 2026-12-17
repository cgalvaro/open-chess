import { describe, expect, it } from "vitest";
import { moveCounts, playedLikeText } from "./playedLike";

describe("playedLikeText", () => {
  it("hides the number for short games", () => {
    expect(playedLikeText(4, 2082)).toBe("Too short to estimate");
    expect(playedLikeText(9, 1500)).toBe("Too short to estimate");
  });
  it("shows it from 10 moves", () => {
    expect(playedLikeText(10, 1499.6)).toBe("Played like 1500");
  });
  it("handles a missing estimate", () => {
    expect(playedLikeText(30, undefined)).toBe("Rating not estimated");
  });
});

describe("moveCounts", () => {
  it("splits plies between the colours", () => {
    expect(moveCounts(8)).toEqual({ white: 4, black: 3 });
    expect(moveCounts(1)).toEqual({ white: 0, black: 0 });
    expect(moveCounts(0)).toEqual({ white: 0, black: 0 });
  });
});
