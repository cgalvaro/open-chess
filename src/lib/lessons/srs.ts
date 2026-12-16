// Spaced repetition for failed lesson lines: a simple Leitner box schedule.
// A line gets a card the first time it is failed in the recall quiz. Passing a
// review moves the card up one box (longer interval); failing sends it back
// to box 1 (tomorrow). Pure functions over plain data.
import type { StoredRecord } from "@/lib/storage";

/** Interval in days for each box. Box 0 is never stored. */
export const SRS_INTERVALS_DAYS = [0, 1, 3, 7, 14, 30, 60] as const;
export const SRS_MAX_BOX = SRS_INTERVALS_DAYS.length - 1;

export const LESSON_CARD_KIND = "lessonLine";

/** One record per line in the "srsCards" collection, latest wins. */
export interface LessonLineCard {
  v: 1;
  kind: typeof LESSON_CARD_KIND;
  lessonId: string;
  lineId: string;
  /** 1..SRS_MAX_BOX */
  box: number;
  /** ISO time from which the card is due (local midnight). */
  due: string;
  /** Times the line was failed. */
  lapses: number;
  /** Reviews done, failed ones included. */
  reviews: number;
  lastReviewedAt: string;
}

export const lessonCardId = (lessonId: string, lineId: string): string =>
  `${LESSON_CARD_KIND}:${lessonId}:${lineId}`;

export const isLessonLineCard = (data: unknown): data is LessonLineCard => {
  const d = data as Partial<LessonLineCard> | null;
  return (
    !!d &&
    d.kind === LESSON_CARD_KIND &&
    typeof d.lessonId === "string" &&
    typeof d.lineId === "string" &&
    typeof d.box === "number" &&
    typeof d.due === "string"
  );
};

/** Local midnight `days` days after `now`. */
export const dueDate = (now: Date, days: number): Date =>
  new Date(now.getFullYear(), now.getMonth(), now.getDate() + days);

/**
 * The card after a recall of one line. Returns undefined when there is no
 * card and the line was passed (nothing to review).
 */
export const scheduleLine = (
  existing: LessonLineCard | undefined,
  result: { lessonId: string; lineId: string; errors: number },
  now: Date
): LessonLineCard | undefined => {
  const failed = result.errors > 0;
  if (!existing && !failed) return undefined;
  const box = failed ? 1 : Math.min((existing?.box ?? 0) + 1, SRS_MAX_BOX);
  return {
    v: 1,
    kind: LESSON_CARD_KIND,
    lessonId: result.lessonId,
    lineId: result.lineId,
    box,
    due: dueDate(now, SRS_INTERVALS_DAYS[box]).toISOString(),
    lapses: (existing?.lapses ?? 0) + (failed ? 1 : 0),
    reviews: (existing?.reviews ?? 0) + 1,
    lastReviewedAt: now.toISOString(),
  };
};

export const isDue = (card: LessonLineCard, now: Date): boolean =>
  Date.parse(card.due) <= now.getTime();

/** Lesson line cards due at `now`, oldest due first. Ignores other card kinds. */
export const dueLessonCards = (
  records: StoredRecord<unknown>[],
  now: Date
): LessonLineCard[] =>
  records
    .map((r) => r.data)
    .filter(isLessonLineCard)
    .filter((c) => isDue(c, now))
    .sort(
      (a, b) =>
        a.due.localeCompare(b.due) || a.lessonId.localeCompare(b.lessonId)
    );

/** Due cards grouped by lesson, so one review session replays one lesson's lines. */
export const groupDueByLesson = (
  cards: LessonLineCard[]
): Map<string, string[]> => {
  const map = new Map<string, string[]>();
  for (const c of cards) {
    const list = map.get(c.lessonId) ?? [];
    list.push(c.lineId);
    map.set(c.lessonId, list);
  }
  return map;
};
