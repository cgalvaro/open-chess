/**
 * Glicko-2, as described by Mark Glickman in "Example of the Glicko-2 system"
 * (http://www.glicko.net/glicko/glicko2.pdf). Pure functions, no I/O.
 */

/** Ratings on the familiar Glicko scale (1500 centred). */
export interface Glicko2Rating {
  rating: number;
  deviation: number;
  volatility: number;
}

export interface Opponent {
  rating: number;
  /** Rating deviation of the opponent. Use a small value for fixed bots. */
  deviation: number;
}

/** 1 win, 0.5 draw, 0 loss, from the player's point of view. */
export type Score = 0 | 0.5 | 1;

export interface GameResult {
  opponent: Opponent;
  score: Score;
}

export interface Glicko2Options {
  /** System constant constraining volatility change. Glickman suggests 0.3 to 1.2. */
  tau: number;
  /** Convergence tolerance for the volatility iteration. */
  epsilon: number;
  /** Lower bound applied to the resulting deviation. */
  minDeviation: number;
  /** Upper bound applied to the resulting deviation. */
  maxDeviation: number;
}

export const DEFAULT_RATING: Readonly<Glicko2Rating> = Object.freeze({
  rating: 1500,
  deviation: 350,
  volatility: 0.06,
});

export const DEFAULT_OPTIONS: Readonly<Glicko2Options> = Object.freeze({
  tau: 0.5,
  epsilon: 0.000001,
  minDeviation: 30,
  maxDeviation: 350,
});

/** Conversion factor between the Glicko and Glicko-2 scales (400 / ln 10). */
export const SCALE = 173.7178;

const g = (phi: number) =>
  1 / Math.sqrt(1 + (3 * phi * phi) / (Math.PI * Math.PI));
const expected = (mu: number, muJ: number, phiJ: number) =>
  1 / (1 + Math.exp(-g(phiJ) * (mu - muJ)));

const clamp = (x: number, lo: number, hi: number) =>
  Math.min(hi, Math.max(lo, x));

/** Expected score against an opponent, between 0 and 1. */
export const expectedScore = (player: Glicko2Rating, opponent: Opponent) =>
  expected(
    (player.rating - 1500) / SCALE,
    (opponent.rating - 1500) / SCALE,
    opponent.deviation / SCALE
  );

/**
 * Raises the deviation for `periods` rating periods without games
 * (step 6 of the algorithm applied with no results).
 */
export const inflateDeviation = (
  player: Glicko2Rating,
  periods: number,
  options: Partial<Glicko2Options> = {}
): Glicko2Rating => {
  const opts = { ...DEFAULT_OPTIONS, ...options };
  if (!(periods > 0)) return { ...player };
  const phi = player.deviation / SCALE;
  const phiStar = Math.sqrt(phi * phi + periods * player.volatility ** 2);
  return {
    ...player,
    deviation: clamp(phiStar * SCALE, opts.minDeviation, opts.maxDeviation),
  };
};

/**
 * One Glicko-2 rating period: updates `player` from a list of results played
 * in that period. With no results, only the deviation grows.
 */
export const updateRating = (
  player: Glicko2Rating,
  results: GameResult[],
  options: Partial<Glicko2Options> = {}
): Glicko2Rating => {
  const opts = { ...DEFAULT_OPTIONS, ...options };
  if (results.length === 0) return inflateDeviation(player, 1, opts);

  // Step 2: convert to the Glicko-2 scale.
  const mu = (player.rating - 1500) / SCALE;
  const phi = player.deviation / SCALE;
  const sigma = player.volatility;

  // Steps 3 and 4: estimated variance v and improvement delta.
  let vInv = 0;
  let deltaSum = 0;
  for (const { opponent, score } of results) {
    const muJ = (opponent.rating - 1500) / SCALE;
    const phiJ = opponent.deviation / SCALE;
    const gJ = g(phiJ);
    const e = expected(mu, muJ, phiJ);
    vInv += gJ * gJ * e * (1 - e);
    deltaSum += gJ * (score - e);
  }
  const v = 1 / vInv;
  const delta = v * deltaSum;

  // Step 5: new volatility (Illinois algorithm).
  const a = Math.log(sigma * sigma);
  const tau = opts.tau;
  const f = (x: number) => {
    const ex = Math.exp(x);
    const num = ex * (delta * delta - phi * phi - v - ex);
    const den = 2 * (phi * phi + v + ex) ** 2;
    return num / den - (x - a) / (tau * tau);
  };
  let A = a;
  let B: number;
  if (delta * delta > phi * phi + v) {
    B = Math.log(delta * delta - phi * phi - v);
  } else {
    let k = 1;
    while (f(a - k * tau) < 0) k++;
    B = a - k * tau;
  }
  let fA = f(A);
  let fB = f(B);
  for (let i = 0; Math.abs(B - A) > opts.epsilon && i < 100; i++) {
    const C = A + ((A - B) * fA) / (fB - fA);
    const fC = f(C);
    if (fC * fB <= 0) {
      A = B;
      fA = fB;
    } else {
      fA /= 2;
    }
    B = C;
    fB = fC;
  }
  const newSigma = Math.exp(A / 2);

  // Steps 6 and 7: new deviation and rating.
  const phiStar = Math.sqrt(phi * phi + newSigma * newSigma);
  const newPhi = 1 / Math.sqrt(1 / (phiStar * phiStar) + 1 / v);
  const newMu = mu + newPhi * newPhi * deltaSum;

  // Step 8: back to the Glicko scale.
  return {
    rating: newMu * SCALE + 1500,
    deviation: clamp(newPhi * SCALE, opts.minDeviation, opts.maxDeviation),
    volatility: newSigma,
  };
};

/** Convenience: one game against one opponent. */
export const rateGame = (
  player: Glicko2Rating,
  opponent: Opponent,
  score: Score,
  options: Partial<Glicko2Options> = {}
): Glicko2Rating => updateRating(player, [{ opponent, score }], options);
