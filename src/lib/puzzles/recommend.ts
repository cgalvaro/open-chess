import { puzzleHref } from "./query";

export interface PuzzleSessionInput {
  /** Failed puzzles due for review now. */
  due: number;
  /** Positions from the owner's games not tried yet. */
  newMistakes: number;
  /** Current puzzle rating, rounded. */
  rating: number;
  /** Clean solves today. */
  solvedToday: number;
}

export interface PuzzleSession {
  label: string;
  /** One line under the label. */
  detail: string;
  /** Puzzles in the session. */
  count: number;
  href: string;
  kind: "review" | "mine" | "mixed";
}

/** Daily goal of clean solves for an improving player. */
export const DAILY_PUZZLE_GOAL = 10;

const plural = (n: number, one: string, many: string) =>
  `${n} ${n === 1 ? one : many}`;

/**
 * The next puzzle session to suggest on Home: due reviews first, then the
 * owner's own mistakes, then a mixed set near the rating.
 */
export const recommendPuzzleSession = (
  input: PuzzleSessionInput
): PuzzleSession => {
  if (input.due > 0) {
    const count = Math.min(input.due, 20);
    return {
      kind: "review",
      label: `Review ${plural(count, "puzzle", "puzzles")} you missed`,
      detail: "They come back on a schedule until they stick.",
      count,
      href: puzzleHref({ mode: "review" }),
    };
  }
  if (input.newMistakes > 0) {
    const count = Math.min(input.newMistakes, 10);
    return {
      kind: "mine",
      label: `Fix ${plural(count, "mistake", "mistakes")} from your games`,
      detail: "Positions where you went wrong, now as puzzles.",
      count,
      href: puzzleHref({ mode: "mine" }),
    };
  }
  const left = Math.max(DAILY_PUZZLE_GOAL - input.solvedToday, 0);
  const count = left > 0 ? left : 5;
  return {
    kind: "mixed",
    label:
      left > 0
        ? `Solve ${plural(count, "puzzle", "puzzles")} near ${input.rating}`
        : `${plural(count, "more puzzle", "more puzzles")} near ${input.rating}`,
    detail:
      left > 0 && input.solvedToday > 0
        ? `${input.solvedToday} solved today, ${left} to reach ${DAILY_PUZZLE_GOAL}.`
        : left > 0
          ? "Tactics matched to your puzzle rating."
          : `Today's ${DAILY_PUZZLE_GOAL} are done.`,
    count,
    href: puzzleHref(),
  };
};
