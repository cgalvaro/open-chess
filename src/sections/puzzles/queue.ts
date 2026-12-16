/**
 * The retry queue as the owner can actually play it. A "mine" card points at
 * a position extracted from a reviewed game; when that game was deleted,
 * reviewed again with another best move, or its owner side is unknown (no
 * username yet), the card has nothing to show. Such cards stay stored (they
 * come back if the position does) but are never counted or listed.
 */
import {
  dueCards,
  nextDueAt,
  type MistakePuzzle,
  type PuzzleCard,
} from "@/lib/puzzles";

/** Cards that resolve to a puzzle: every Lichess card, and mine cards with a matching mistake. */
export const showableCards = (
  cards: readonly PuzzleCard[],
  mistakes: readonly Pick<MistakePuzzle, "id">[]
): PuzzleCard[] => {
  const ids = new Set(mistakes.map((m) => m.id));
  return cards.filter((c) => c.source !== "mine" || ids.has(c.puzzleId));
};

export interface ReviewQueue {
  cards: PuzzleCard[];
  due: PuzzleCard[];
  nextDue?: Date;
}

export const reviewQueue = (
  cards: readonly PuzzleCard[],
  mistakes: readonly Pick<MistakePuzzle, "id">[],
  now: Date
): ReviewQueue => {
  const shown = showableCards(cards, mistakes);
  return {
    cards: shown,
    due: dueCards(shown, now),
    nextDue: nextDueAt(shown, now),
  };
};

/** Copy for "My mistakes" once every position was tried. */
export const triedAllText = (total: number): string =>
  total === 1
    ? "You have tried the one position from your games. If you missed it, it comes back in Review."
    : `You have tried all ${total} positions from your games. The ones you missed come back in Review.`;

/** A tab badge: shown only for a positive count, with what it counts. */
export const tabBadge = (
  count: number | undefined,
  what: "due" | "new"
): { text: string; label: string } | undefined =>
  count && count > 0
    ? { text: String(count), label: `${count} ${what}` }
    : undefined;
