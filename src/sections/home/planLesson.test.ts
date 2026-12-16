import { describe, expect, it } from "vitest";
import { lessonPlanRow } from "./planLesson";

const base = {
  title: "Take the centre",
  where: "Opening principles, lesson 1 of 6",
  kind: "next" as const,
  reviews: 0,
  doneToday: false,
};

describe("Home plan lesson row", () => {
  it("never pairs the next lesson's title with Done", () => {
    const row = lessonPlanRow({ ...base, doneToday: true });
    expect(row.state).toBe("done");
    expect(row.title).not.toBe(base.title);
    expect(row.title).toBe("Lesson done today");
    expect(row.meta).toBe("Next: Take the centre");
  });

  it("keeps a half-played lesson in progress after another was finished", () => {
    const row = lessonPlanRow({
      ...base,
      title: "The quiet Italian: c3 and d3",
      where: "Italian Game, step 7 of 19",
      kind: "continue",
      doneToday: true,
    });
    expect(row).toMatchObject({
      title: "The quiet Italian: c3 and d3",
      state: "going",
      chip: "In progress",
    });
  });

  it("shows To do before any lesson today, and reviews first", () => {
    expect(lessonPlanRow(base)).toMatchObject({ state: "todo", chip: "To do" });
    expect(
      lessonPlanRow({ ...base, reviews: 1, doneToday: true })
    ).toMatchObject({ state: "due", chip: "1 line to review", review: true });
    expect(lessonPlanRow({ ...base, reviews: 3 }).chip).toBe(
      "3 lines to review"
    );
  });
});
