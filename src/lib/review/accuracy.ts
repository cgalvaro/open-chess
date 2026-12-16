// Accuracy per player over a reviewed game (lichess.org accuracy page: per-move
// accuracy from the win-percentage loss, volatility-weighted and harmonic means).
import {
  ceilsNumber,
  getHarmonicMean,
  getStandardDeviation,
  getWeightedMean,
} from "@/lib/math";
import type { Accuracy, PositionEval } from "@/types/eval";
import { getPositionWinPercentage } from "./winPercentage";

const ACCURACY_SCALE = 103.1668100711649;
const ACCURACY_DECAY = -0.04354415386753951;
const ACCURACY_OFFSET = 3.166924740191411;
/** Bonus for engine uncertainty: a lossless move scores 100. */
const UNCERTAINTY_BONUS = 1;
/** Floor of each move in the harmonic mean. */
const HARMONIC_FLOOR = 10;

const moveAccuracy = (loss: number): number => {
  const raw =
    ACCURACY_SCALE * Math.exp(ACCURACY_DECAY * loss) - ACCURACY_OFFSET;
  return ceilsNumber(raw + UNCERTAINTY_BONUS, 0, 100);
};

/**
 * One volatility weight per move, from a window of win percentages around it.
 * Exported for the unit tests only; the barrel does not re-export it.
 */
export const volatilityWeights = (wins: number[]): number[] => {
  const count = wins.length;
  const size = ceilsNumber(Math.ceil(count / 10), 2, 8);
  const half = Math.ceil(size / 2);

  const weights: number[] = [];
  for (let after = 1; after < count; after++) {
    let window: number[];
    if (after - half < 0) {
      window = wins.slice(0, size);
    } else if (after + half > count) {
      window = wins.slice(Math.max(0, count - size));
    } else {
      window = wins.slice(after - half, after + half);
    }
    weights.push(ceilsNumber(getStandardDeviation(window), 0.5, 12));
  }
  return weights;
};

const playerAccuracy = (accuracies: number[], weights: number[]): number => {
  const weighted = getWeightedMean(accuracies, weights);
  const harmonic = getHarmonicMean(
    accuracies.map((value) => Math.max(value, HARMONIC_FLOOR))
  );
  return (weighted + harmonic) / 2;
};

/**
 * Moves are given to players by index parity (even index: `white`), not by
 * the side to move in the FEN; kept for parity (spec A05 section 5).
 */
export const computeAccuracy = (positions: PositionEval[]): Accuracy => {
  const wins = positions.map(getPositionWinPercentage);
  const weights = volatilityWeights(wins);

  const split = {
    white: { accuracies: [] as number[], weights: [] as number[] },
    black: { accuracies: [] as number[], weights: [] as number[] },
  };
  for (let move = 0; move + 1 < wins.length; move++) {
    const byWhite = move % 2 === 0;
    const drop = byWhite
      ? wins[move] - wins[move + 1]
      : wins[move + 1] - wins[move];
    const player = byWhite ? split.white : split.black;
    player.accuracies.push(moveAccuracy(Math.max(0, drop)));
    player.weights.push(weights[move]);
  }

  return {
    white: playerAccuracy(split.white.accuracies, split.white.weights),
    black: playerAccuracy(split.black.accuracies, split.black.weights),
  };
};
