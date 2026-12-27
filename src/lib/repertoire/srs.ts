import type { GraphMove } from "./graph";
import type { Side } from "./types";

/**
 * Spaced repetition for the owner's moves. A card is its own record in the
 * shared "srsCards" collection, not a field on the move: training on one
 * device and editing the tree on another then touch different records, so
 * neither undoes the other. Pure functions over plain data.
 */

/** Days until the next review after each success in a row. */
export const REPERTOIRE_INTERVALS_DAYS = [1, 3, 7, 16, 35, 75, 150] as const;
export const REPERTOIRE_MAX_BOX = REPERTOIRE_INTERVALS_DAYS.length;

export const REPERTOIRE_CARD_KIND = "repertoire";

export interface RepertoireCard {
  v: 1;
  kind: typeof REPERTOIRE_CARD_KIND;
  side: Side;
  key: string;
  uci: string;
  /** 1..REPERTOIRE_MAX_BOX: the interval last reached. */
  box: number;
  /** ISO time from which the card is due (local midnight). */
  due: string;
  lapses: number;
  reviews: number;
  lastReviewedAt: string;
}

export const cardId = (move: Pick<GraphMove, "id">): string =>
  `${REPERTOIRE_CARD_KIND}:${move.id}`;

export const isRepertoireCard = (data: unknown): data is RepertoireCard => {
  const d = data as Partial<RepertoireCard> | null;
  return (
    !!d &&
    d.kind === REPERTOIRE_CARD_KIND &&
    (d.side === "w" || d.side === "b") &&
    typeof d.key === "string" &&
    typeof d.uci === "string" &&
    typeof d.box === "number" &&
    typeof d.due === "string"
  );
};

export type Cards = ReadonlyMap<string, RepertoireCard>;

/** Repertoire cards by card id. Other kinds in the collection are ignored. */
export const cardsOf = (
  data: readonly unknown[]
): Map<string, RepertoireCard> =>
  new Map(
    data
      .filter(isRepertoireCard)
      .map((c) => [`${REPERTOIRE_CARD_KIND}:${c.side}:${c.key}:${c.uci}`, c])
  );

const midnightAfter = (now: Date, days: number): string =>
  new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + days
  ).toISOString();

export const isCardDue = (card: RepertoireCard, now: Date): boolean =>
  Date.parse(card.due) <= now.getTime();

/**
 * The card after an answer. A pass moves up one interval, but only when the
 * card was due: practising early never pushes the next review away. A miss
 * comes back tomorrow and falls to half the interval reached, so a move known
 * for weeks climbs back faster than a new one.
 */
export const gradeCard = (
  move: Pick<GraphMove, "key" | "uci"> & { side: Side },
  existing: RepertoireCard | undefined,
  passed: boolean,
  now: Date
): RepertoireCard => {
  if (passed && existing && !isCardDue(existing, now)) return existing;
  const box = passed
    ? Math.min((existing?.box ?? 0) + 1, REPERTOIRE_MAX_BOX)
    : Math.max(1, Math.floor((existing?.box ?? 1) / 2));
  return {
    v: 1,
    kind: REPERTOIRE_CARD_KIND,
    side: move.side,
    key: move.key,
    uci: move.uci,
    box,
    due: midnightAfter(now, passed ? REPERTOIRE_INTERVALS_DAYS[box - 1] : 1),
    lapses: (existing?.lapses ?? 0) + (passed ? 0 : 1),
    reviews: (existing?.reviews ?? 0) + 1,
    lastReviewedAt: now.toISOString(),
  };
};

export type MoveState = "new" | "due" | "learned";

/** new: never trained. due: time to review. learned: trained and not due yet. */
export const stateOfMove = (
  move: Pick<GraphMove, "id">,
  cards: Cards,
  now: Date
): MoveState => {
  const card = cards.get(cardId(move));
  return !card ? "new" : isCardDue(card, now) ? "due" : "learned";
};

export interface StateCounts {
  new: number;
  due: number;
  learned: number;
  total: number;
}

export const countStates = (
  moves: readonly GraphMove[],
  cards: Cards,
  now: Date
): StateCounts => {
  const counts: StateCounts = { new: 0, due: 0, learned: 0, total: 0 };
  for (const move of moves) {
    counts[stateOfMove(move, cards, now)]++;
    counts.total++;
  }
  return counts;
};
