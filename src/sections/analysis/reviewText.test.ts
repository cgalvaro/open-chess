import { describe, expect, it } from "vitest";
import { MoveClassification } from "@/types/enums";
import {
  buildReviewHeadline,
  describeSwing,
  reviewHeadlineParts,
  formatEval,
  formatMoveLabel,
  playedMoveQuality,
  reviewActions,
} from "./reviewText";

describe("review text", () => {
  it("labels moves with numbers", () => {
    expect(formatMoveLabel(31, "Qc2")).toBe("16.Qc2");
    expect(formatMoveLabel(32, "Bxe3")).toBe("16…Bxe3");
    expect(formatMoveLabel(1, "e4")).toBe("1.e4");
  });

  it("formats evaluations from White's side", () => {
    expect(formatEval({ cp: 22 })).toBe("+0.22");
    expect(formatEval({ cp: -140 })).toBe("−1.40");
    expect(formatEval({ cp: 0 })).toBe("0.00");
    expect(formatEval({ mate: 3 })).toBe("#3");
    expect(formatEval({ mate: -2 })).toBe("#−2");
    expect(formatEval(undefined)).toBeUndefined();
  });

  it("names the engine's preference for errors", () => {
    expect(
      buildReviewHeadline({
        ply: 31,
        san: "Qc2",
        classification: MoveClassification.Inaccuracy,
        bestSan: "Bxa7",
      })
    ).toBe("16.Qc2 is an inaccuracy: the engine preferred Bxa7.");
    expect(
      buildReviewHeadline({
        ply: 40,
        san: "Rxd3",
        classification: MoveClassification.Blunder,
        bestSan: "Qxd3",
      })
    ).toBe("20…Rxd3 is a blunder: the engine preferred Qxd3.");
  });

  it("keeps good moves short", () => {
    expect(
      buildReviewHeadline({
        ply: 5,
        san: "Bc4",
        classification: MoveClassification.Opening,
        opening: "Italian Game",
      })
    ).toBe("3.Bc4 is a book move, Italian Game.");
    expect(
      buildReviewHeadline({
        ply: 6,
        san: "Nf6",
        classification: MoveClassification.Best,
        bestSan: "Nf6",
      })
    ).toBe("3…Nf6 is the best move.");
  });

  it("explains large swings for the mover", () => {
    expect(describeSwing({ cp: 420 }, { cp: 60 }, true)).toBe(
      "A winning position slips away."
    );
    expect(describeSwing({ cp: -420 }, { cp: -60 }, false)).toBe(
      "A winning position slips away."
    );
    expect(describeSwing({ cp: 20 }, { mate: -3 }, true)).toBe(
      "It allows a forced mate."
    );
    expect(describeSwing({ cp: 30 }, { cp: -10 }, true)).toBeUndefined();
  });

  it("splits the headline for figurine drawing", () => {
    expect(
      reviewHeadlineParts({
        ply: 12,
        san: "Nf6",
        classification: MoveClassification.Inaccuracy,
        bestSan: "Qf6",
      })
    ).toEqual({
      number: "6…",
      san: "Nf6",
      verdict: "is an inaccuracy",
      bestSan: "Qf6",
    });
    expect(
      reviewHeadlineParts({
        ply: 3,
        san: "Nf3",
        classification: MoveClassification.Opening,
        opening: "King's Knight Opening",
      })
    ).toEqual({
      number: "2.",
      san: "Nf3",
      verdict: "is a book move",
      opening: "King's Knight Opening",
    });
  });
});

describe("playedMoveQuality and reviewActions", () => {
  it("gives errors their glyph and word", () => {
    expect(playedMoveQuality(MoveClassification.Mistake)).toEqual({
      glyph: "?",
      word: "a mistake",
      isError: true,
    });
    expect(playedMoveQuality(MoveClassification.Inaccuracy)?.glyph).toBe("?!");
    expect(playedMoveQuality(MoveClassification.Blunder)?.glyph).toBe("??");
  });

  it("never marks a fine move with a question mark", () => {
    for (const c of [
      MoveClassification.Okay,
      MoveClassification.Excellent,
      MoveClassification.Best,
      MoveClassification.Opening,
      MoveClassification.Forced,
      MoveClassification.Perfect,
    ]) {
      const q = playedMoveQuality(c);
      expect(q?.glyph).not.toContain("?");
      expect(q?.isError).toBe(false);
    }
    expect(playedMoveQuality(MoveClassification.Okay)?.word).toBe(
      "a good move"
    );
    expect(playedMoveQuality(undefined)).toBeUndefined();
  });

  it("offers Why only after an error", () => {
    expect(reviewActions(MoveClassification.Blunder, false)).toEqual({
      alternative: "Best",
      why: "Why it's a blunder",
    });
    expect(reviewActions(MoveClassification.Okay, false)).toEqual({
      alternative: "Engine's choice",
    });
    expect(reviewActions(MoveClassification.Excellent, false)).toEqual({
      alternative: "Engine's choice",
    });
    expect(reviewActions(MoveClassification.Best, true)).toEqual({});
  });
});
