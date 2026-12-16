/**
 * Retry queue for failed puzzles: a small expanding schedule. A failed puzzle
 * gets a card due tomorrow; each clean solve of a due card moves it to the
 * next interval (1, 3, 7, 16 days); after the last one the card retires. A
 * failure sends it back to the first interval. One record per puzzle in the
 * "srsCards" collection, latest wins. Pure functions over plain data.
 */

export const PUZZLE_SRS_INTERVALS_DAYS = [1, 3, 7, 16] as const;

export const PUZZLE_CARD_KIND = "puzzle";

export type PuzzleSource = "lichess" | "mine";

export interface PuzzleCard {
  v: 1;
  kind: typeof PUZZLE_CARD_KIND;
  puzzleId: string;
  source: PuzzleSource;
  /** Puzzle rating, so the right band file can be loaded again (Lichess only). */
  rating?: number;
  /** 1..PUZZLE_SRS_INTERVALS_DAYS.length; the interval index plus one. */
  box: number;
  /** ISO time from which the card is due (local midnight). */
  due: string;
  lapses: number;
  reviews: number;
  lastReviewedAt: string;
  /** True once the last interval was passed: nothing more to review. */
  retired?: boolean;
}

export const puzzleCardId = (puzzleId: string): string =>
  `${PUZZLE_CARD_KIND}:${puzzleId}`;

export const isPuzzleCard = (data: unknown): data is PuzzleCard => {
  const d = data as Partial<PuzzleCard> | null;
  return (
    !!d &&
    d.kind === PUZZLE_CARD_KIND &&
    typeof d.puzzleId === "string" &&
    typeof d.box === "number" &&
    typeof d.due === "string"
  );
};

/** Local midnight `days` days after `now`. */
export const localMidnightAfter = (now: Date, days: number): Date =>
  new Date(now.getFullYear(), now.getMonth(), now.getDate() + days);

export interface CardResult {
  puzzleId: string;
  source: PuzzleSource;
  rating?: number;
  /** Clean solve: no wrong move, no hint, no shown solution. */
  solved: boolean;
}

/**
 * The card after an attempt. Returns undefined when there is no card and the
 * puzzle was solved: nothing to review.
 */
export const schedulePuzzleCard = (
  existing: PuzzleCard | undefined,
  result: CardResult,
  now: Date
): PuzzleCard | undefined => {
  if (!existing && result.solved) return undefined;
  const last = PUZZLE_SRS_INTERVALS_DAYS.length;
  if (!result.solved) {
    return {
      v: 1,
      kind: PUZZLE_CARD_KIND,
      puzzleId: result.puzzleId,
      source: result.source,
      ...(result.rating && result.rating > 0 ? { rating: result.rating } : {}),
      box: 1,
      due: localMidnightAfter(now, PUZZLE_SRS_INTERVALS_DAYS[0]).toISOString(),
      lapses: (existing?.lapses ?? 0) + 1,
      reviews: (existing?.reviews ?? 0) + (existing ? 1 : 0),
      lastReviewedAt: now.toISOString(),
    };
  }
  const card = existing as PuzzleCard;
  // A solve before the card is due (a puzzle seen again by chance) does not
  // move it along: the schedule only advances on reviews.
  if (!isDue(card, now)) return card;
  const nextBox = card.box + 1;
  const retired = nextBox > last;
  return {
    ...card,
    box: Math.min(nextBox, last),
    due: retired
      ? card.due
      : localMidnightAfter(
          now,
          PUZZLE_SRS_INTERVALS_DAYS[nextBox - 1]
        ).toISOString(),
    reviews: card.reviews + 1,
    lastReviewedAt: now.toISOString(),
    ...(retired ? { retired: true } : {}),
  };
};

export const isDue = (card: PuzzleCard, now: Date): boolean =>
  !card.retired && Date.parse(card.due) <= now.getTime();

/** Puzzle cards from raw srsCards data (other features share the collection). */
export const puzzleCardsOf = (data: readonly unknown[]): PuzzleCard[] =>
  data.filter(isPuzzleCard);

/** Due cards, oldest due first. */
export const dueCards = (
  cards: readonly PuzzleCard[],
  now: Date
): PuzzleCard[] =>
  cards
    .filter((c) => isDue(c, now))
    .sort(
      (a, b) => a.due.localeCompare(b.due) || (a.puzzleId < b.puzzleId ? -1 : 1)
    );

/** The next time a card becomes due, for "Next review tomorrow". */
export const nextDueAt = (
  cards: readonly PuzzleCard[],
  now: Date
): Date | undefined => {
  let best: number | undefined;
  for (const c of cards) {
    if (c.retired) continue;
    const t = Date.parse(c.due);
    if (t > now.getTime() && (best === undefined || t < best)) best = t;
  }
  return best === undefined ? undefined : new Date(best);
};

/** Whole calendar days from `now` to `date` in local time (0 = today). */
export const calendarDaysUntil = (date: Date, now: Date): number => {
  const start = (d: Date) =>
    new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  return Math.round((start(date) - start(now)) / 86_400_000);
};

/** "today", "tomorrow" or "in 3 days". */
export const dueLabel = (date: Date, now: Date): string => {
  const days = calendarDaysUntil(date, now);
  if (days <= 0) return "today";
  if (days === 1) return "tomorrow";
  return `in ${days} days`;
};
