// Finishing a game review marks the day as a training day (the "activity"
// record shared with puzzles, lessons and play; see docs/STORAGE.md).
import { COLLECTIONS, getRecord, putRecord } from "@/lib/storage";
import {
  activityHasKind,
  localDateKey,
  mergeActivityDay,
} from "@/lib/puzzles/attempts";

export const REVIEW_ACTIVITY_KIND = "review";

/** Marks today as a training day for reviews. Writes at most once a day; never throws. */
export const recordReviewActivity = async (now: Date = new Date()) => {
  try {
    const day = localDateKey(now);
    const existing = await getRecord<unknown>(COLLECTIONS.activity, day);
    if (activityHasKind(existing?.data, REVIEW_ACTIVITY_KIND)) return;
    await putRecord(
      COLLECTIONS.activity,
      day,
      mergeActivityDay(existing?.data, day, REVIEW_ACTIVITY_KIND)
    );
  } catch (error) {
    console.error("Could not record the review day", error);
  }
};
