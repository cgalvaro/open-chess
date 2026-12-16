import { describe, expect, it } from "vitest";
import type { PositionEval } from "@/types/eval";
import { computeEstimatedElo } from "./estimateElo";

// Fitted on chess.com rapid games (docs/BOTS.md, "Chess.com scale").
const K = -0.0183;
const elo = (cpl: number) => 3100 * Math.exp(K * cpl);

const at = (cp: number): PositionEval => ({
  lines: [{ pv: [], cp, depth: 1, multiPv: 1 }],
});
const mate = (m: number): PositionEval => ({
  lines: [{ pv: [], mate: m, depth: 1, multiPv: 1 }],
});

describe("computeEstimatedElo", () => {
  it("returns undefined below two positions", () => {
    expect(computeEstimatedElo([])).toBeUndefined();
    expect(computeEstimatedElo([at(0)], 1500, 1500)).toBeUndefined();
  });

  it("uses 3100 x e^(-0.0183 cpl) without ratings", () => {
    // White loses 100, Black loses 50.
    const result = computeEstimatedElo([
      at(0),
      at(-100),
      at(-50),
      at(-50),
      at(-50),
    ]);
    expect(result).toEqual({
      white: elo(50),
      black: elo(25),
    });
    expect(Object.keys(result!)).toEqual(["white", "black"]);
  });

  it("gives NaN to Black with a single move", () => {
    const result = computeEstimatedElo([at(0), at(0)])!;
    expect(result.white).toBe(3100);
    expect(result.black).toBeNaN();
  });

  it("caps each loss at 1000 and treats mates as +-1000", () => {
    const result = computeEstimatedElo([mate(3), mate(-2), at(0)])!;
    // White loses min(2000, 1000); Black's move gains for White, so it loses 2000 capped too.
    expect(result.white).toBe(elo(1000));
    expect(result.black).toBe(elo(1000));
  });

  it("gives NaN for mate 0 and throws without a score", () => {
    expect(computeEstimatedElo([mate(0), at(0)])!.white).toBeNaN();
    expect(() =>
      computeEstimatedElo([
        { lines: [{ pv: [], depth: 1, multiPv: 1 }] },
        at(0),
      ])
    ).toThrow("No cp or mate in line");
  });

  it("treats a rating of 0 as no rating, without the opponent's fallback", () => {
    const positions = [at(0), at(-40), at(-40)];
    const result = computeEstimatedElo(positions, 0, 2000)!;
    expect(result.white).toBe(elo(40));
    expect(result.black).not.toBe(3100);
  });

  it("falls back to the opponent's rating when one is missing", () => {
    const positions = [at(0), at(-40), at(-40)];
    expect(computeEstimatedElo(positions, 1500)).toEqual(
      computeEstimatedElo(positions, 1500, 1500)
    );
    expect(computeEstimatedElo(positions, undefined, 900)).toEqual(
      computeEstimatedElo(positions, 900, 900)
    );
  });

  it("adjusts a rating by the deviation from the expected cpl", () => {
    const r = 1500;
    const expected = Math.log(r / 3100) / K;
    const result = computeEstimatedElo([at(0), at(-100), at(-100)], r, r)!;
    expect(result.white).toBeCloseTo(
      r * Math.exp((K / 2) * (100 - expected)),
      9
    );
    expect(result.black).toBeCloseTo(
      r / Math.exp((K / 2) * -(0 - expected)),
      9
    );
  });

  it("reads a typical club game on the chess.com scale", () => {
    // About 66 cpl was the median of chess.com rapid players rated about 930.
    expect(elo(66)).toBeGreaterThan(850);
    expect(elo(66)).toBeLessThan(1000);
    // With a known rating, a game at the expected cpl gives that rating back.
    const expected = Math.log(930 / 3100) / K;
    const back = computeEstimatedElo(
      [at(0), at(-expected), at(-expected)],
      930,
      930
    )!;
    expect(back.white).toBeCloseTo(930, 6);
    // 20 cpl worse than expected costs about 17% at half the cpl slope.
    const worse = computeEstimatedElo(
      [at(0), at(-expected - 20), at(-expected - 20)],
      930,
      930
    )!;
    expect(worse.white).toBeCloseTo(930 * Math.exp((K / 2) * 20), 6);
  });

  it("caps a rating above 3100 in the expected cpl", () => {
    // Expected cpl at the cap is 0, so a loss of 50 deviates by 50 from 4000.
    const result = computeEstimatedElo([at(0), at(-50), at(-50)], 4000, 4000)!;
    expect(result.white).toBeCloseTo(4000 * Math.exp((K / 2) * 50), 9);
    // Black loses 0: deviation exactly 0, so the cpl-only formula applies.
    expect(result.black).toBe(3100);
  });
});
