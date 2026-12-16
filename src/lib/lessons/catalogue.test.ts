import { describe, expect, it } from "vitest";
import {
  coursesForOpeningTags,
  findCourse,
  findLessonEntry,
  groupCourses,
  nextLessonEntry,
} from "./catalogue";
import { CATALOGUE_FORMAT, Catalogue, CatalogueCourse } from "./types";

const course = (
  id: string,
  group: CatalogueCourse["group"],
  order: number,
  tags?: string[]
): CatalogueCourse => ({
  id,
  title: id,
  summary: "s",
  group,
  level: "beginner",
  order,
  ...(tags ? { openingTags: tags } : {}),
  lessons: [
    { id: `${id}.one`, title: "One", file: `${id}/one.json` },
    { id: `${id}.two`, title: "Two", file: `${id}/two.json` },
  ],
});

const catalogue: Catalogue = {
  format: CATALOGUE_FORMAT,
  schemaVersion: 1,
  courses: [
    course("b-open", "openings", 2),
    course("a-open", "openings", 1, ["Italian_Game"]),
    course("rules", "principles", 1),
  ],
};

describe("catalogue helpers", () => {
  it("groups courses in the fixed order and sorts them", () => {
    const groups = groupCourses(catalogue);
    expect(groups.map((g) => g.group)).toEqual([
      "openings",
      "principles",
      "tactics",
      "middlegame",
      "endgames",
    ]);
    expect(groups[0].title).toBe("Openings");
    expect(groups[0].courses.map((c) => c.id)).toEqual(["a-open", "b-open"]);
    expect(groups[2].courses).toEqual([]);
  });

  it("finds courses, lessons and the next lesson", () => {
    expect(findCourse(catalogue, "rules")?.id).toBe("rules");
    expect(findLessonEntry(catalogue, "rules.two")).toMatchObject({
      index: 1,
      course: { id: "rules" },
    });
    expect(findLessonEntry(catalogue, "nope.x")).toBeUndefined();
    expect(nextLessonEntry(catalogue, "rules.one")?.id).toBe("rules.two");
    expect(nextLessonEntry(catalogue, "rules.two")).toBeUndefined();
  });

  it("matches opening tags", () => {
    expect(
      coursesForOpeningTags(catalogue, ["Italian_Game", "Other"]).map(
        (c) => c.id
      )
    ).toEqual(["a-open"]);
  });
});
