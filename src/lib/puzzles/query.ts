import { DIFFICULTIES, type Difficulty } from "./rating";

/**
 * What to train, as it lives in the URL so a session can be bookmarked:
 * /puzzles?mode=review, /puzzles?theme=fork&level=easier,
 * /puzzles?opening=Italian_Game. Defaults are left out of the URL.
 */
export type PuzzleMode = "mixed" | "review" | "mine";

export const PUZZLE_MODES: readonly PuzzleMode[] = ["mixed", "review", "mine"];

export interface PuzzleQuery {
  mode: PuzzleMode;
  /** One Lichess theme key, only in mixed mode. */
  theme?: string;
  /** One Lichess opening tag, only in mixed mode. */
  opening?: string;
  level: Difficulty;
}

export const DEFAULT_PUZZLE_QUERY: PuzzleQuery = {
  mode: "mixed",
  level: "normal",
};

const KEY_RE = /^[A-Za-z][A-Za-z0-9_-]{0,80}$/;

const first = (value: unknown): string | undefined => {
  const v = Array.isArray(value) ? value[0] : value;
  return typeof v === "string" && v.trim() ? v.trim() : undefined;
};

/** Reads a Next router query (or any record of strings). Unknown values fall back to defaults. */
export const parsePuzzleQuery = (
  query: Record<string, unknown>
): PuzzleQuery => {
  const mode = first(query.mode);
  const level = first(query.level);
  const theme = first(query.theme);
  const opening = first(query.opening);
  const out: PuzzleQuery = {
    mode: PUZZLE_MODES.includes(mode as PuzzleMode)
      ? (mode as PuzzleMode)
      : "mixed",
    level: DIFFICULTIES.includes(level as Difficulty)
      ? (level as Difficulty)
      : "normal",
  };
  if (out.mode === "mixed") {
    if (theme && KEY_RE.test(theme)) out.theme = theme;
    if (opening && KEY_RE.test(opening)) out.opening = opening;
  }
  return out;
};

/** The query object for the router, without defaults. */
export const puzzleQueryToParams = (
  q: Partial<PuzzleQuery>
): Record<string, string> => {
  const out: Record<string, string> = {};
  const mode = q.mode ?? "mixed";
  if (mode !== "mixed") out.mode = mode;
  if (mode === "mixed") {
    if (q.theme) out.theme = q.theme;
    if (q.opening) out.opening = q.opening;
  }
  if (q.level && q.level !== "normal") out.level = q.level;
  return out;
};

/** "/puzzles?theme=fork" style link. */
export const puzzleHref = (q: Partial<PuzzleQuery> = {}): string => {
  const params = new URLSearchParams(puzzleQueryToParams(q)).toString();
  return params ? `/puzzles?${params}` : "/puzzles";
};

export const sameQuery = (a: PuzzleQuery, b: PuzzleQuery): boolean =>
  a.mode === b.mode &&
  a.level === b.level &&
  a.theme === b.theme &&
  a.opening === b.opening;
