import { Chess } from "chess.js";
import { describe, expect, it } from "vitest";
import { MoveClassification } from "@/types/enums";
import type { LineEval, PositionEval } from "@/types/eval";
import { getMovesClassification } from "./classification";

const replay = (fen: string, moves: string[]): string[] => {
  const chess = new Chess(fen);
  const fens = [chess.fen()];
  for (const m of moves) {
    chess.move({ from: m.slice(0, 2), to: m.slice(2, 4), promotion: m[4] });
    fens.push(chess.fen());
  }
  return fens;
};

const line = (
  pv: string[],
  score: { cp?: number; mate?: number },
  multiPv = 1
): LineEval => ({
  pv,
  ...score,
  depth: 14,
  multiPv,
});

const QUIET_W = "4k3/8/8/8/8/8/4P3/4K3 w - - 0 1";
const QUIET_B = "4k3/4p3/8/8/8/8/8/4K3 b - - 0 1";

/** White plays e2e4; `alt` is the second line before the move, if any. */
const white = (
  cp0: number,
  cp1: number,
  alt?: { cp?: number; mate?: number },
  best = "e2e3"
) => {
  const lines = [line(["e2e4"], { cp: cp0 })];
  if (alt) lines.push(line(["e2e3"], alt, 2));
  const positions: PositionEval[] = [
    { bestMove: best, lines },
    {
      bestMove: "e8d7",
      lines: [line(["e8d7"], { cp: cp1 }), line(["e8f7"], { cp: cp1 - 5 }, 2)],
    },
  ];
  return getMovesClassification(positions, ["e2e4"], replay(QUIET_W, ["e2e4"]));
};

/** Black plays e7e5; scores are stored from White's side. */
const black = (
  cp0: number,
  cp1: number,
  alt?: { cp?: number; mate?: number },
  best = "e7e6"
) => {
  const lines = [line(["e7e5"], { cp: cp0 })];
  if (alt) lines.push(line(["e7e6"], alt, 2));
  const positions: PositionEval[] = [
    { bestMove: best, lines },
    {
      bestMove: "e1d2",
      lines: [line(["e1d2"], { cp: cp1 }), line(["e1f2"], { cp: cp1 + 5 }, 2)],
    },
  ];
  return getMovesClassification(positions, ["e7e5"], replay(QUIET_B, ["e7e5"]));
};

const classOf = (out: PositionEval[]) => out[1].moveClassification;

describe("getMovesClassification output", () => {
  it("keeps position 0 and copies the others with two fields added last", () => {
    const positions: PositionEval[] = [
      { bestMove: "e2e3", lines: [line(["e2e4"], { cp: 0 })] },
      { bestMove: "e8d7", lines: [line(["e8d7"], { cp: 0 })] },
    ];
    const snapshot = JSON.stringify(positions);
    const out = getMovesClassification(
      positions,
      ["e2e4"],
      replay(QUIET_W, ["e2e4"])
    );
    expect(out[0]).toBe(positions[0]);
    expect(out[1]).not.toBe(positions[1]);
    expect(Object.keys(out[1])).toEqual([
      "bestMove",
      "lines",
      "opening",
      "moveClassification",
    ]);
    expect(out[1].opening).toBeUndefined();
    expect(JSON.stringify(positions)).toBe(snapshot);
  });

  it("throws when a position has no score", () => {
    const positions: PositionEval[] = [
      { lines: [line(["e2e4"], { cp: 0 })] },
      { lines: [] },
    ];
    expect(() =>
      getMovesClassification(positions, ["e2e4"], replay(QUIET_W, ["e2e4"]))
    ).toThrow();
  });
});

