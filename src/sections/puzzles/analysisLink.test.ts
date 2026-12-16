import { describe, expect, it } from "vitest";
import { puzzleAnalysisLink } from "./analysisLink";

const START = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";

describe("puzzleAnalysisLink", () => {
  it("opens the position after the opponent's first move", () => {
    const link = puzzleAnalysisLink({ fen: START, moves: ["e2e4", "e7e5"] });
    expect(link.pathname).toBe("/analysis");
    expect(link.query.fen).toBe(
      "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1"
    );
  });

  it("keeps the stored position when the first move is unplayable", () => {
    expect(puzzleAnalysisLink({ fen: START, moves: ["e7e5"] }).query.fen).toBe(
      START
    );
    expect(puzzleAnalysisLink({ fen: START, moves: [] }).query.fen).toBe(START);
  });
});
