import type { PuzzleLoader } from "./loader";
import type { Puzzle } from "./types";

export interface PuzzleFilter {
  /** Lichess theme keys. */
  themes?: readonly string[];
  /** "any" (default) needs one of the themes, "all" needs every one. */
  themeMode?: "any" | "all";
  /** Opening tags such as "Sicilian_Defense"; a puzzle needs one of them. */
  openingTags?: readonly string[];
  /** Ids to leave out, for example puzzles already seen. */
  excludeIds?: ReadonlySet<string> | readonly string[];
}

export interface SelectOptions {
  /** Preferred distance from the target rating (default 100). */
  window?: number;
  /** Smallest pool to draw from; the window grows until it is reached (default 12). */
  minPool?: number;
  /** Random source in [0, 1) (default Math.random). */
  rng?: () => number;
}

export const matchesFilter = (
  puzzle: Puzzle,
  filter: PuzzleFilter
): boolean => {
  const { themes, openingTags, excludeIds } = filter;
  if (excludeIds) {
    const excluded =
      excludeIds instanceof Set ? excludeIds : new Set(excludeIds);
    if (excluded.has(puzzle.id)) return false;
  }
  if (themes && themes.length > 0) {
    const has = (t: string) => puzzle.themes.includes(t);
    if (!(filter.themeMode === "all" ? themes.every(has) : themes.some(has)))
      return false;
  }
  if (openingTags && openingTags.length > 0) {
    if (!openingTags.some((t) => puzzle.openingTags.includes(t))) return false;
  }
  return true;
};

/**
 * Picks one puzzle near a target rating from a list. Puzzles within the window
 * form the pool; when fewer than minPool qualify, the closest minPool puzzles
 * are used instead. Returns undefined when nothing matches the filter.
 */
export const selectPuzzle = (
  puzzles: readonly Puzzle[],
  targetRating: number,
  filter: PuzzleFilter = {},
  options: SelectOptions = {}
): Puzzle | undefined => {
  const { window = 100, minPool = 12, rng = Math.random } = options;
  const excluded =
    filter.excludeIds && !(filter.excludeIds instanceof Set)
      ? new Set(filter.excludeIds)
      : filter.excludeIds;
  const normalized: PuzzleFilter = { ...filter, excludeIds: excluded };
  const matching = puzzles.filter((p) => matchesFilter(p, normalized));
  if (matching.length === 0) return undefined;
  const distance = (p: Puzzle) => Math.abs(p.rating - targetRating);
  const sorted = matching
    .slice()
    .sort((a, b) => distance(a) - distance(b) || (a.id < b.id ? -1 : 1));
  let poolSize = sorted.findIndex((p) => distance(p) > window);
  if (poolSize === -1) poolSize = sorted.length;
  poolSize = Math.min(sorted.length, Math.max(poolSize, minPool));
  return sorted[Math.min(poolSize - 1, Math.floor(rng() * poolSize))];
};

/**
 * Loads the bands around the target rating and picks a puzzle. When the
 * filter finds nothing, the search widens one band at a time until it covers
 * every band.
 */
export const pickPuzzle = async (
  loader: PuzzleLoader,
  targetRating: number,
  filter: PuzzleFilter = {},
  options: SelectOptions = {}
): Promise<Puzzle | undefined> => {
  const index = await loader.loadIndex();
  for (let spread = 1; spread <= index.bands.length; spread++) {
    const puzzles = await loader.loadNear(targetRating, spread);
    const pick = selectPuzzle(puzzles, targetRating, filter, options);
    if (pick) return pick;
  }
  return undefined;
};
