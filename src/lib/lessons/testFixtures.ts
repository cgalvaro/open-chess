// Small lessons for the tests. Not used by the app.
import { buildLesson, CourseSource } from "./build";
import type { Lesson } from "./types";

/** White learner: 1.e4 e5 2.Nf3 Nc6 3.Bc4, plus a second short line. */
export const fixtureLesson = (): Lesson =>
  buildLesson("test-course", {
    slug: "basics",
    title: "Basics",
    goal: "Test lesson.",
    side: "white",
    lines: [
      {
        id: "main",
        title: "Main",
        moves: [
          {
            move: "e4",
            text: "Centre pawn.",
            alternatives: [{ move: "d4", note: "Also fine." }],
            mistakes: [
              { move: "g4", why: "Weakens the king.", refutation: "d5" },
            ],
          },
          { move: "e5", text: "Black answers." },
          { move: "Nf3", text: "Develop.", arrows: "f3e5" },
          { move: "Nc6", text: "Defend." },
          { move: "Bc4", text: "Aim at f7.", squares: "f7:key" },
        ],
      },
      {
        id: "second",
        title: "Second",
        moves: [
          { move: "d4", text: "Other centre pawn." },
          { move: "d5", text: "Black answers." },
          { move: "c4", text: "Queen's gambit." },
        ],
      },
    ],
    takeaways: ["Centre first."],
  });

/** Black learner whose line starts with an opponent move. */
export const fixtureBlackLesson = (): Lesson =>
  buildLesson("test-course", {
    slug: "black",
    title: "Black",
    goal: "Test lesson for Black.",
    side: "black",
    lines: [
      {
        id: "main",
        title: "Main",
        moves: [
          { move: "e4", text: "White starts." },
          { move: "e5", text: "Answer." },
          { move: "Nf3", text: "White attacks." },
          { move: "Nc6", text: "Defend." },
        ],
      },
    ],
    takeaways: ["Defend e5."],
  });

export const fixtureCourse: CourseSource = {
  id: "test-course",
  title: "Test course",
  summary: "For tests.",
  group: "principles",
  level: "beginner",
  order: 2,
  lessons: [],
};
