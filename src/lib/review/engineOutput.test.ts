import { describe, expect, it } from "vitest";
import type { LineEval } from "@/types/eval";
import {
  getResultProperty,
  parseEvaluationResults,
  sortLines,
} from "./engineOutput";

const START = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
const AFTER_E4 = "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1";

describe("getResultProperty", () => {
  it.each([
    ["info depth 12 score cp 31", "depth", "12"],
    ["info depth 12 score cp 31", "cp", "31"],
    ["info depth 12 score cp 31", "mate", undefined],
    ["bestmove e2e4 ponder e7e5", "bestmove", "e2e4"],
    ["bestmove e2e4 ponder e7e5", "ponder", "e7e5"],
    ["bestmove", "bestmove", undefined],
    ["", "depth", undefined],
    ["info depth 12 multipv 2 score cp -15 pv e2e4", "multipv", "2"],
    ["info depth 12 score cp", "cp", undefined],
    ["info seldepth 20 score cp 1", "depth", undefined],
  ])("%j %s gives %s", (text, property, expected) => {
    expect(getResultProperty(text, property)).toBe(expected);
  });
});

describe("sortLines", () => {
  const l = (cp: number | null, mate: number | null): LineEval => ({
    pv: [],
    ...(cp === null ? {} : { cp }),
    ...(mate === null ? {} : { mate }),
    depth: 1,
    multiPv: 1,
  });
  it.each([
    [10, null, 20, null, 10],
    [20, null, 10, null, -10],
    [7, null, 7, null, 0],
    [0, null, -1, null, -1],
    [null, 2, null, 5, -3],
    [null, -2, null, 3, 1],
    [null, 3, null, -2, -1],
    [null, -4, null, -1, -3],
    [null, 1, null, 1, 0],
    [null, 3, 5, null, -3],
    [null, -3, 5, null, 3],
    [5, null, null, -3, -3],
    [5, null, null, 3, 3],
  ])("(%s, %s) vs (%s, %s) gives %d", (aCp, aMate, bCp, bMate, expected) => {
    expect(sortLines(l(aCp, aMate), l(bCp, bMate))).toBe(expected);
  });

  it("treats a missing cp as 0", () => {
    expect(sortLines(l(null, null), l(30, null))).toBe(30);
  });
});

