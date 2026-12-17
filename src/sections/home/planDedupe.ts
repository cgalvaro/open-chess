import type { PlanRow } from "./hooks";

/**
 * The plan without the row that repeats the hero's action (same destination),
 * so the same step is not offered twice on one screen.
 */
export const withoutHeroDuplicate = (
  rows: PlanRow[],
  heroHref: string | undefined
): PlanRow[] =>
  heroHref === undefined ? rows : rows.filter((r) => r.href !== heroHref);
