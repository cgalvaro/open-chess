// Small seeded pseudo random generator (mulberry32). Deterministic for a seed
// and fast: the bots use it for book choices, thinking delays and sampling.
// (The Daro engine has its own copy of the same generator in Rust,
// rust/daro-core/src/rng.rs.)
export type Rng = () => number;

export const createRng = (seed: number): Rng => {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};
