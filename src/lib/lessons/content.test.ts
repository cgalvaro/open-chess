// Structural checks of the shipped lesson files, without the engine, so CI
// catches broken files. The engine checks run with `npm run verify:lessons`.
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";
import {
  checkLessonMoves,
  validateCatalogue,
  validateLesson,
} from "./validate";
import { buildCatalogue, toJson } from "./build";
import { COURSES } from "../../../scripts/lessons/courses";

const DIR = join(__dirname, "..", "..", "..", "public", "lessons");

const listJson = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) return listJson(p);
    return name.endsWith(".json") ? [p] : [];
  });

const read = (file: string): unknown => JSON.parse(readFileSync(file, "utf8"));

describe("shipped lesson files", () => {
  const catalogue = validateCatalogue(read(join(DIR, "catalogue.json")));

  it("has a valid catalogue", () => {
    expect(catalogue.errors).toEqual([]);
  });

  const files = listJson(DIR).filter((f) => !f.endsWith("catalogue.json"));

  it("lists every lesson file in the catalogue, and only existing files", () => {
    if (!catalogue.ok) return;
    const listed = catalogue.value.courses
      .flatMap((c) => c.lessons.map((l) => l.file))
      .sort();
    expect(
      files.map((f) => relative(DIR, f).split("\\").join("/")).sort()
    ).toEqual(listed);
  });

  it.each(files.map((f) => [relative(DIR, f), f]))(
    "%s is valid and legal",
    (_, file) => {
      const raw = read(file);
      const r = validateLesson(raw);
      expect(r.errors).toEqual([]);
      if (!r.ok) return;
      expect(checkLessonMoves(r.value)).toEqual([]);
      if (catalogue.ok) {
        const course = catalogue.value.courses.find(
          (c) => c.id === r.value.courseId
        );
        const entry = course?.lessons.find((l) => l.id === r.value.id);
        expect(entry?.title).toBe(r.value.title);
      }
    }
  );

  it("matches the course sources (run scripts/lessons/build-lessons.ts after editing them)", () => {
    const built = buildCatalogue(COURSES);
    // A Windows checkout may write the files with \r\n.
    const read = (file: string) =>
      readFileSync(file, "utf8").replace(/\r\n/g, "\n");
    expect(read(join(DIR, "catalogue.json"))).toBe(toJson(built.catalogue));
    for (const lesson of built.lessons) {
      const file = join(
        DIR,
        lesson.courseId,
        `${lesson.id.split(".")[1]}.json`
      );
      expect(read(file), file).toBe(toJson(lesson));
    }
  });
});
