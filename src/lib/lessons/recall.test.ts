import { describe, expect, it } from "vitest";
import {
  failedLines,
  passedLines,
  recallAutoPlay,
  recallFen,
  recallMove,
  recallNextLine,
  recallOpponent,
  recallStep,
  startRecall,
} from "./recall";
import { fixtureBlackLesson, fixtureLesson } from "./testFixtures";
import { fenAfter } from "./player";
import { STARTING_FEN } from "./types";

describe("recall quiz", () => {
  const lesson = fixtureLesson();

  it("replays the lesson's recall lines and counts errors", () => {
    let s = startRecall(lesson);
    expect(s.lineIds).toEqual(["main", "second"]);
    expect(recallFen(lesson, s)).toBe(STARTING_FEN);

    let r = recallMove(lesson, s, "d4");
    expect(r.verdict.kind).toBe("alternative");
    expect(r.state.errors).toBe(0);
    r = recallMove(lesson, r.state, "Qh5");
    expect(r.verdict.kind).toBe("illegal");
    r = recallMove(lesson, r.state, "a3");
    expect(r.verdict.kind).toBe("wrong");
    expect(r.state).toMatchObject({ errors: 1, tries: 1, stepIndex: 0 });
    r = recallMove(lesson, r.state, "e4");
    expect(r.verdict.kind).toBe("correct");
    expect(r.state.tries).toBe(0);
    s = recallAutoPlay(lesson, r.state);
    expect(recallStep(lesson, s)?.san).toBe("Nf3");

    // Two wrong tries reveal the move.
    r = recallMove(lesson, s, "h3");
    r = recallMove(lesson, r.state, "h4");
    expect(r.verdict.kind).toBe("revealed");
    expect(r.state).toMatchObject({
      errors: 3,
      revealed: 1,
      status: "opponent",
    });
    s = recallOpponent(lesson, r.state);
    expect(recallOpponent(lesson, s)).toBe(s);
    s = recallMove(lesson, s, "Bc4").state;
    expect(s.status).toBe("lineDone");
    expect(recallFen(lesson, s)).toBe(fenAfter(lesson.lines[0].steps[4]));
    expect(recallNextLine(lesson, startRecall(lesson))).toEqual(
      startRecall(lesson)
    );

    s = recallNextLine(lesson, s);
    expect(s).toMatchObject({ lineIndex: 1, errors: 0, revealed: 0 });
    s = recallMove(lesson, s, "d4").state;
    s = recallAutoPlay(lesson, s);
    s = recallMove(lesson, s, "c4").state;
    s = recallNextLine(lesson, s);
    expect(s.status).toBe("finished");
    expect(s.results).toEqual([
      { lineId: "main", errors: 3, revealed: 1 },
      { lineId: "second", errors: 0, revealed: 0 },
    ]);
    expect(failedLines(s)).toEqual(["main"]);
    expect(passedLines(s)).toEqual(["second"]);
    expect(() => recallMove(lesson, s, "e4")).toThrow();
  });

  it("accepts a custom line list and a custom try limit", () => {
    let s = startRecall(lesson, ["second"]);
    const r = recallMove(lesson, s, "e4", 1);
    expect(r.verdict.kind).toBe("revealed");
    s = startRecall(lesson, []);
    expect(s.lineIds).toEqual(["main", "second"]);
    expect(() => startRecall(lesson, ["missing"])).toThrow();
  });

  it("starts with an opponent move for Black", () => {
    const black = fixtureBlackLesson();
    const s = startRecall(black);
    expect(s.status).toBe("opponent");
    expect(recallAutoPlay(black, s).status).toBe("learner");
  });
});
