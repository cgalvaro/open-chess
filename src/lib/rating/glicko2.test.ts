import { describe, expect, it } from "vitest";
import {
  DEFAULT_RATING,
  expectedScore,
  inflateDeviation,
  rateGame,
  updateRating,
} from "./glicko2";

describe("Glicko-2 reference example (Glickman, glicko2.pdf)", () => {
  // Player 1500 / 200 / 0.06, tau 0.5, three games in one period.
  const player = { rating: 1500, deviation: 200, volatility: 0.06 };
  const results = [
    { opponent: { rating: 1400, deviation: 30 }, score: 1 as const },
    { opponent: { rating: 1550, deviation: 100 }, score: 0 as const },
    { opponent: { rating: 1700, deviation: 300 }, score: 0 as const },
  ];

  it("matches the published new rating, deviation and volatility", () => {
    const next = updateRating(player, results, { tau: 0.5 });
    // The paper prints 1464.06, 151.52 and 0.05999. It rounds intermediate
    // values (mu' = -0.2069); without rounding the rating is 1464.0507,
    // which other reference implementations also report.
    expect(next.rating).toBeCloseTo(1464.06, 1);
    expect(next.rating).toBeCloseTo(1464.0507, 3);
    expect(next.deviation).toBeCloseTo(151.52, 1);
    expect(next.volatility).toBeCloseTo(0.059996, 6);
  });

  it("does not depend on the order of results within a period", () => {
    const a = updateRating(player, results);
    const b = updateRating(player, [...results].reverse());
    expect(a.rating).toBeCloseTo(b.rating, 9);
    expect(a.deviation).toBeCloseTo(b.deviation, 9);
  });
});

describe("single results", () => {
  const fresh = { ...DEFAULT_RATING };
  const equal = { rating: 1500, deviation: 350 };

  it("matches the standard values for a new player beating a new player", () => {
    // Independent calculators give 1662.3 / 290.3 for this case.
    const win = rateGame(fresh, equal, 1);
    expect(win.rating).toBeCloseTo(1662.3, 0);
    expect(win.deviation).toBeCloseTo(290.3, 0);
  });

  it("is symmetric for a win and a loss between equals", () => {
    const win = rateGame(fresh, equal, 1);
    const loss = rateGame(fresh, equal, 0);
    expect(win.rating - 1500).toBeCloseTo(1500 - loss.rating, 6);
    expect(win.deviation).toBeCloseTo(loss.deviation, 6);
  });

  it("leaves the rating unchanged for a draw between equals", () => {
    const draw = rateGame(fresh, equal, 0.5);
    expect(draw.rating).toBeCloseTo(1500, 6);
    expect(draw.deviation).toBeLessThan(350);
  });

  it("moves less against an uncertain opponent and for an established player", () => {
    const established = { rating: 1500, deviation: 60, volatility: 0.06 };
    const vsSure = rateGame(fresh, { rating: 1500, deviation: 30 }, 1);
    const vsUnsure = rateGame(fresh, { rating: 1500, deviation: 350 }, 1);
    expect(vsSure.rating).toBeGreaterThan(vsUnsure.rating);
    expect(rateGame(established, equal, 1).rating - 1500).toBeLessThan(
      vsUnsure.rating - 1500
    );
  });

  it("rewards an upset more than an expected win", () => {
    const p = { rating: 1500, deviation: 80, volatility: 0.06 };
    const upset = rateGame(p, { rating: 1900, deviation: 50 }, 1);
    const expectedWin = rateGame(p, { rating: 1100, deviation: 50 }, 1);
    expect(upset.rating - 1500).toBeGreaterThan(expectedWin.rating - 1500);
    expect(expectedWin.rating).toBeGreaterThan(1500);
  });

  it("keeps the deviation within bounds", () => {
    let p = { ...DEFAULT_RATING };
    for (let i = 0; i < 300; i++)
      p = rateGame(p, { rating: 1500, deviation: 30 }, 0.5);
    expect(p.deviation).toBeGreaterThanOrEqual(30);
    const huge = inflateDeviation({ ...p, deviation: 340 }, 1000);
    expect(huge.deviation).toBe(350);
  });
});

describe("helpers", () => {
  it("computes the expected score", () => {
    expect(
      expectedScore(DEFAULT_RATING, { rating: 1500, deviation: 0 })
    ).toBeCloseTo(0.5);
    expect(
      expectedScore(DEFAULT_RATING, { rating: 1100, deviation: 0 })
    ).toBeGreaterThan(0.9);
  });

  it("inflates the deviation with no games (step 6)", () => {
    const p = { rating: 1500, deviation: 50, volatility: 0.06 };
    const one = updateRating(p, []);
    // phi* = sqrt(phi^2 + sigma^2)
    const phi = 50 / 173.7178;
    expect(one.deviation).toBeCloseTo(
      Math.sqrt(phi * phi + 0.0036) * 173.7178,
      6
    );
    expect(one.rating).toBe(1500);
    expect(inflateDeviation(p, 0).deviation).toBe(50);
  });
});
