import "fake-indexeddb/auto";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { resetStorageForTests } from "@/lib/storage/testing";
import {
  COLLECTIONS,
  StoredRecord,
  listRecords,
  mergeRecordSets,
  putRecord,
} from "@/lib/storage";
import {
  LessonCompletion,
  completionFromPlayer,
  completionFromRecall,
  recordLessonCompletion,
  recordRecall,
  summariseCourse,
  summariseLesson,
} from "./progress";
import { autoPlayOpponent, startLesson, submitMove } from "./player";
import {
  recallAutoPlay,
  recallMove,
  recallNextLine,
  startRecall,
} from "./recall";
import { fixtureLesson } from "./testFixtures";
import { lessonCardId, LessonLineCard } from "./srs";
import type { CatalogueCourse } from "./types";

const lesson = fixtureLesson();
const now = new Date(2026, 11, 15, 9);

const playLesson = () => {
  let s = startLesson(lesson);
  s = submitMove(lesson, s, "a3").state;
  for (const san of ["e4", "Nf3", "Bc4"]) {
    s = submitMove(lesson, s, san).state;
    s = autoPlayOpponent(lesson, s).state;
  }
  return s;
};

/** Recall with errors on "main" only. */
const playRecall = (mainErrors: boolean) => {
  let s = startRecall(lesson);
  if (mainErrors) s = recallMove(lesson, s, "a3").state;
  for (const san of ["e4", "Nf3", "Bc4"]) {
    s = recallMove(lesson, s, san).state;
    s = recallAutoPlay(lesson, s);
  }
  s = recallNextLine(lesson, s);
  s = recallMove(lesson, s, "d4").state;
  s = recallAutoPlay(lesson, s);
  s = recallMove(lesson, s, "c4").state;
  return recallNextLine(lesson, s);
};

const rec = (
  id: string,
  data: LessonCompletion,
  deviceId = "a"
): StoredRecord<unknown> => ({
  collection: COLLECTIONS.lessonProgress,
  id,
  data,
  updatedAt: data.at,
  deviceId,
});

describe("lesson progress (pure)", () => {
  it("turns a player run and a recall into completion records", () => {
    const c = completionFromPlayer(lesson, playLesson(), now);
    expect(c).toEqual({
      v: 1,
      kind: "lesson",
      lessonId: lesson.id,
      courseId: "test-course",
      at: now.toISOString(),
      errors: 1,
      lines: [{ lineId: "main", errors: 1 }],
    });
    const r = completionFromRecall(lesson, playRecall(true), now);
    expect(r).toMatchObject({ kind: "recall", errors: 1 });
    expect(r.lines).toEqual([
      { lineId: "main", errors: 1 },
      { lineId: "second", errors: 0 },
    ]);
  });

  it("summarises a lesson and a course from records of two devices", () => {
    const a = [
      rec(
        "1",
        completionFromPlayer(lesson, playLesson(), new Date(2026, 11, 1)),
        "a"
      ),
      rec(
        "2",
        completionFromRecall(lesson, playRecall(true), new Date(2026, 11, 2)),
        "a"
      ),
    ];
    const b = [
      rec(
        "3",
        completionFromRecall(lesson, playRecall(false), new Date(2026, 11, 3)),
        "b"
      ),
      rec("x", { kind: "other" } as unknown as LessonCompletion, "b"),
    ];
    const merged = mergeRecordSets(a, b);
    const s = summariseLesson(merged, lesson.id);
    expect(s).toMatchObject({
      completed: true,
      timesCompleted: 1,
      lastErrors: 1,
      recallCount: 2,
      lastRecallPassed: true,
    });
    expect(s.firstCompletedAt).toBe(new Date(2026, 11, 1).toISOString());

    const course: CatalogueCourse = {
      id: "test-course",
      title: "T",
      summary: "S",
      group: "principles",
      level: "beginner",
      order: 1,
      lessons: [
        { id: lesson.id, title: "Basics", file: "test-course/basics.json" },
        {
          id: "test-course.next",
          title: "Next",
          file: "test-course/next.json",
        },
      ],
    };
    const cs = summariseCourse(course, merged);
    expect(cs).toMatchObject({
      total: 2,
      completed: 1,
      ratio: 0.5,
      nextLessonId: "test-course.next",
    });
    expect(summariseCourse({ ...course, lessons: [] }, merged).ratio).toBe(0);
    expect(summariseLesson([], "x")).toMatchObject({
      completed: false,
      recallCount: 0,
    });
  });
});

describe("lesson progress (storage)", () => {
  beforeEach(resetStorageForTests);
  afterEach(resetStorageForTests);

  it("adds immutable completion records", async () => {
    await recordLessonCompletion(lesson, playLesson(), now);
    await recordLessonCompletion(lesson, playLesson(), now);
    const all = await listRecords<LessonCompletion>(COLLECTIONS.lessonProgress);
    expect(all).toHaveLength(2);
    expect(new Set(all.map((r) => r.id)).size).toBe(2);
  });

  it("creates and updates cards for failed lines only", async () => {
    const first = await recordRecall(lesson, playRecall(true), now);
    expect(first.cards.map((c) => c.lineId)).toEqual(["main"]);
    let cards = await listRecords<LessonLineCard>(COLLECTIONS.srsCards);
    expect(cards.map((c) => c.id)).toEqual([lessonCardId(lesson.id, "main")]);
    expect(cards[0].data.box).toBe(1);

    const later = new Date(2026, 11, 16, 9);
    const second = await recordRecall(lesson, playRecall(false), later);
    expect(second.cards).toHaveLength(1);
    cards = await listRecords<LessonLineCard>(COLLECTIONS.srsCards);
    expect(cards).toHaveLength(1);
    expect(cards[0].data).toMatchObject({ box: 2, reviews: 2, lapses: 1 });
    expect(await listRecords(COLLECTIONS.lessonProgress)).toHaveLength(2);
  });

  it("ignores a foreign card with the same id", async () => {
    await putRecord(COLLECTIONS.srsCards, lessonCardId(lesson.id, "main"), {
      kind: "other",
    });
    const r = await recordRecall(lesson, playRecall(false), now);
    expect(r.cards).toEqual([]);
  });
});
