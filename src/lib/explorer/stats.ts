/**
 * Whole percentages of three counts that add up to exactly 100 (largest
 * remainder method). Returns zeros when the total is zero.
 */
export const splitPercent = (
  a: number,
  b: number,
  c: number
): [number, number, number] => {
  const total = a + b + c;
  if (total <= 0) return [0, 0, 0];
  const raw = [a, b, c].map((n) => (n * 100) / total);
  const floors = raw.map(Math.floor);
  let left = 100 - floors.reduce((s, n) => s + n, 0);
  const order = raw
    .map((r, i) => ({ i, rest: r - floors[i] }))
    .sort((x, y) => y.rest - x.rest || x.i - y.i);
  for (const { i } of order) {
    if (left <= 0) break;
    floors[i]++;
    left--;
  }
  return [floors[0], floors[1], floors[2]];
};
