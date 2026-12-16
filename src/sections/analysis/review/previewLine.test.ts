import { describe, expect, it } from "vitest";
import { buildPreviewLine, firstMoveOnly, previewBoard } from "./previewLine";

const START = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";

describe("buildPreviewLine", () => {
  it("plays the PV as SAN", () => {
    const line = buildPreviewLine(START, ["e2e4", "e7e5", "g1f3"]);
    expect(line?.sans).toEqual(["e4", "e5", "Nf3"]);
    expect(line?.startPly).toBe(0);
  });

  it("caps the length", () => {
    const pv = ["e2e4", "e7e5", "g1f3", "b8c6", "f1b5", "a7a6", "b5a4"];
    expect(buildPreviewLine(START, pv, undefined, 4)?.ucis).toHaveLength(4);
  });

  it("stops at an illegal move and returns nothing when none is legal", () => {
    expect(buildPreviewLine(START, ["e2e4", "e2e4", "d7d5"])?.ucis).toEqual([
      "e2e4",
    ]);
    expect(buildPreviewLine(START, ["e7e5"])).toBeUndefined();
    expect(buildPreviewLine("nonsense", ["e2e4"])).toBeUndefined();
  });

  it("falls back to the best move when the PV disagrees or is empty", () => {
    expect(buildPreviewLine(START, [], "d2d4")?.sans).toEqual(["d4"]);
    expect(buildPreviewLine(START, ["e2e4"], "d2d4")?.sans).toEqual(["d4"]);
  });

  it("numbers Black's first move from the FEN", () => {
    const fen = "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1";
    expect(buildPreviewLine(fen, ["e7e5"])?.startPly).toBe(1);
  });
});

describe("previewBoard", () => {
  it("rebuilds the position after n moves", () => {
    const line = buildPreviewLine(START, ["e2e4", "e7e5"])!;
    expect(previewBoard(line, 0).fen()).toBe(START);
    expect(previewBoard(line, 2).history()).toEqual(["e4", "e5"]);
  });
});

describe("firstMoveOnly", () => {
  it("keeps just the first move and the start", () => {
    const line = buildPreviewLine(START, ["e2e4", "e7e5", "g1f3"])!;
    const one = firstMoveOnly(line);
    expect(one.ucis).toEqual(["e2e4"]);
    expect(one.sans).toEqual(["e4"]);
    expect(one.baseFen).toBe(START);
    expect(line.ucis).toHaveLength(3);
  });
});