describe("parseEvaluationResults", () => {
  it("keeps the deepest line per multipv, sorts, and reads bestmove", () => {
    const result = parseEvaluationResults(
      [
        "info depth 10 seldepth 12 multipv 1 score cp 25 nodes 100 pv e2e4 e7e5",
        "info depth 12 seldepth 14 multipv 1 score cp 31 nodes 200 pv d2d4 d7d5",
        "info depth 11 seldepth 14 multipv 1 score cp 99 nodes 300 pv c2c4",
        "info depth 12 multipv 2 score cp 20 pv g1f3 g8f6",
        "info depth 12 multipv 3 score mate 3 pv d1h5 g7g6 h5f7",
        "bestmove d2d4 ponder d7d5",
      ],
      START
    );
    expect(JSON.stringify(result)).toBe(
      JSON.stringify({
        lines: [
          { pv: ["d1h5", "g7g6", "h5f7"], mate: 3, depth: 12, multiPv: 3 },
          { pv: ["d2d4", "d7d5"], cp: 31, depth: 12, multiPv: 1 },
          { pv: ["g1f3", "g8f6"], cp: 20, depth: 12, multiPv: 2 },
        ],
        bestMove: "d2d4",
      })
    );
    expect(Object.keys(result.lines[0])).toEqual([
      "pv",
      "cp",
      "mate",
      "depth",
      "multiPv",
    ]);
  });

  it("lets an equal depth replace the stored line", () => {
    const result = parseEvaluationResults(
      [
        "info depth 12 multipv 1 score cp 10 pv e2e4",
        "info depth 12 multipv 1 score cp 15 pv d2d4",
      ],
      START
    );
    expect(result.lines).toHaveLength(1);
    expect(result.lines[0].pv).toEqual(["d2d4"]);
    expect(result.lines[0].cp).toBe(15);
  });

  it("keeps ascending multipv for ties", () => {
    const result = parseEvaluationResults(
      [
        "info depth 5 multipv 2 score cp 10 pv d2d4",
        "info depth 5 multipv 1 score cp 10 pv e2e4",
      ],
      START
    );
    expect(result.lines.map((x) => x.multiPv)).toEqual([1, 2]);
  });

  it("sorts on printed scores, then negates for Black to move", () => {
    const result = parseEvaluationResults(
      [
        "info depth 12 multipv 3 score mate -2 pv d8h4",
        "info depth 12 multipv 2 score cp 0 pv c7c5",
        "info depth 12 multipv 1 score cp 40 pv e7e5 g1f3",
        "bestmove e7e5",
      ],
      AFTER_E4
    );
    expect(result.lines.map((x) => [x.cp, x.mate])).toEqual([
      [-40, undefined],
      [0, undefined],
      [undefined, 2],
    ]);
    expect(Object.is(result.lines[1].cp, 0)).toBe(true);
    expect(result.bestMove).toBe("e7e5");
  });

  it("negates mates for Black and keeps cp 0 positive", () => {
    const result = parseEvaluationResults(
      [
        "info depth 14 multipv 1 score mate 4 pv d8h4 g2g3",
        "info depth 14 multipv 2 score cp 0 pv e7e5",
        "info depth 14 multipv 3 score mate -1 pv f7f6",
      ],
      AFTER_E4
    );
    expect(result.lines.map((x) => [x.cp, x.mate])).toEqual([
      [undefined, -4],
      [0, undefined],
      [undefined, 1],
    ]);
    expect(Object.is(result.lines[1].cp, 0)).toBe(true);
    expect("bestMove" in result).toBe(false);
  });

  it("uses bounded scores and ignores lines that are not candidates", () => {
    const result = parseEvaluationResults(
      [
        "info string NNUE evaluation enabled",
        "info depth 13 currmove e2e4 currmovenumber 1",
        "info depth 13 score cp 50 pv e2e4",
        "info depth 13 multipv 1 score cp 70",
        "info depth 13 multipv 1 score cp 70 pv",
        "info multipv 1 score cp 70 pv e2e4",
        "info depth 13 multipv 1 score cp 41 lowerbound pv e2e4",
        "info depth 13 multipv 2 score cp 12 upperbound wdl 1 2 3 pv d2d4",
        "bestmove e2e4",
      ],
      START
    );
    expect(result.lines.map((x) => [x.multiPv, x.cp, x.pv.join(" ")])).toEqual([
      [1, 41, "e2e4"],
      [2, 12, "d2d4"],
    ]);
  });

  it("rewrites king-takes-rook castling in the pv but not in bestmove", () => {
    const result = parseEvaluationResults(
      ["info depth 9 multipv 1 score cp 10 pv e1h1 e8a8 e1g1", "bestmove e1h1"],
      "r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1"
    );
    expect(result.lines[0].pv).toEqual(["e1g1", "e8c8", "e1g1"]);
    expect(result.bestMove).toBe("e1h1");
  });

  it("keeps the last bestmove and the (none) string; no candidates give no lines", () => {
    expect(
      parseEvaluationResults(["bestmove e2e4", "bestmove d2d4"], START)
    ).toEqual({
      lines: [],
      bestMove: "d2d4",
    });
    expect(
      JSON.stringify(
        parseEvaluationResults(
          ["info depth 0 score cp 0", "bestmove (none)"],
          "7k/5Q2/6K1/8/8/8/8/8 b - - 0 1"
        )
      )
    ).toBe('{"lines":[],"bestMove":"(none)"}');
    expect(parseEvaluationResults(["bestmove"], START)).toEqual({ lines: [] });
    expect(parseEvaluationResults([], START)).toEqual({ lines: [] });
  });
});
