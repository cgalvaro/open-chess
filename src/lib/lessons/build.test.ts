import { describe, expect, it } from "vitest";
import {
  LessonBuildError,
  buildCatalogue,
  buildLesson,
  fenAfterMoves,
  parseArrows,
  parseSquares,
  toJson,
} from "./build";
import { fixtureCourse, fixtureLesson } from "./testFixtures";
import { STARTING_FEN } from "./types";
import { validateCatalogue } from "./validate";

describe("lesson build", () => {
  it("fills FEN, side and UCI for every step", () => {
    const l = fixtureLesson();
    const [s1, s2] = l.lines[0].steps;
    expect(s1).toMatchObject({
      fen: STARTING_FEN,
      side: "white",
      san: "e4",
      uci: "e2e4",
    });
    expect(s2.side).toBe("black");
    expect(s2.fen).toBe(
      "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1"
    );
    expect(s1.mistakes?.[0]).toMatchObject({
      san: "g4",
      uci: "g2g4",
      refutation: [{ san: "d5", uci: "d7d5" }],
    });
    expect(s1.alternatives?.[0]).toEqual({
      san: "d4",
      uci: "d2d4",
      note: "Also fine.",
    });
    expect(l.recall).toEqual(["main", "second"]);
    expect(Object.keys(s1).slice(0, 5)).toEqual([
      "fen",
      "side",
      "san",
      "uci",
      "text",
    ]);
  });

  it("parses arrow and square shorthands", () => {
    expect(parseArrows("c4f7 d2d4:best")).toEqual([
      { from: "c4", to: "f7" },
      { from: "d2", to: "d4", kind: "best" },
    ]);
    expect(parseArrows([{ from: "a1", to: "a2" }])).toEqual([
      { from: "a1", to: "a2" },
    ]);
    expect(parseArrows(undefined)).toBeUndefined();
    expect(() => parseArrows("c4")).toThrow(LessonBuildError);
    expect(parseSquares("f7:bad e5:key")).toEqual([
      { square: "f7", kind: "bad" },
      { square: "e5", kind: "key" },
    ]);
    expect(() => parseSquares("f7")).toThrow(LessonBuildError);
    expect(parseSquares(undefined)).toBeUndefined();
  });

  it("supports start moves, practical margins and opponent mistakes", () => {
    const l = buildLesson("c", {
      slug: "s",
      title: "T",
      goal: "G",
      side: "black",
      startMoves: "e4",
      lines: [
        {
          id: "a",
          title: "A",
          startMoves: "e5 Nf3",
          minEndEval: 20,
          moves: [
            {
              move: "f6",
              text: "Bad.",
              practical: { margin: 200, reason: "Test." },
            },
            { move: "Nxe5", text: "Take.", opponentMistake: true },
          ],
        },
      ],
      takeaways: ["x"],
      recall: ["a"],
      openingTags: ["Damiano_Defense"],
    });
    expect(l.startFen).toBe(fenAfterMoves(STARTING_FEN, "e4", "t"));
    expect(l.lines[0].startFen).toBe(
      fenAfterMoves(STARTING_FEN, "e4 e5 Nf3", "t")
    );
    expect(l.lines[0].minEndEval).toBe(20);
    expect(l.lines[0].steps[0].practical?.margin).toBe(200);
    expect(l.lines[0].steps[1].opponentMistake).toEqual({});
    expect(l.openingTags).toEqual(["Damiano_Defense"]);
  });

  it("throws on illegal moves with the place in the message", () => {
    expect(() =>
      buildLesson("c", {
        slug: "s",
        title: "T",
        goal: "G",
        side: "white",
        lines: [{ id: "a", title: "A", moves: [{ move: "e5", text: "x" }] }],
        takeaways: ["x"],
      })
    ).toThrow(/c.s\/a move 1: e5 is illegal/);
  });

  it("builds a valid catalogue", () => {
    const { catalogue, lessons } = buildCatalogue([
      {
        ...fixtureCourse,
        lessons: [
          {
            slug: "one",
            title: "One",
            goal: "G",
            side: "white",
            lines: [
              { id: "a", title: "A", moves: [{ move: "e4", text: "x" }] },
            ],
            takeaways: ["x"],
          },
        ],
      },
    ]);
    expect(lessons.map((l) => l.id)).toEqual(["test-course.one"]);
    expect(catalogue.courses[0].lessons[0]).toEqual({
      id: "test-course.one",
      title: "One",
      file: "test-course/one.json",
    });
    expect(validateCatalogue(catalogue).ok).toBe(true);
    expect(toJson({ a: 1 })).toBe('{\n  "a": 1\n}\n');
  });
});
