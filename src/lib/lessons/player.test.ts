import { describe, expect, it } from "vitest";
import {
  advance,
  autoPlayOpponent,
  checkMove,
  currentFen,
  currentStep,
  fenAfter,
  isError,
  isFinished,
  lessonProgressRatio,
  nextLine,
  playOpponent,
  restartLine,
  revealMove,
  startLesson,
  submitMove,
  toUciMove,
  totalErrors,
} from "./player";
import { fixtureBlackLesson, fixtureLesson } from "./testFixtures";
import { STARTING_FEN } from "./types";

describe("lesson player", () => {
  const lesson = fixtureLesson();

  it("starts on the first learner step", () => {
    const s = startLesson(lesson);
    expect(s.status).toBe("learner");
    expect(currentStep(lesson, s)?.san).toBe("e4");
    expect(currentFen(lesson, s)).toBe(STARTING_FEN);
    expect(() => startLesson(lesson, 9)).toThrow();
  });

  it("classifies moves in every notation", () => {
    const step = lesson.lines[0].steps[0];
    expect(checkMove(step, "e2e4").kind).toBe("expected");
    expect(checkMove(step, "e4").kind).toBe("expected");
    expect(checkMove(step, { from: "e2", to: "e4" }).kind).toBe("expected");
    expect(checkMove(step, "d4").kind).toBe("alternative");
    const m = checkMove(step, "g4");
    expect(m.kind).toBe("mistake");
    if (m.kind === "mistake") expect(m.mistake.refutation[0].san).toBe("d5");
    expect(checkMove(step, "a3")).toMatchObject({ kind: "wrong", uci: "a2a3" });
    expect(checkMove(step, "e2e5").kind).toBe("illegal");
    expect(checkMove(step, "Qh5").kind).toBe("illegal");
    expect(isError(checkMove(step, "g4"))).toBe(true);
    expect(isError(checkMove(step, "d4"))).toBe(false);
    expect(toUciMove(STARTING_FEN, "Nf3")).toBe("g1f3");
  });

  it("counts errors, keeps the step on wrong moves, and advances on the right one", () => {
    let s = startLesson(lesson);
    let r = submitMove(lesson, s, "g4");
    expect(r.verdict.kind).toBe("mistake");
    expect(r.state.errors).toBe(1);
    expect(r.state.stepIndex).toBe(0);
    r = submitMove(lesson, r.state, "d4");
    expect(r.verdict.kind).toBe("alternative");
    expect(r.state.errors).toBe(1);
    r = submitMove(lesson, r.state, "h4");
    expect(r.state.errors).toBe(2);
    r = submitMove(lesson, r.state, "e9");
    expect(r.verdict.kind).toBe("illegal");
    expect(r.state.errors).toBe(2);
    r = submitMove(lesson, r.state, "e4");
    s = r.state;
    expect(s.status).toBe("opponent");
    expect(s.last?.kind).toBe("expected");
    expect(() => submitMove(lesson, s, "e5")).toThrow();
  });

  it("plays opponent steps one by one or all at once", () => {
    let s = submitMove(lesson, startLesson(lesson), "e4").state;
    const one = playOpponent(lesson, s);
    expect(one.step.san).toBe("e5");
    expect(one.state.status).toBe("learner");
    expect(() => playOpponent(lesson, one.state)).toThrow();
    s = submitMove(lesson, one.state, "Nf3").state;
    const all = autoPlayOpponent(lesson, s);
    expect(all.played.map((p) => p.san)).toEqual(["Nc6"]);
    expect(autoPlayOpponent(lesson, all.state).played).toEqual([]);
  });

  it("finishes lines, records results and moves to the next line", () => {
    let s = startLesson(lesson);
    s = submitMove(lesson, s, "a3").state; // one error
    s = submitMove(lesson, s, "e4").state;
    s = autoPlayOpponent(lesson, s).state;
    s = submitMove(lesson, s, "Nf3").state;
    s = autoPlayOpponent(lesson, s).state;
    s = submitMove(lesson, s, "Bc4").state;
    expect(s.status).toBe("lineDone");
    expect(s.results).toEqual([{ lineId: "main", errors: 1 }]);
    expect(currentFen(lesson, s)).toBe(fenAfter(lesson.lines[0].steps[4]));
    expect(nextLine(lesson, startLesson(lesson))).toEqual(startLesson(lesson));

    s = nextLine(lesson, s);
    expect(s).toMatchObject({
      lineIndex: 1,
      stepIndex: 0,
      errors: 0,
      status: "learner",
    });
    s = revealMove(lesson, s); // counts an error and plays d4
    expect(s.errors).toBe(1);
    expect(revealMove(lesson, s)).toBe(s); // opponent to move: no-op
    s = autoPlayOpponent(lesson, s).state;
    s = submitMove(lesson, s, "c4").state;
    expect(s.status).toBe("lineDone");
    expect(totalErrors(s)).toBe(2);
    expect(lessonProgressRatio(lesson, s)).toBe(1);
    expect(lessonProgressRatio(lesson, startLesson(lesson))).toBe(0);
    expect(lessonProgressRatio(lesson, startLesson(lesson, 1))).toBe(5 / 8);
    s = nextLine(lesson, s);
    expect(isFinished(s)).toBe(true);
    expect(lessonProgressRatio(lesson, s)).toBe(1);
  });

  it("restarts a line and drops its result", () => {
    let s = startLesson(lesson, 1);
    s = submitMove(lesson, s, "e4").state;
    expect(s.errors).toBe(1);
    s = restartLine(lesson, s);
    expect(s).toMatchObject({ stepIndex: 0, errors: 0 });
    s = submitMove(lesson, s, "d4").state;
    s = autoPlayOpponent(lesson, s).state;
    s = submitMove(lesson, s, "c4").state;
    expect(s.results).toHaveLength(1);
    s = restartLine(lesson, s);
    expect(s.results).toHaveLength(0);
    expect(s.status).toBe("learner");
  });

  it("starts with the opponent when the learner plays Black", () => {
    const black = fixtureBlackLesson();
    let s = startLesson(black);
    expect(s.status).toBe("opponent");
    s = autoPlayOpponent(black, s).state;
    expect(currentStep(black, s)?.san).toBe("e5");
    expect(advance(black, s).status).toBe("opponent");
  });
});
