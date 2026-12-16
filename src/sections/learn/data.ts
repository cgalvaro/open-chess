// Storage writes of the Learn feature, all through src/lib/storage.
//
// - "lessonProgress": completion records (recordLessonCompletion, recordRecall
//   in @/lib/lessons) and one mutable "position:<lessonId>" record per lesson
//   for resuming (see src/lib/lessons/learnPlan.ts).
// - "srsCards": recall cards, through recordRecall.
// - "activity": the day record shared with puzzles, id "YYYY-MM-DD"; Learn
//   adds "lessons" to its kinds.
import { COLLECTIONS, getRecord, putRecord } from "@/lib/storage";
import type { Lesson, PlayerState } from "@/lib/lessons";
import { positionFromPlayer, positionId } from "@/lib/lessons/learnPlan";
import {
  activityHasKind,
  localDateKey,
  mergeActivityDay,
} from "@/lib/puzzles/attempts";

export const ACTIVITY_KIND = "lessons";

/** Marks today as a training day for Learn. Writes only once a day. */
export const recordLearnActivity = async (now: Date = new Date()) => {
  const day = localDateKey(now);
  const existing = await getRecord<unknown>(COLLECTIONS.activity, day);
  if (activityHasKind(existing?.data, ACTIVITY_KIND)) return;
  await putRecord(
    COLLECTIONS.activity,
    day,
    mergeActivityDay(existing?.data, day, ACTIVITY_KIND)
  );
};

/** Remembers where the owner is in a lesson, for "Continue". */
export const saveLessonPosition = (
  lesson: Lesson,
  state: PlayerState,
  now: Date = new Date()
) =>
  putRecord(
    COLLECTIONS.lessonProgress,
    positionId(lesson.id),
    positionFromPlayer(lesson, state, now)
  );
