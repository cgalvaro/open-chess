// Walks every lesson in public/lessons through the same state machines the
// Learn pages use: the guided player (with each known mistake, alternative and
// an unknown move tried on the way), the recall quiz, the refutation lines,
// the resume helper and the figurine text parser. Reads the catalogue at run
// time, so courses added later are covered without changes here.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { Chess } from "chess.js";
import { describe, expect, it } from "vitest";
import { validateCatalogue, validateLesson } from "./validate";
import {
  autoPlayOpponent,
  checkMove,
  currentFen,
  currentStep,
  isLearnerStep,
  nextLine,
  startLesson,
  submitMove,
} from "./player";
import {
  failedLines,
  recallAutoPlay,
  recallMove,
  recallNextLine,
  recallStep,
  startRecall,
} from "./recall";
import { positionFromPlayer, previewFen, resumeLesson } from "./learnPlan";
import { splitMoveText } from "./textMoves";
import type { LessonStep } from "./types";

const DIR = join(__dirname, "..", "..", "..", "public", "lessons");
const read = (file: string): unknown =>
  JSON.parse(readFileSync(join(DIR, file), "utf8"));

const catalogue = validateCatalogue(read("catalogue.json"));
const entries = catalogue.ok
  ? catalogue.value.courses.flatMap((c) =>
      c.lessons.map((l) => [l.id, l.file] as [string, string])
    )
  : [];

/** A legal move that the step does not know about, if there is one. */
const unknownMove = (step: LessonStep): string | undefined =>
  new Chess(step.fen)
    .moves()
    .find((san) => checkMove(step, san).kind === "wrong");

describe("every catalogue lesson runs through the Learn state machines", () => {
  it("has a catalogue with lessons", () => {
    expect(catalogue.ok).toBe(true);
    expect(entries.length).toBeGreaterThan(0);
  });

  it.each(entries)("%s", (id, file) => {
    const v = validateLesson(read(file));
    expect(v.errors).toEqual([]);
    if (!v.ok) return;
    const lesson = v.value;
    expect(lesson.id).toBe(id);

    // Guided run: on every learner step try each mistake, each alternative
    // and one unknown move before the expected move.
    let s = startLesson(lesson);
    let guard = 0;
    let errorsMade = 0;
    while (s.status !== "finished" && guard++ < 2000) {
      if (s.status === "opponent") {
        s = autoPlayOpponent(lesson, s).state;
        continue;
      }
      if (s.status === "lineDone") {
        // The resume helper lands on the same place.
        const r = resumeLesson(
          lesson,
          positionFromPlayer(lesson, s, new Date())
        );
        expect(r.lineIndex).toBe(s.lineIndex);
        expect(r.status).toBe("lineDone");
        s = nextLine(lesson, s);
        continue;
      }
      const step = currentStep(lesson, s)!;
      expect(isLearnerStep(lesson, step)).toBe(true);
      expect(currentFen(lesson, s)).toBe(step.fen);
      expect(() =>
        splitMoveText(step.text, { fen: step.fen, fallback: "w" })
      ).not.toThrow();

      for (const m of step.mistakes ?? []) {
        const r = submitMove(lesson, s, m.uci);
        expect(r.verdict.kind).toBe("mistake");
        errorsMade++;
        s = r.state;
        // The refutation is legal after the mistake.
        const chess = new Chess(step.fen);
        chess.move(m.san);
        for (const ref of m.refutation) chess.move(ref.san);
      }
      for (const a of step.alternatives ?? []) {
        const r = submitMove(lesson, s, a.uci);
        expect(r.verdict.kind).toBe("alternative");
        s = r.state;
      }
      const wrong = unknownMove(step);
      if (wrong) {
        const r = submitMove(lesson, s, wrong);
        expect(r.verdict.kind).toBe("wrong");
        errorsMade++;
        s = r.state;
      }
      const ok = submitMove(lesson, s, step.uci);
      expect(ok.verdict.kind).toBe("expected");
      s = ok.state;
    }
    expect(s.status).toBe("finished");
    expect(s.results).toHaveLength(lesson.lines.length);
    expect(s.results.reduce((n, r) => n + r.errors, 0)).toBe(errorsMade);

    // Recall with one wrong try on the first learner move of each line.
    let q = recallAutoPlay(lesson, startRecall(lesson));
    guard = 0;
    while (q.status !== "finished" && guard++ < 2000) {
      if (q.status === "opponent") q = recallAutoPlay(lesson, q);
      else if (q.status === "lineDone") q = recallNextLine(lesson, q);
      else {
        const step = recallStep(lesson, q)!;
        if (q.stepIndex <= 1 && q.errors === 0) {
          const wrong = unknownMove(step);
          if (wrong) q = recallMove(lesson, q, wrong).state;
        }
        q = recallMove(lesson, q, step.uci).state;
      }
    }
    expect(q.status).toBe("finished");
    const recallIds = lesson.recall.length
      ? lesson.recall
      : lesson.lines.map((l) => l.id);
    expect(q.results.map((r) => r.lineId)).toEqual(recallIds);
    expect(failedLines(q).length).toBeLessThanOrEqual(recallIds.length);

    // Thumbnails and texts.
    expect(() => new Chess(previewFen(lesson))).not.toThrow();
    for (const line of lesson.lines)
      for (const step of line.steps) {
        for (const m of step.mistakes ?? [])
          expect(() => splitMoveText(m.why)).not.toThrow();
      }
  });
});
