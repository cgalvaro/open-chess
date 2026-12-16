import { describe, expect, it } from "vitest";
import type { StoredRecord } from "@/lib/storage";
import {
  courseStatus,
  openPositions,
  positionFromPlayer,
  positionId,
  previewFen,
  recommendNext,
  resumeLesson,
  stepOrdinal,
} from "./learnPlan";
import { advance, startLesson, submitMove } from "./player";
import { completionFromPlayer } from "./progress";
import { scheduleLine } from "./srs";
import { fixtureBlackLesson, fixtureLesson } from "./testFixtures";
import type { Catalogue, CatalogueCourse } from "./types";

const lesson = fixtureLesson();
const t = (h: number) => new Date(2026, 11, 15, h);

const rec = (id: string, data: unknown): StoredRecord<unknown> =>
  ({ id, data, updatedAt: "", deviceId: "d", rev: 1 }) as never;

const course = (
  id: string,
  group: CatalogueCourse["group"],
  lessons: string[],
  order = 1
): CatalogueCourse => ({
  id,
  title: id,
  summary: "s",
  group,
  level: "beginner",
  order,
  lessons: lessons.map((l) => ({
    id: `${id}.${l}`,
    title: l,
    file: `${id}/${l}.json`,
  })),
});

const catalogue: Catalogue = {
  format: "chess.daro-lesson-catalogue",
  schemaVersion: 1,
  courses: [
    course("italian", "openings", ["a", "b"]),
    course("test-course", "principles", ["basics", "black"]),
    course("ends", "endgames", ["k"]),
  ],
};

describe("resumeLesson", () => {
  it("rebuilds the player state at a stored position", () => {
    let s = startLesson(lesson);
    s = submitMove(lesson, s, "e4").state;
    s = advance(lesson, s); // e5
    const p = positionFromPlayer(lesson, s, t(9));
    const r = resumeLesson(lesson, p);
    expect(r.lineIndex).toBe(0);
    expect(r.stepIndex).toBe(2);
    expect(r.status).toBe("learner");
  });

  it("keeps the results of earlier lines and starts over on a bad position", () => {
    const r = resumeLesson(lesson, {
      lineIndex: 1,
      stepIndex: 1,
      results: [{ lineId: "main", errors: 2 }],
    });
    expect(r.results).toEqual([{ lineId: "main", errors: 2 }]);
    expect(r.status).toBe("opponent");
    const bad = resumeLesson(lesson, {
      lineIndex: 9,
      stepIndex: 0,
      results: [],
    });
    expect(bad.lineIndex).toBe(0);
    expect(bad.stepIndex).toBe(0);
  });

  it("a position at the end of a line is lineDone with that line's result", () => {
    const r = resumeLesson(lesson, { lineIndex: 0, stepIndex: 5, results: [] });
    expect(r.status).toBe("lineDone");
    expect(r.results).toEqual([{ lineId: "main", errors: 0 }]);
  });
});

describe("open positions", () => {
  it("drops positions older than a finished run of the lesson", () => {
    const s = advance(lesson, startLesson(lesson));
    const p = positionFromPlayer(lesson, s, t(9));
    const records = [rec(positionId(lesson.id), p)];
    expect(openPositions(records)).toHaveLength(1);
    const done = completionFromPlayer(lesson, s, t(10));
    expect(openPositions([...records, rec("x", done)])).toHaveLength(0);
  });

  it("ignores a position at the very start", () => {
    const p = positionFromPlayer(lesson, startLesson(lesson), t(9));
    expect(openPositions([rec("p", p)])).toHaveLength(0);
  });
});

describe("courseStatus and recommendNext", () => {
  const done = (id: string, h: number) =>
    rec(`c-${id}-${h}`, {
      v: 1,
      kind: "lesson",
      lessonId: id,
      courseId: id.split(".")[0],
      at: t(h).toISOString(),
      errors: 0,
      lines: [],
    });

  it("starts a beginner with the first Principles course", () => {
    const r = recommendNext(catalogue, [], []);
    expect(r).toMatchObject({
      kind: "next",
      lessonId: "test-course.basics",
      index: 0,
      first: true,
    });
  });

  it("then the next lesson of the course trained last", () => {
    const r = recommendNext(
      catalogue,
      [done("test-course.basics", 9), done("italian.a", 10)],
      []
    );
    expect(r).toMatchObject({
      kind: "next",
      lessonId: "italian.b",
      first: false,
    });
  });

  it("puts due reviews before new lessons and an open lesson before both", () => {
    const card = scheduleLine(
      undefined,
      { lessonId: "italian.a", lineId: "main", errors: 1 },
      t(8)
    )!;
    const r = recommendNext(catalogue, [done("italian.a", 9)], [card]);
    expect(r).toEqual({ kind: "review", count: 1, lessons: 1 });

    const black = fixtureBlackLesson();
    const s = advance(black, startLesson(black));
    const pos = positionFromPlayer(black, s, t(11));
    const r2 = recommendNext(
      catalogue,
      [done("italian.a", 9), rec(positionId(black.id), pos)],
      [card]
    );
    expect(r2).toMatchObject({
      kind: "continue",
      lessonId: "test-course.black",
      index: 1,
    });
  });

  it("describes each course: next, review, done", () => {
    const c = catalogue.courses[2];
    expect(courseStatus(c, [], []).action).toEqual({
      kind: "next",
      lessonId: "ends.k",
      index: 0,
    });
    const status = courseStatus(c, [done("ends.k", 9)], []);
    expect(status.action).toEqual({ kind: "done" });
    expect(status.completed).toBe(1);
    expect(status.lastAt).toBe(t(9).toISOString());
    const card = scheduleLine(
      undefined,
      { lessonId: "ends.k", lineId: "x", errors: 2 },
      t(8)
    )!;
    expect(courseStatus(c, [done("ends.k", 9)], [card]).action).toEqual({
      kind: "review",
      count: 1,
      lessonIds: ["ends.k"],
    });
  });

  it("says all done when every lesson is finished", () => {
    const all = catalogue.courses.flatMap((c) =>
      c.lessons.map((l, i) => done(l.id, 9 + i))
    );
    expect(recommendNext(catalogue, all, [])).toEqual({ kind: "allDone" });
  });
});

describe("counting and previews", () => {
  it("numbers steps across lines", () => {
    expect(stepOrdinal(lesson, 0, 0)).toEqual({ ordinal: 1, total: 8 });
    expect(stepOrdinal(lesson, 1, 2)).toEqual({ ordinal: 8, total: 8 });
  });

  it("plays a few moves in for an opening preview", () => {
    const fen = previewFen(lesson, 3);
    expect(fen.startsWith("rnbqkbnr/pppp1ppp/8/4p3/4P3/5N2/")).toBe(true);
  });
});
