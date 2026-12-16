import { describe, expect, it } from "vitest";
import { createRng } from "@/lib/rng";
import { DEFAULT_SAMPLING, filterPolicy, sampleMove } from "./sampling";

const policy = [
  { uci: "a", p: 0.5 },
  { uci: "b", p: 0.3 },
  { uci: "c", p: 0.12 },
  { uci: "d", p: 0.05 },
  { uci: "e", p: 0.015 },
  { uci: "f", p: 0.01 },
  { uci: "g", p: 0.005 },
];

const frequencies = (
  opts: Parameters<typeof sampleMove>[2],
  n = 20000,
  input = policy
) => {
  const rng = createRng(42);
  const counts: Record<string, number> = {};
  for (let i = 0; i < n; i++) {
    const m = sampleMove(input, rng, opts)!;
    counts[m] = (counts[m] ?? 0) + 1;
  }
  return Object.fromEntries(Object.entries(counts).map(([k, v]) => [k, v / n]));
};

describe("filterPolicy", () => {
  it("keeps the nucleus and drops moves under the floor", () => {
    const kept = filterPolicy(policy);
    // a + b + c = 0.92 < 0.95, so d is added (0.97) and the rest are cut.
    expect(kept.map((m) => m.uci)).toEqual(["a", "b", "c", "d"]);
    expect(kept.reduce((s, m) => s + m.p, 0)).toBeCloseTo(1, 9);
  });

  it("always keeps the top move", () => {
    const kept = filterPolicy([{ uci: "x", p: 0.01 }], { minProb: 0.5 });
    expect(kept).toEqual([{ uci: "x", p: 1 }]);
  });

  it("sorts unsorted input", () => {
    const kept = filterPolicy([...policy].reverse());
    expect(kept[0].uci).toBe("a");
  });

  it("returns nothing for an empty policy", () => {
    expect(filterPolicy([])).toEqual([]);
    expect(sampleMove([], createRng(1))).toBeNull();
  });
});

describe("sampleMove", () => {
  it("never plays a move outside the filtered set", () => {
    const f = frequencies(DEFAULT_SAMPLING);
    expect(Object.keys(f).sort()).toEqual(["a", "b", "c", "d"]);
  });

  it("follows the renormalised policy at temperature 1", () => {
    const f = frequencies({});
    expect(f.a).toBeCloseTo(0.5 / 0.97, 1);
    expect(f.b).toBeCloseTo(0.3 / 0.97, 1);
  });

  it("is more solid below temperature 1 and looser above", () => {
    const cold = frequencies({ temperature: 0.5 });
    const warm = frequencies({ temperature: 1.5 });
    expect(cold.a).toBeGreaterThan(0.6);
    expect(warm.a).toBeLessThan(0.5);
    expect(warm.d).toBeGreaterThan(cold.d ?? 0);
  });

  it("is deterministic for a seed", () => {
    const a = sampleMove(policy, createRng(9));
    const b = sampleMove(policy, createRng(9));
    expect(a).toBe(b);
  });
});
