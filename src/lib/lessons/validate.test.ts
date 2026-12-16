import { describe, expect, it } from "vitest";
import {
  checkLessonMoves,
  lessonFilePath,
  validateCatalogue,
  validateLesson,
} from "./validate";
import { fixtureLesson } from "./testFixtures";
import { CATALOGUE_FORMAT, LESSON_SCHEMA_VERSION } from "./types";

const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v));

describe("validateLesson", () => {
  it("accepts a built lesson", () => {
    const r = validateLesson(fixtureLesson());
    expect(r.errors).toEqual([]);
    expect(r.ok).toBe(true);
  });

  it("rejects non-objects and wrong format or version", () => {
    expect(validateLesson(null).ok).toBe(false);
    const l = clone(fixtureLesson()) as unknown as Record<string, unknown>;
    l.format = "other";
    l.schemaVersion = 99;
    const r = validateLesson(l);
    expect(r.errors.join("\n")).toMatch(/format/);
    expect(r.errors.join("\n")).toMatch(/schemaVersion/);
  });

  it("enforces ids, text limits, dashes and unknown fields", () => {
    const l = clone(fixtureLesson());
    l.id = "Bad Id";
    l.lines[0].steps[0].text = "x".repeat(221);
    l.lines[0].steps[2].text = "Develop — now";
    l.lines[0].steps[0].mistakes![0].why = "y".repeat(201);
    (l as unknown as Record<string, unknown>).extra = 1;
    const errors = validateLesson(l).errors.join("\n");
    expect(errors).toMatch(/\.id: must match/);
    expect(errors).toMatch(/221 characters, limit 220/);
    expect(errors).toMatch(/em or en dash/);
    expect(errors).toMatch(/201 characters, limit 200/);
    expect(errors).toMatch(/extra: unknown field/);
  });

  it("checks lesson id prefix, takeaways and recall", () => {
    const l = clone(fixtureLesson());
    l.id = "other-course.basics";
    l.takeaways = ["a", "b", "c", "d"];
    l.recall = ["main", "nope", "main"];
    const errors = validateLesson(l).errors.join("\n");
    expect(errors).toMatch(/must start with the course id/);
    expect(errors).toMatch(/1 to 3 items/);
    expect(errors).toMatch(/recall\[1\]/);
    expect(errors).toMatch(/duplicates/);
  });

  it("keeps learner-only fields off opponent steps", () => {
    const l = clone(fixtureLesson());
    const opp = l.lines[0].steps[1];
    opp.alternatives = [{ san: "e6", uci: "e7e6", note: "x" }];
    opp.practical = { margin: 100, reason: "x" };
    l.lines[0].steps[0].opponentMistake = {};
    const errors = validateLesson(l).errors.join("\n");
    expect(errors).toMatch(/alternatives: only on learner steps/);
    expect(errors).toMatch(/practical: only on learner steps/);
    expect(errors).toMatch(/opponentMistake: only on opponent steps/);
  });

  it("checks arrows, squares, mistakes and practical margins", () => {
    const l = clone(fixtureLesson());
    const s = l.lines[0].steps[0];
    s.arrows = [{ from: "z9", to: "e4", kind: "nice" as never }];
    s.squares = [{ square: "e4", kind: "bright" as never }];
    s.mistakes![0].refutation = [];
    s.mistakes![0].minLoss = -1;
    s.practical = { margin: 0, reason: "" };
    const errors = validateLesson(l).errors.join("\n");
    expect(errors).toMatch(/arrows\[0\]\.from/);
    expect(errors).toMatch(/arrows\[0\]\.kind/);
    expect(errors).toMatch(/squares\[0\]\.kind/);
    expect(errors).toMatch(/refutation: must have at least one move/);
    expect(errors).toMatch(/minLoss: must be a positive number/);
    expect(errors).toMatch(/practical\.margin/);
    expect(errors).toMatch(/practical\.reason/);
  });

  it("needs at least one learner step and unique line ids", () => {
    const l = clone(fixtureLesson());
    l.lines[1].id = "main";
    l.lines[1].steps = l.lines[1].steps.filter((s) => s.side !== "white");
    const errors = validateLesson(l).errors.join("\n");
    expect(errors).toMatch(/duplicate line id/);
    expect(errors).toMatch(/has no learner step/);
  });
});

