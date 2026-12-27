import { describe, expect, it } from "vitest";
import { EngineName, MoveClassification } from "@/types/enums";
import type { GameEval, PositionEval } from "@/types/eval";
import {
  buildGameFacts,
  clockBand,
  clockSeconds,
  phaseOf,
  type InsightGame,
} from "./facts";
import { buildProfile } from "./profile";

const pos = (
  cp: number,
  pv = "",
  moveClassification?: MoveClassification
): PositionEval => ({
  lines: [{ cp, pv: pv.split(" ").filter(Boolean), depth: 14, multiPv: 1 }],
  ...(moveClassification ? { moveClassification } : {}),
});

const review = (positions: PositionEval[]): GameEval => ({
  positions,
  accuracy: { white: 71, black: 88 },
  settings: {
    engine: Object.values(EngineName)[0],
    depth: 14,
    multiPv: 1,
    date: "2026-12-01",
  },
});

// 1.e4 e5 2.Qh5 Nc6 3.Qxe5+ gives the queen for a pawn.
const game = (id: number, over: Partial<InsightGame> = {}): InsightGame => ({
  id,
  pgn: "1. e4 {[%clk 0:03:00]} e5 {[%clk 0:03:00]} 2. Qh5 {[%clk 0:00:15]} Nc6 {[%clk 0:02:58]} 3. Qxe5+ {[%clk 0:00:14]} Nxe5 {[%clk 0:02:55]} 0-1",
  side: "w",
  opponent: "Mila",
  outcome: "loss",
  opening: "King's Pawn Game: Wayward Queen Attack",
  playedAt: id,
  eval: review([
    pos(20),
    pos(20),
    pos(20),
    pos(0),
    pos(0, "f1c4 g7g6"),
    pos(-900, "c6e5 d2d4 e5c6", MoveClassification.Blunder),
    pos(-900),
  ]),
  ...over,
});

describe("clocks and phases", () => {
  it("reads clock comments", () => {
    expect(clockSeconds("[%clk 1:02:03.5]")).toBe(3723.5);
    expect(clockSeconds("a plain comment")).toBeUndefined();
  });

  it("splits the clock into bands", () => {
    expect(clockBand(100, 180)).toBe("plenty");
    expect(clockBand(60, 180)).toBe("some");
    expect(clockBand(15, 180)).toBe("low");
  });

  it("tells an endgame by the pieces left", () => {
    expect(phaseOf("4k3/8/8/8/8/8/8/R3K3 w - - 0 1", 10)).toBe("endgame");
  });
});

describe("buildGameFacts", () => {
  it("explains the owner's errors and files them by phase and clock", () => {
    const facts = buildGameFacts(game(1))!;
    expect(facts.errors).toHaveLength(1);
    const [error] = facts.errors;
    expect(error.san).toBe("Qxe5+");
    expect(error.reason.kind).toBe("movedIntoDanger");
    expect(error.phase).toBe("opening");
    expect(error.band).toBe("low");
    expect(facts.clock?.low.errors).toBe(1);
    expect(facts.phases.opening.moves).toBe(3);
    expect(facts.accuracy).toBe(71);
  });

  it("leaves the other side's errors out", () => {
    expect(buildGameFacts(game(1, { side: "b" }))?.errors).toEqual([]);
  });

  it("refuses a review that does not match the moves", () => {
    expect(
      buildGameFacts(game(1, { eval: review([pos(0), pos(0)]) }))
    ).toBeUndefined();
  });

  it("has no clock without clock times", () => {
    const pgn = "1. e4 e5 2. Qh5 Nc6 3. Qxe5+ Nxe5 0-1";
    expect(buildGameFacts(game(1, { pgn }))?.clock).toBeUndefined();
  });
});

describe("buildProfile", () => {
  const facts = (n: number) =>
    Array.from({ length: n }, (_, i) => buildGameFacts(game(i + 1))!);

  it("asks for enough errors before it names a focus", () => {
    expect(buildProfile(facts(2)).focus).toEqual([]);
    const [focus] = buildProfile(facts(3)).focus;
    expect(focus).toMatchObject({
      id: "hanging",
      count: 3,
      games: 3,
      share: 1,
      theme: "hangingPiece",
    });
    expect(focus.examples).toHaveLength(3);
  });

  it("adds up openings by family, squares and lost positions", () => {
    const p = buildProfile(facts(3));
    expect(p.openings).toEqual([
      { name: "King's Pawn Game", side: "w", games: 3, score: 0, accuracy: 71 },
    ]);
    expect(p.squares[4 + 8 * 4]).toBeGreaterThan(0);
    expect(p.losing).toEqual({ games: 3, saved: 0 });
    expect(p.winning.games).toBe(0);
  });

  it("is empty without games", () => {
    expect(buildProfile([])).toMatchObject({ games: 0, habits: [], focus: [] });
  });
});