describe("decision table", () => {
  it("row 1: a book position is Opening and sets the current opening", () => {
    const start = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
    const moves = ["e2e4", "e7e5", "h2h3"];
    const fens = replay(start, moves);
    const pos = (cp: number): PositionEval => ({
      bestMove: "zzzz",
      lines: [line(["g1f3"], { cp }), line(["d2d4"], { cp: cp - 10 }, 2)],
    });
    const out = getMovesClassification(
      [pos(30), pos(30), pos(30), pos(30)],
      moves,
      fens
    );
    expect(out[1].moveClassification).toBe(MoveClassification.Opening);
    expect(out[1].opening).toBe("King's Pawn Game");
    expect(out[2].moveClassification).toBe(MoveClassification.Opening);
    const name = out[2].opening;
    expect(name).toBeTruthy();
    // h3 leaves the book: the last opening is carried forward.
    expect(out[3].moveClassification).not.toBe(MoveClassification.Opening);
    expect(out[3].opening).toBe(name);
  });

  it("row 2: one line before the move is Forced", () => {
    expect(classOf(white(0, -500))).toBe(MoveClassification.Forced);
  });

  it("row 3: a sacrifice kept at the same evaluation is Splendid", () => {
    const start = "4k3/8/8/3p4/8/8/8/4K2Q w - - 0 1";
    const fens = replay(start, ["h1e4"]);
    const run = (cp: number, alt: { cp?: number; mate?: number }) =>
      getMovesClassification(
        [
          {
            bestMove: "h1h5",
            lines: [line(["h1e4"], { cp }), line(["h1h5"], alt, 2)],
          },
          {
            bestMove: "d5e4",
            lines: [
              line(["d5e4", "e1e2"], { cp }),
              line(["e8d7"], { cp: cp - 50 }, 2),
            ],
          },
        ],
        ["h1e4"],
        fens
      )[1].moveClassification;
    expect(run(200, { cp: 100 })).toBe(MoveClassification.Splendid);
    // Alternative at 0 %: no Splendid or Perfect.
    expect(run(200, { mate: -4 })).toBe(MoveClassification.Excellent);
    // Losing after the move.
    expect(run(-200, { cp: -300 })).toBe(MoveClassification.Excellent);
  });

  it("row 4: Perfect by only good move and by changed outcome", () => {
    expect(classOf(white(0, 0, { cp: -400 }))).toBe(MoveClassification.Perfect);
    expect(classOf(white(0, 0, { cp: -1000 }))).toBe(
      MoveClassification.Perfect
    );
    expect(classOf(white(-100, 100, { cp: -150 }))).toBe(
      MoveClassification.Perfect
    );
    expect(classOf(black(0, 0, { cp: 400 }))).toBe(MoveClassification.Perfect);
    // Mate for White in Black's alternative: A = 100 is usable and terrible for Black.
    expect(classOf(black(0, 0, { mate: 2 }))).toBe(MoveClassification.Perfect);
  });

  it("row 4: not when losing or when the alternative was crushing", () => {
    expect(classOf(white(-300, -300, { cp: -800 }))).toBe(
      MoveClassification.Excellent
    );
    expect(classOf(white(900, 900, { cp: 1000 }))).toBe(
      MoveClassification.Excellent
    );
  });

  it("row 4: an alternative at 0 % is ignored (kept quirk)", () => {
    expect(classOf(white(0, 0, { mate: -3 }))).toBe(
      MoveClassification.Excellent
    );
    expect(classOf(white(0, 0, { mate: -3 }, "e2e4"))).toBe(
      MoveClassification.Best
    );
    expect(classOf(black(0, 0, { mate: -2 }))).toBe(
      MoveClassification.Excellent
    );
  });

  it("row 4: a simple recapture is not Perfect", () => {
    const start = "4k3/8/8/3p4/4N3/8/4Q3/4K3 b - - 0 1";
    const moves = ["d5e4", "e2e4"];
    const out = getMovesClassification(
      [
        {
          bestMove: "d5e4",
          lines: [line(["d5e4"], { cp: 300 }), line(["e8d7"], { cp: 350 }, 2)],
        },
        {
          bestMove: "e1d2",
          lines: [line(["e2e4"], { cp: 0 }), line(["e1d2"], { cp: -400 }, 2)],
        },
        {
          bestMove: "e8d7",
          lines: [line(["e8d7"], { cp: 0 }), line(["e8f7"], { cp: -10 }, 2)],
        },
      ],
      moves,
      replay(start, moves)
    );
    expect(out[1].moveClassification).toBe(MoveClassification.Perfect);
    expect(out[2].moveClassification).toBe(MoveClassification.Excellent);
  });

  it("row 5: the engine's best move is Best", () => {
    expect(classOf(white(50, 40, { cp: 45 }, "e2e4"))).toBe(
      MoveClassification.Best
    );
  });

  it.each([
    [-21, MoveClassification.Excellent],
    [-22, MoveClassification.Okay],
    [-54, MoveClassification.Okay],
    [-55, MoveClassification.Inaccuracy],
    [-110, MoveClassification.Inaccuracy],
    [-111, MoveClassification.Mistake],
    [-230, MoveClassification.Mistake],
    [-231, MoveClassification.Blunder],
  ])("rows 6 to 10: White to cp %d is %s", (cp, expected) => {
    expect(classOf(white(0, cp, { cp: 5 }))).toBe(expected);
    expect(classOf(black(0, -cp, { cp: -5 }))).toBe(expected);
  });

  it("row 6: a big swing against Black is a Blunder", () => {
    expect(classOf(black(0, 300, { cp: 10 }))).toBe(MoveClassification.Blunder);
  });
});
