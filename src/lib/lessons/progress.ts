// Lesson progress records and the derived views.
//
// - "lessonProgress": immutable completion records, one per finished lesson
//   run or recall quiz, added with newId(). Merging devices is a union.
// - "srsCards": one small card per failed line, id lessonCardId(), latest wins.
import {
  COLLECTIONS,
  StoredRecord,
  defineCollection,
  getRecord,
  putRecord,
} from "@/lib/storage";
import type { CatalogueCourse, Lesson } from "./types";
import type { PlayerState } from "./player";
import type { RecallState } from "./recall";
import {
  LessonLineCard,
  isLessonLineCard,
  lessonCardId,
  scheduleLine,
} from "./srs";

export interface LessonCompletion {
  v: 1;
  /** "lesson": the guided lesson was played through; "recall": a recall quiz. */
  kind: "lesson" | "recall";
  lessonId: string;
  courseId: string;
  /** ISO time. */
  at: string;
  /** Errors over all lines. */
  errors: number;
  lines: { lineId: string; errors: number }[];
}

export const lessonProgress = defineCollection<LessonCompletion>(
  COLLECTIONS.lessonProgress
);
export const srsCards = defineCollection<unknown>(COLLECTIONS.srsCards);

const isCompletion = (d: unknown): d is LessonCompletion => {
  const c = d as Partial<LessonCompletion> | null;
  return (
    !!c &&
    (c.kind === "lesson" || c.kind === "recall") &&
    typeof c.lessonId === "string" &&
    typeof c.at === "string" &&
    Array.isArray(c.lines)
  );
};

export const completionFromPlayer = (
  lesson: Lesson,
  state: PlayerState,
  now: Date
): LessonCompletion => ({
  v: 1,
  kind: "lesson",
  lessonId: lesson.id,
  courseId: lesson.courseId,
  at: now.toISOString(),
  errors: state.results.reduce((n, r) => n + r.errors, 0),
  lines: state.results.map((r) => ({ lineId: r.lineId, errors: r.errors })),
});

export const completionFromRecall = (
  lesson: Lesson,
  state: RecallState,
  now: Date
): LessonCompletion => ({
  v: 1,
  kind: "recall",
  lessonId: lesson.id,
  courseId: lesson.courseId,
  at: now.toISOString(),
  errors: state.results.reduce((n, r) => n + r.errors, 0),
  lines: state.results.map((r) => ({ lineId: r.lineId, errors: r.errors })),
});

export interface LessonSummary {
  lessonId: string;
  /** The guided lesson was finished at least once. */
  completed: boolean;
  timesCompleted: number;
  firstCompletedAt?: string;
  lastCompletedAt?: string;
  /** Errors of the latest guided run. */
  lastErrors?: number;
  recallCount: number;
  lastRecallAt?: string;
  /** The latest recall quiz had no error. */
  lastRecallPassed?: boolean;
}

/** Summary of one lesson from all completion records (any device). */
export const summariseLesson = (
  records: StoredRecord<unknown>[],
  lessonId: string
): LessonSummary => {
  const mine = records
    .map((r) => r.data)
    .filter(isCompletion)
    .filter((c) => c.lessonId === lessonId)
    .sort((a, b) => a.at.localeCompare(b.at));
  const runs = mine.filter((c) => c.kind === "lesson");
  const recalls = mine.filter((c) => c.kind === "recall");
  const lastRun = runs[runs.length - 1];
  const lastRecall = recalls[recalls.length - 1];
  return {
    lessonId,
    completed: runs.length > 0,
    timesCompleted: runs.length,
    firstCompletedAt: runs[0]?.at,
    lastCompletedAt: lastRun?.at,
    lastErrors: lastRun?.errors,
    recallCount: recalls.length,
    lastRecallAt: lastRecall?.at,
    lastRecallPassed: lastRecall ? lastRecall.errors === 0 : undefined,
  };
};

export interface CourseSummary {
  courseId: string;
  total: number;
  completed: number;
  /** 0..1 */
  ratio: number;
  /** First lesson in course order not completed yet. */
  nextLessonId?: string;
  lessons: LessonSummary[];
}

export const summariseCourse = (
  course: CatalogueCourse,
  records: StoredRecord<unknown>[]
): CourseSummary => {
  const lessons = course.lessons.map((l) => summariseLesson(records, l.id));
  const completed = lessons.filter((l) => l.completed).length;
  return {
    courseId: course.id,
    total: lessons.length,
    completed,
    ratio: lessons.length ? completed / lessons.length : 0,
    nextLessonId: lessons.find((l) => !l.completed)?.lessonId,
    lessons,
  };
};

/** Stores the completion of a guided lesson run. */
export const recordLessonCompletion = (
  lesson: Lesson,
  state: PlayerState,
  now: Date = new Date()
) => lessonProgress.add(completionFromPlayer(lesson, state, now));

/**
 * Stores a recall quiz: one completion record, and a card update for every
 * line that was failed or already had a card.
 */
export const recordRecall = async (
  lesson: Lesson,
  state: RecallState,
  now: Date = new Date()
): Promise<{ completion: LessonCompletion; cards: LessonLineCard[] }> => {
  const completion = completionFromRecall(lesson, state, now);
  await lessonProgress.add(completion);
  const cards: LessonLineCard[] = [];
  for (const r of state.results) {
    const id = lessonCardId(lesson.id, r.lineId);
    const existing = await getRecord<unknown>(COLLECTIONS.srsCards, id);
    const prev =
      existing && isLessonLineCard(existing.data) ? existing.data : undefined;
    const next = scheduleLine(
      prev,
      { lessonId: lesson.id, lineId: r.lineId, errors: r.errors },
      now
    );
    if (next) {
      await putRecord(COLLECTIONS.srsCards, id, next);
      cards.push(next);
    }
  }
  return { completion, cards };
};
