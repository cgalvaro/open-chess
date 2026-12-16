import { describe, expect, it } from "vitest";
import { sideForMove, splitMoveText } from "./textMoves";

const START = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
// After 1.e4 e5 2.Nf3, Black to move.
const AFTER_NF3 =
  "rnbqkbnr/pppp1ppp/8/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R b KQkq - 1 2";

describe("splitMoveText", () => {
  it("keeps plain text as one segment", () => {
    expect(splitMoveText("Put a pawn on e4.")).toEqual([
      { kind: "text", text: "Put a pawn on e4." },
    ]);
  });

  it("finds piece moves and keeps the punctuation around them", () => {
    const s = splitMoveText("Develop with Nf3, then Bc4.", { fen: START });
    expect(s).toEqual([
      { kind: "text", text: "Develop with " },
      { kind: "move", san: "Nf3", side: "w" },
      { kind: "text", text: ", then " },
      { kind: "move", san: "Bc4", side: "w" },
      { kind: "text", text: "." },
    ]);
  });

  it("reads numbered moves, pawn moves included, and their side", () => {
    const s = splitMoveText("After 1.e4 e5 2.Nf3 the reply 2...Nc6 defends.");
    const moves = s.filter((x) => x.kind === "move");
    expect(moves).toEqual([
      { kind: "move", san: "e4", side: "w", number: "1." },
      { kind: "move", san: "Nf3", side: "w", number: "2." },
      { kind: "move", san: "Nc6", side: "b", number: "2..." },
    ]);
  });

  it("handles captures, checks and promotions", () => {
    const s = splitMoveText("Qxf7# ends it, and 40.e8=Q+ too.");
    expect(
      s.filter((x) => x.kind === "move").map((x) => x.kind === "move" && x.san)
    ).toEqual(["Qxf7#", "e8=Q+"]);
  });

  it("does not take words or castling for moves", () => {
    const s = splitMoveText("Be careful: O-O is safe, and Kings matter.");
    expect(s).toHaveLength(1);
  });

  it("picks the side from the position", () => {
    // Nc6 is Black's move in this position; Nc3 is White's (not to move).
    expect(sideForMove("Nc6", AFTER_NF3, "w")).toBe("b");
    expect(sideForMove("Nc3", AFTER_NF3, "b")).toBe("w");
    // Not legal for either side: the fallback.
    expect(sideForMove("Nd5", AFTER_NF3, "w")).toBe("w");
    expect(sideForMove("Nd5", undefined, "b")).toBe("b");
  });

  it("uses a side named in the sentence when there is no position", () => {
    const s = splitMoveText(
      "When White attacks f7 with Ng5, block. Then play Na5.",
      { fallback: "b" }
    );
    const moves = s.filter((x) => x.kind === "move");
    expect(moves.map((m) => m.kind === "move" && m.side)).toEqual(["w", "b"]);
  });
});
