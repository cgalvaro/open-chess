/*
 * The one thing Home leads with. A small pure function over what exists, so
 * the order is easy to read and to test:
 *
 *   1. a finished game of the owner that was not reviewed yet (newest first)
 *   2. reviews that are due: missed puzzles, then lesson lines
 *   3. the lesson to continue or start, unless a lesson was done today
 *   4. today's puzzles, until the daily goal
 *   5. the next ladder game
 *
 * When steps 3 and 4 are already done for today, the answer is still the
 * ladder game (or free play), flagged `doneForToday` so the copy can say so.
 */

export type NextKind =
  | "review-game"
  | "review-puzzles"
  | "review-lessons"
  | "lesson"
  | "puzzles"
  | "ladder"
  | "play";

export interface NextInput {
  /** A finished game of the owner that has no review yet. */
  hasGameToReview: boolean;
  puzzlesDue: number;
  lessonReviewsDue: number;
  /** A lesson to continue or start exists (false once every lesson is done). */
  hasLesson: boolean;
  lessonDoneToday: boolean;
  /** Clean solves today and the daily goal. */
  puzzlesSolvedToday: number;
  puzzleGoal: number;
  hasLadderGame: boolean;
}

export interface NextChoice {
  kind: NextKind;
  /** Lesson and puzzles are both done for today. */
  doneForToday: boolean;
}

export const chooseNext = (i: NextInput): NextChoice => {
  if (i.hasGameToReview) return { kind: "review-game", doneForToday: false };
  if (i.puzzlesDue > 0) return { kind: "review-puzzles", doneForToday: false };
  if (i.lessonReviewsDue > 0)
    return { kind: "review-lessons", doneForToday: false };
  if (i.hasLesson && !i.lessonDoneToday)
    return { kind: "lesson", doneForToday: false };
  if (i.puzzlesSolvedToday < i.puzzleGoal)
    return { kind: "puzzles", doneForToday: false };
  return {
    kind: i.hasLadderGame ? "ladder" : "play",
    doneForToday: true,
  };
};

/** Days a finished game stays worth a nudge to review. */
export const REVIEW_NUDGE_DAYS = 30;

export interface ReviewCandidate {
  id: number;
  /** The owner's side is known, so the review can say who made the mistake. */
  ownerKnown: boolean;
  /** A result exists: the game is over. */
  finished: boolean;
  reviewed: boolean;
  /** Time the game was played, when known. */
  at?: Date;
}

/**
 * The newest finished, unreviewed game of the owner within the nudge window.
 * `games` must already be sorted newest first.
 */
export const pickGameToReview = <T extends ReviewCandidate>(
  games: readonly T[],
  now: Date = new Date()
): T | undefined =>
  games.find((g) => {
    if (!g.ownerKnown || !g.finished || g.reviewed) return false;
    if (!g.at) return true;
    return now.getTime() - g.at.getTime() <= REVIEW_NUDGE_DAYS * 86_400_000;
  });
