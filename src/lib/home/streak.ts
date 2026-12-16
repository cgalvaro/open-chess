/** Local date as "YYYY-MM-DD", the id of an "activity" record. */
export const localDay = (d: Date): string =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate()
  ).padStart(2, "0")}`;

const DAY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Day number (days since 1970) of a "YYYY-MM-DD" string, or undefined. */
const dayNumber = (day: string): number | undefined => {
  const m = DAY_RE.exec(day);
  if (!m) return undefined;
  return Math.round(Date.UTC(+m[1], +m[2] - 1, +m[3]) / 86_400_000);
};

export interface Streak {
  /** Consecutive training days ending today, or yesterday if today is still open. */
  current: number;
  /** Longest run of consecutive days ever recorded. */
  best: number;
  trainedToday: boolean;
  /** Training days in total. */
  total: number;
}

/**
 * The training streak from the days that have an activity record. A streak
 * stays alive through today until the day is over: it only breaks when
 * yesterday has no record either.
 */
export const trainingStreak = (
  days: readonly string[],
  today: string
): Streak => {
  const numbers = [
    ...new Set(days.map(dayNumber).filter((n): n is number => n !== undefined)),
  ].sort((a, b) => a - b);
  const set = new Set(numbers);
  const now = dayNumber(today);
  let best = 0;
  let run = 0;
  let prev: number | undefined;
  for (const n of numbers) {
    run = prev !== undefined && n === prev + 1 ? run + 1 : 1;
    best = Math.max(best, run);
    prev = n;
  }
  if (now === undefined) {
    return { current: 0, best, trainedToday: false, total: numbers.length };
  }
  const trainedToday = set.has(now);
  let cursor = trainedToday ? now : now - 1;
  let current = 0;
  while (set.has(cursor)) {
    current++;
    cursor--;
  }
  return { current, best, trainedToday, total: numbers.length };
};
