// How a Maia bot picks one move from the model's policy.
//
// Sampling rule (applied in this order):
// 1. Nucleus: keep the most likely moves until their total reaches topP
//    (default 0.95). The long tail of the policy is where absurd moves live.
// 2. Floor: drop any remaining move below minProb (default 0.02), so a move
//    that fewer than 1 player in 50 at this rating would choose is never
//    played. The top move is always kept.
// 3. Temperature: weight each kept move by p^(1 / temperature) and sample.
//    Temperature 1 reproduces the human distribution (mistakes included);
//    below 1 is more solid, above 1 more erratic.
//
// The rule keeps the typical human errors of a rating (they carry real
// probability) and removes the one-in-a-hundred blunders that would make the
// bot feel random. Measured effect: docs/BOTS.md.

import type { Rng } from "@/lib/rng";
import type { MovePolicy } from "./encoding";

export interface SamplingOptions {
  temperature: number;
  topP: number;
  minProb: number;
}

export const DEFAULT_SAMPLING: Readonly<SamplingOptions> = Object.freeze({
  temperature: 1,
  topP: 0.95,
  minProb: 0.02,
});

/** Moves that survive steps 1 and 2, renormalised, highest first. */
export const filterPolicy = (
  policy: MovePolicy[],
  options: Partial<SamplingOptions> = {}
): MovePolicy[] => {
  const { topP, minProb } = { ...DEFAULT_SAMPLING, ...options };
  const sorted = [...policy].sort((a, b) => b.p - a.p);
  if (sorted.length === 0) return [];
  const kept: MovePolicy[] = [];
  let mass = 0;
  for (const m of sorted) {
    if (kept.length > 0 && (mass >= topP || m.p < minProb)) break;
    kept.push(m);
    mass += m.p;
  }
  return kept.map((m) => ({ uci: m.uci, p: m.p / mass }));
};

/** Samples one move with the rule above. Returns null for an empty policy. */
export const sampleMove = (
  policy: MovePolicy[],
  rng: Rng,
  options: Partial<SamplingOptions> = {}
): string | null => {
  const kept = filterPolicy(policy, options);
  if (kept.length === 0) return null;
  const t = Math.max(0.05, options.temperature ?? DEFAULT_SAMPLING.temperature);
  const weights = kept.map((m) => Math.pow(m.p, 1 / t));
  const total = weights.reduce((a, b) => a + b, 0);
  let r = rng() * total;
  for (let i = 0; i < kept.length; i++) {
    r -= weights[i];
    if (r < 0) return kept[i].uci;
  }
  return kept[kept.length - 1].uci;
};
