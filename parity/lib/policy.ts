// Comparison policy per golden: how strictly each value of an adapter's
// output must match the recording. Part of the harness, not of an adapter, so
// a new adapter cannot loosen its own gate.
//
// Default for every item and every path: exact (strings, booleans, nulls,
// array lengths and object keys are always exact). A rule loosens one family
// of numeric paths, matched by a regular expression on the path the
// comparison prints, such as `$.games.daro-600-s1.accuracy.white`:
//
//   abs   |golden - actual| <= tol            (floating point results)
//   round Math.round(golden) === Math.round(actual)   (the plan: "Elo equal after rounding")
//
// PARITY_STRICT=1 ignores every rule: all numbers exact.
// The policy, item by item, is explained in docs/cleanroom/README.md.

export type Rule =
  | { path: RegExp; mode: "abs"; tol: number; why: string }
  | { path: RegExp; mode: "round"; why: string };

/** The plan's floating point tolerance (A5: "accuracy within 1e-9"). */
export const FLOAT_TOL = 1e-9;

const accuracy = (path: RegExp): Rule => ({
  path,
  mode: "abs",
  tol: FLOAT_TOL,
  why: "accuracy and win percentage are floating point sums; the plan allows 1e-9",
});
const elo = (path: RegExp): Rule => ({
  path,
  mode: "round",
  why: "estimated Elo is shown and stored rounded; the plan asks equality after rounding",
});

export const POLICY: Record<string, Rule[]> = {
  a02: [],
  a03: [
    {
      path: /^\$\.math\.(harmonic|harmonicEdge|standardDeviation|weighted|weightedLongerWeights|weightedZero)\b/,
      mode: "abs",
      tol: FLOAT_TOL,
      why: "means and deviations: summation order may differ in a rewrite",
    },
  ],
  a04: [accuracy(/\.whiteBarPercentage$/)],
  a05: [
    accuracy(/^\$\.games\.[^.]+\.winPercentage\[\d+\]$/),
    accuracy(/^\$\.games\.[^.]+\.accuracy\.(white|black)$/),
    elo(/^\$\.games\.[^.]+\.estimatedElo\.[A-Za-z]+\.(white|black)$/),
    accuracy(/^\$\.synthetic\.winPct\./),
    accuracy(/^\$\.synthetic\.walks\.n\d+\.accuracy\.(white|black)$/),
    elo(/^\$\.synthetic\.walks\.n\d+\.(elo|eloNoRatings)\.(white|black)$/),
    accuracy(/^\$\.synthetic\.classification\.[^.]+\.winPercentage\[\d+\]$/),
  ],
  a06: [
    accuracy(/\.result\.accuracy\.(white|black)$/),
    elo(/\.result\.estimatedElo\.(white|black)$/),
    accuracy(/\.progress\[\d+\]$/),
  ],
  a07: [],
  a08: [],
  a09: [],
  a10: [],
  a11: [],
  a12: [],
  a13: [],
  // Phase B: the Rust port of Daro must match the TS engine exactly.
  b1a: [],
  b1b: [],
  b1c: [],
  // B1d: exact too. The gate itself (parity/b1d/b1d.parity.test.ts) allows
  // up to 0.5 % of moves to differ, each explained by a Gaussian sample whose
  // last bit differs; integers (depth, nodes) and every other value exact.
  b1d: [],
};

export const rulesFor = (item: string): Rule[] => (process.env.PARITY_STRICT ? [] : POLICY[item] ?? []);

/** Whether two numbers at `path` match under the rules (first match wins). */
export const numbersMatch = (rules: Rule[], path: string, g: number, a: number): boolean => {
  if (Object.is(g, a) || g === a) return true;
  const rule = rules.find((r) => r.path.test(path));
  if (!rule) return false;
  if (rule.mode === "round") return Math.round(g) === Math.round(a);
  return Math.abs(g - a) <= rule.tol;
};
