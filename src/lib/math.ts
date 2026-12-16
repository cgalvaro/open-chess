/** Clamps to [min, max]; max is tested first, NaN passes through. */
export const ceilsNumber = (
  number: number,
  min: number,
  max: number
): number => {
  if (number > max) return max;
  if (number < min) return min;
  return number;
};

export const getHarmonicMean = (array: number[]): number => {
  let reciprocals = 0;
  for (const x of array) reciprocals += 1 / x;
  return array.length / reciprocals;
};

/** Population standard deviation. Throws a TypeError on an empty array. */
export const getStandardDeviation = (array: number[]): number => {
  if (array.length === 0) {
    throw new TypeError("Reduce of empty array with no initial value");
  }
  const n = array.length;
  const mean = array.reduce((a, b) => a + b) / n;
  const squares = array.reduce((acc, x) => acc + (x - mean) ** 2, 0);
  return Math.sqrt(squares / n);
};

export const getWeightedMean = (array: number[], weights: number[]): number => {
  if (array.length > weights.length) {
    throw new Error("Weights array is too short");
  }
  let weighted = 0;
  let total = 0;
  for (let i = 0; i < array.length; i++) {
    weighted += array[i] * weights[i];
    total += weights[i];
  }
  return weighted / total;
};
