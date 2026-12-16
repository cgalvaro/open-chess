import { describe, expect, it } from "vitest";
import type { PositionEval } from "@/types/eval";
import { getStandardDeviation } from "@/lib/math";
import { computeAccuracy, volatilityWeights } from "./accuracy";
import { getLineWinPercentage } from "./winPercentage";

const at = (cp: number): PositionEval => ({
  lines: [{ pv: [], cp, depth: 1, multiPv: 1 }],
});
const mated = (mate: number): PositionEval => ({
  lines: [{ pv: [], mate, depth: 1, multiPv: 1 }],
});
const win = (cp: number) =>
  getLineWinPercentage({ pv: [], cp, depth: 1, multiPv: 1 });

const moveAcc = (loss: number) =>
  Math.min(
    100,
    Math.max(
      0,
      103.1668100711649 * Math.exp(-0.04354415386753951 * loss) -
        3.166924740191411 +
        1
    )
  );

describe("computeAccuracy", () => {
  it("gives NaN to both players without moves", () => {
    const result = computeAccuracy([at(0)]);
    expect(result.white).toBeNaN();
    expect(result.black).toBeNaN();
  });

  it("gives 100 for a lossless single move and NaN to the other side", () => {
    const result = computeAccuracy([at(0), at(30)]);
    expect(result.white).toBe(100);
    expect(result.black).toBeNaN();
    expect(Object.keys(result)).toEqual(["white", "black"]);
  });

  it("computes a two-move game by hand", () => {
    // White loses 0 -> -100, Black then loses -100 -> +50 (from Black's side).
    const wins = [win(0), win(-100), win(50)];
    const whiteAcc = moveAcc(wins[0] - wins[1]);
    const blackAcc = moveAcc(wins[2] - wins[1]);
    // n = 3: window 2, half 1; each player has a single move, so the weight
    // cancels in the weighted mean.
    const expected = (acc: number) => (acc + 1 / (1 / Math.max(acc, 10))) / 2;
    const result = computeAccuracy([at(0), at(-100), at(50)]);
    expect(result.white).toBeCloseTo(expected(whiteAcc), 12);
    expect(result.black).toBeCloseTo(expected(blackAcc), 12);
  });

  it("gives 5 to a player whose every move scores 0", () => {
    // Black's move goes from Black winning (mate for Black) to White mating.
    const result = computeAccuracy([mated(-1), mated(-1), mated(1)]);
    expect(result.white).toBe(100);
    expect(result.black).toBe(5);
  });

  it("splits moves by index parity, not by the side to move", () => {
    const a = computeAccuracy([at(0), at(-200), at(-200)]);
    expect(a.white).toBeLessThan(100);
    expect(a.black).toBe(100);
  });

  it.each([2, 10, 11, 25, 80])(
    "gives 100 to every move of a flat game, n = %d",
    (n) => {
      const flat = Array.from({ length: n }, () => at(0));
      const result = computeAccuracy(flat);
      expect(result.white).toBeCloseTo(100, 12);
      if (n > 2) expect(result.black).toBeCloseTo(100, 12);
    }
  );

  it("weights volatile moves more (n = 11, window 2)", () => {
    // White loses 10 % on move 0 in a calm stretch, then 10 % on move 2 next
    // to a big swing; the swing raises the second move's weight.
    const positions = [
      at(0),
      at(-50),
      at(-50),
      at(-100),
      at(800),
      at(800),
      at(800),
      at(800),
      at(800),
      at(800),
      at(800),
    ];
    const result = computeAccuracy(positions);
    expect(result.white).toBeGreaterThan(0);
    expect(result.white).toBeLessThan(100);
  });

  it("throws when a position has no lines", () => {
    expect(() => computeAccuracy([at(0), { lines: [] }])).toThrow(TypeError);
  });
});

describe("volatilityWeights", () => {
  const series = (n: number) =>
    Array.from({ length: n }, (_, i) => ((i * i * 7) % 41) / 2);
  const weightOf = (values: number[]) =>
    Math.min(12, Math.max(0.5, getStandardDeviation(values)));

  // [n, window size, half size]; windows written out from the rule.
  it.each([
    [2, 2, 1],
    [10, 2, 1],
    [11, 2, 1],
    [25, 3, 2],
    [80, 8, 4],
  ])("uses the window rule for n = %d (size %d, half %d)", (n, size, half) => {
    const wins = series(n);
    const weights = volatilityWeights(wins);
    expect(weights).toHaveLength(n - 1);
    weights.forEach((weight, move) => {
      const j = move + 1;
      let window: number[];
      if (j < half) window = wins.slice(0, size);
      else if (j + half > n) window = wins.slice(n - size);
      else window = wins.slice(j - half, j + half);
      expect(weight).toBe(weightOf(window));
    });
  });

  it("takes 2h values in the middle, w + 1 for an odd window (n = 25)", () => {
    const wins = series(25);
    // Move 10 reaches position 11: values 9, 10, 11, 12.
    expect(volatilityWeights(wins)[10]).toBe(weightOf(wins.slice(9, 13)));
    // Move 0 reaches position 1: 1 - 2 < 0, so the first 3 values.
    expect(volatilityWeights(wins)[0]).toBe(weightOf(wins.slice(0, 3)));
    // Move 23 reaches position 24: 24 + 2 > 25, so the last 3 values.
    expect(volatilityWeights(wins)[23]).toBe(weightOf(wins.slice(22)));
    // Move 22 reaches position 23: 23 + 2 = 25 is not beyond, so 21..24.
    expect(volatilityWeights(wins)[22]).toBe(weightOf(wins.slice(21, 25)));
  });

  it("clamps the deviation to [0.5, 12]", () => {
    expect(volatilityWeights([50, 50, 50])).toEqual([0.5, 0.5]);
    expect(volatilityWeights([0, 100, 0])).toEqual([12, 12]);
  });
});
