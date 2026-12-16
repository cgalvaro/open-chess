// Public API of the puzzles feature for other sections (Home).
export {
  usePuzzleDueCount,
  usePuzzlesToday,
  usePuzzleRatingSummary,
  useRecommendedPuzzleSession,
  usePuzzleProgress,
} from "./hooks";
export type { HomeState, PuzzleRatingSummary, PuzzleProgress } from "./hooks";
export {
  recommendPuzzleSession,
  puzzleHref,
  DAILY_PUZZLE_GOAL,
} from "@/lib/puzzles";
export type { PuzzleSession } from "@/lib/puzzles";
