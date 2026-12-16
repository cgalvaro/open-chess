import { describe, expect, it } from "vitest";
import {
  explorerHref,
  extendPath,
  formatMovesParam,
  movesBackToKnown,
  parseMovesParam,
  pgnFromPath,
  plyOfFen,
  replayPath,
} from "./path";

describe("parseMovesParam", () => {
  it("reads commas, spaces and move numbers", () => {
    expect(parseMovesParam("e4,e5,Nf3")).toEqual(["e4", "e5", "Nf3"]);
    expect(parseMovesParam("1.e4 e5 2.Nf3 Nc6")).toEqual([
      "e4",
      "e5",
      "Nf3",
      "Nc6",
    ]);
    expect(parseMovesParam("1.e4 1...c5")).toEqual(["e4", "c5"]);
  });
  it("drops check marks and result tokens", () => {
    expect(parseMovesParam("e4,Bb5+,Qxf7#,1-0")).toEqual(["e4", "Bb5", "Qxf7"]);
  });
  it("handles missing values and arrays", () => {
    expect(parseMovesParam(undefined)).toEqual([]);
    expect(parseMovesParam("")).toEqual([]);
    expect(parseMovesParam(["e4", "e5"])).toEqual(["e4", "e5"]);
  });
});

describe("formatMovesParam", () => {
  it("joins bare moves with commas", () => {
    expect(formatMovesParam(["e4", "e5", "Bb5+"])).toBe("e4,e5,Bb5");
  });
  it("round trips with parse", () => {
    const sans = ["e4", "e5", "Nf3", "O-O"];
    expect(parseMovesParam(formatMovesParam(sans))).toEqual(sans);
  });
});

describe("explorerHref", () => {
  it("links to the bare page for an empty path", () => {
    expect(explorerHref([])).toBe("/explorer");
    expect(explorerHref(["e4", "c6"])).toBe("/explorer?moves=e4,c6");
  });
});

describe("replayPath", () => {
  it("returns one FEN more than moves", () => {
    const replay = replayPath(["e4", "e5", "Nf3"]);
    expect(replay.sans).toEqual(["e4", "e5", "Nf3"]);
    expect(replay.fens).toHaveLength(4);
    expect(replay.rejectedAt).toBeUndefined();
  });
  it("adds check marks from the rules", () => {
    expect(
      replayPath(["e4", "e5", "Bc4", "Nc6", "Qh5", "Nf6", "Qxf7"]).sans.at(-1)
    ).toBe("Qxf7#");
  });
  it("stops at the first illegal move", () => {
    const replay = replayPath(["e4", "e5", "Ke7", "Nf3"]);
    expect(replay.sans).toEqual(["e4", "e5"]);
    expect(replay.rejectedAt).toBe(2);
  });
});

describe("pgnFromPath and extendPath", () => {
  it("makes a PGN", () => {
    expect(pgnFromPath(["e4", "e5"])).toContain("1. e4 e5");
  });
  it("extends only with legal moves", () => {
    expect(extendPath(["e4"], "e5")).toEqual(["e4", "e5"]);
    expect(extendPath(["e4"], "e4")).toBeUndefined();
  });
});

describe("movesBackToKnown", () => {
  it("counts back to the last known position", async () => {
    const known = new Set([0, 1, 2, 3]);
    expect(await movesBackToKnown(6, async (i) => known.has(i))).toBe(3);
    expect(await movesBackToKnown(3, async (i) => known.has(i))).toBe(0);
  });
  it("gives undefined when nothing is known", async () => {
    expect(await movesBackToKnown(2, async () => false)).toBeUndefined();
  });
});

describe("plyOfFen", () => {
  it("counts plies from the counters", () => {
    expect(
      plyOfFen("rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1")
    ).toBe(0);
    expect(
      plyOfFen("rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1")
    ).toBe(1);
    expect(
      plyOfFen(
        "r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3"
      )
    ).toBe(4);
  });
  it("copes with a FEN without counters", () => {
    expect(plyOfFen("8/8/8/8/8/8/8/K6k b - -")).toBe(1);
  });
});