describe("checkLessonMoves", () => {
  it("passes a built lesson", () => {
    expect(checkLessonMoves(fixtureLesson())).toEqual([]);
  });

  it("finds broken FENs, SAN, UCI and refutations", () => {
    const l = clone(fixtureLesson());
    l.lines[0].steps[0].uci = "e2e3";
    l.lines[0].steps[0].mistakes![0].refutation[0].san = "Qxh9";
    l.lines[0].steps[0].alternatives![0].san = "e4";
    l.lines[1].steps[1].fen = l.lines[1].steps[0].fen;
    const errors = checkLessonMoves(l).join("\n");
    expect(errors).toMatch(/UCI is e2e3, expected e2e4/);
    expect(errors).toMatch(/refutation move 1: Qxh9 is not legal/);
    expect(errors).toMatch(
      /alternative .* repeats a move|UCI is d2d4, expected e2e4/
    );
    expect(errors).toMatch(/second step 2 .*fen is/);
  });

  it("reports wrong side, SAN spelling and invalid FENs", () => {
    const l = clone(fixtureLesson());
    l.lines[0].steps[0].side = "black";
    l.lines[0].steps[2].san = "Ngf3";
    expect(checkLessonMoves(l).join("\n")).toMatch(/side should be white/);
    expect(checkLessonMoves(l).join("\n")).toMatch(/SAN should be written Nf3/);
    const bad = clone(fixtureLesson());
    bad.startFen = "not a fen";
    expect(checkLessonMoves(bad)).toEqual([
      "test-course.basics.startFen: invalid FEN",
    ]);
    const badLine = clone(fixtureLesson());
    badLine.lines[0].startFen = "nope";
    expect(checkLessonMoves(badLine).join("\n")).toMatch(
      /main.startFen: invalid FEN/
    );
  });

  it("flags a mistake equal to the expected move", () => {
    const l = clone(fixtureLesson());
    l.lines[0].steps[0].mistakes![0] = {
      ...l.lines[0].steps[0].mistakes![0],
      san: "e4",
      uci: "e2e4",
      refutation: [{ san: "e5", uci: "e7e5" }],
    };
    expect(checkLessonMoves(l).join("\n")).toMatch(/repeats the expected move/);
  });
});

describe("validateCatalogue", () => {
  const catalogue = () => ({
    format: CATALOGUE_FORMAT,
    schemaVersion: LESSON_SCHEMA_VERSION,
    courses: [
      {
        id: "test-course",
        title: "Test",
        summary: "Summary.",
        group: "principles",
        level: "beginner",
        order: 1,
        openingTags: ["Italian_Game"],
        lessons: [
          {
            id: "test-course.basics",
            title: "Basics",
            file: "test-course/basics.json",
          },
        ],
      },
    ],
  });

  it("accepts a valid catalogue", () => {
    expect(validateCatalogue(catalogue()).errors).toEqual([]);
  });

  it("rejects bad groups, files, ids and tags", () => {
    const c = catalogue() as unknown as { courses: Record<string, unknown>[] };
    c.courses[0].group = "openers";
    c.courses[0].openingTags = ["Italian Game"];
    c.courses[0].order = "1";
    c.courses[0].lessons = [
      { id: "other.basics", title: "Basics", file: "x.json" },
      { id: "other.basics", title: "Basics", file: "other/basics.json" },
    ];
    c.courses.push({ ...c.courses[0] });
    const errors = validateCatalogue(c).errors.join("\n");
    expect(errors).toMatch(/group: must be one of/);
    expect(errors).toMatch(/openingTags\[0\]/);
    expect(errors).toMatch(/order: must be a number/);
    expect(errors).toMatch(/must start with the course id/);
    expect(errors).toMatch(/file: must be "other\/basics.json"/);
    expect(errors).toMatch(/duplicate lesson id/);
    expect(errors).toMatch(/duplicate course id/);
    expect(validateCatalogue([]).ok).toBe(false);
  });

  it("maps lesson ids to files", () => {
    expect(lessonFilePath("italian-game.fried-liver")).toBe(
      "italian-game/fried-liver.json"
    );
  });
});
