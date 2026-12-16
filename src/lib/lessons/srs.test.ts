import { describe, expect, it } from "vitest";
import {
  SRS_INTERVALS_DAYS,
  SRS_MAX_BOX,
  dueDate,
  dueLessonCards,
  groupDueByLesson,
  isDue,
  isLessonLineCard,
  lessonCardId,
  scheduleLine,
} from "./srs";
import type { StoredRecord } from "@/lib/storage";

const now = new Date(2026, 11, 15, 10, 30);
const line = { lessonId: "italian-game.pianissimo", lineId: "main" };

const rec = (id: string, data: unknown): StoredRecord<unknown> => ({
  collection: "srsCards",
  id,
  data,
  updatedAt: now.toISOString(),
  deviceId: "d",
});

describe("lesson spaced repetition", () => {
  it("creates no card for a passed line without history", () => {
    expect(
      scheduleLine(undefined, { ...line, errors: 0 }, now)
    ).toBeUndefined();
  });

  it("creates a box 1 card due tomorrow for a failed line", () => {
    const card = scheduleLine(undefined, { ...line, errors: 2 }, now)!;
    expect(card).toMatchObject({
      v: 1,
      kind: "lessonLine",
      box: 1,
      lapses: 1,
      reviews: 1,
    });
    expect(card.due).toBe(new Date(2026, 11, 16).toISOString());
    expect(card.lastReviewedAt).toBe(now.toISOString());
    expect(isDue(card, now)).toBe(false);
    expect(isDue(card, new Date(2026, 11, 16, 0, 1))).toBe(true);
  });

  it("moves up a box on success and back to 1 on failure", () => {
    let card = scheduleLine(undefined, { ...line, errors: 1 }, now)!;
    for (let box = 2; box <= SRS_MAX_BOX + 1; box++) {
      card = scheduleLine(card, { ...line, errors: 0 }, now)!;
      expect(card.box).toBe(Math.min(box, SRS_MAX_BOX));
    }
    expect(card.due).toBe(
      dueDate(now, SRS_INTERVALS_DAYS[SRS_MAX_BOX]).toISOString()
    );
    card = scheduleLine(card, { ...line, errors: 1 }, now)!;
    expect(card).toMatchObject({ box: 1, lapses: 2 });
    expect(card.reviews).toBe(SRS_MAX_BOX + 2);
  });

  it("lists due lesson cards only, oldest first, and groups them", () => {
    const due1 = {
      ...scheduleLine(
        undefined,
        { ...line, errors: 1 },
        new Date(2026, 11, 1)
      )!,
    };
    const due2 = {
      ...scheduleLine(
        undefined,
        { lessonId: "a.b", lineId: "x", errors: 1 },
        new Date(2026, 11, 10)
      )!,
    };
    const later = scheduleLine(
      undefined,
      { lessonId: "a.b", lineId: "y", errors: 1 },
      now
    )!;
    const records = [
      rec(lessonCardId("a.b", "x"), due2),
      rec("puzzle:1", { kind: "puzzle", due: "2000-01-01" }),
      rec(lessonCardId(line.lessonId, "main"), due1),
      rec(lessonCardId("a.b", "y"), later),
    ];
    const due = dueLessonCards(records, now);
    expect(due.map((c) => c.lineId)).toEqual(["main", "x"]);
    expect([...groupDueByLesson(due).entries()]).toEqual([
      [line.lessonId, ["main"]],
      ["a.b", ["x"]],
    ]);
    expect(isLessonLineCard(null)).toBe(false);
    expect(lessonCardId("a.b", "c")).toBe("lessonLine:a.b:c");
  });
});
