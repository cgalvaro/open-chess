// Recall quiz: replay lines from memory without the text. Opponent moves play
// automatically. A wrong move counts an error; after `maxTries` wrong moves on
// one step the move is revealed and played.
import type { Lesson, LessonLine, LessonStep } from "./types";
import { MoveInput, checkMove, fenAfter, isLearnerStep } from "./player";

export interface RecallLineResult {
  lineId: string;
  errors: number;
  /** Steps where the move had to be revealed. */
  revealed: number;
}

export interface RecallState {
  lessonId: string;
  /** Lines in quiz order. */
  lineIds: string[];
  lineIndex: number;
  stepIndex: number;
  /** Wrong tries on the current step. */
  tries: number;
  errors: number;
  revealed: number;
  results: RecallLineResult[];
  status: "learner" | "opponent" | "lineDone" | "finished";
}

export type RecallVerdict =
  | { kind: "correct"; step: LessonStep }
  /** An acceptable alternative: no error, but the lesson's move is asked for. */
  | { kind: "alternative"; step: LessonStep }
  | { kind: "wrong"; step: LessonStep }
  /** Too many wrong tries: the expected move was played for the learner. */
  | { kind: "revealed"; step: LessonStep }
  | { kind: "illegal"; step: LessonStep };

export const DEFAULT_MAX_TRIES = 2;

const lineById = (lesson: Lesson, id: string): LessonLine => {
  const line = lesson.lines.find((l) => l.id === id);
  if (!line) throw new Error(`Lesson ${lesson.id} has no line "${id}"`);
  return line;
};

const statusAt = (
  lesson: Lesson,
  line: LessonLine,
  i: number
): RecallState["status"] => {
  const step = line.steps[i];
  if (!step) return "lineDone";
  return isLearnerStep(lesson, step) ? "learner" : "opponent";
};

/** Starts a quiz over the given lines (default the lesson's recall list). */
export const startRecall = (
  lesson: Lesson,
  lineIds: string[] = lesson.recall
): RecallState => {
  const ids = lineIds.length ? lineIds : lesson.lines.map((l) => l.id);
  const first = lineById(lesson, ids[0]);
  return {
    lessonId: lesson.id,
    lineIds: ids,
    lineIndex: 0,
    stepIndex: 0,
    tries: 0,
    errors: 0,
    revealed: 0,
    results: [],
    status: statusAt(lesson, first, 0),
  };
};

export const recallLine = (lesson: Lesson, state: RecallState): LessonLine =>
  lineById(lesson, state.lineIds[state.lineIndex]);

export const recallStep = (
  lesson: Lesson,
  state: RecallState
): LessonStep | undefined => recallLine(lesson, state).steps[state.stepIndex];

export const recallFen = (lesson: Lesson, state: RecallState): string => {
  const line = recallLine(lesson, state);
  const step = line.steps[state.stepIndex];
  return step ? step.fen : fenAfter(line.steps[line.steps.length - 1]);
};

const step1 = (
  lesson: Lesson,
  state: RecallState,
  patch: Partial<RecallState>
): RecallState => {
  const line = recallLine(lesson, state);
  const s: RecallState = {
    ...state,
    ...patch,
    stepIndex: state.stepIndex + 1,
    tries: 0,
  };
  s.status = statusAt(lesson, line, s.stepIndex);
  if (s.status === "lineDone") {
    s.results = [
      ...state.results,
      { lineId: line.id, errors: s.errors, revealed: s.revealed },
    ];
  }
  return s;
};

/** Plays one pending opponent move. */
export const recallOpponent = (
  lesson: Lesson,
  state: RecallState
): RecallState => {
  if (state.status !== "opponent") return state;
  return step1(lesson, state, {});
};

/** Plays every pending opponent move. */
export const recallAutoPlay = (
  lesson: Lesson,
  state: RecallState
): RecallState => {
  let s = state;
  while (s.status === "opponent") s = recallOpponent(lesson, s);
  return s;
};

/** Handles a learner move in the quiz. */
export const recallMove = (
  lesson: Lesson,
  state: RecallState,
  move: MoveInput,
  maxTries = DEFAULT_MAX_TRIES
): { state: RecallState; verdict: RecallVerdict } => {
  const step = recallStep(lesson, state);
  if (!step || state.status !== "learner") {
    throw new Error("recallMove called when no learner move is expected");
  }
  const v = checkMove(step, move);
  if (v.kind === "illegal")
    return { state, verdict: { kind: "illegal", step } };
  if (v.kind === "expected") {
    return {
      state: step1(lesson, state, {}),
      verdict: { kind: "correct", step },
    };
  }
  if (v.kind === "alternative")
    return { state, verdict: { kind: "alternative", step } };
  const errors = state.errors + 1;
  const tries = state.tries + 1;
  if (tries >= maxTries) {
    return {
      state: step1(lesson, state, { errors, revealed: state.revealed + 1 }),
      verdict: { kind: "revealed", step },
    };
  }
  return {
    state: { ...state, errors, tries },
    verdict: { kind: "wrong", step },
  };
};

/** Moves to the next line of the quiz, or finishes it. */
export const recallNextLine = (
  lesson: Lesson,
  state: RecallState
): RecallState => {
  if (state.status !== "lineDone") return state;
  const lineIndex = state.lineIndex + 1;
  if (lineIndex >= state.lineIds.length)
    return { ...state, status: "finished" };
  const line = lineById(lesson, state.lineIds[lineIndex]);
  return {
    ...state,
    lineIndex,
    stepIndex: 0,
    tries: 0,
    errors: 0,
    revealed: 0,
    status: statusAt(lesson, line, 0),
  };
};

/** Lines replayed without a single error. */
export const passedLines = (state: RecallState): string[] =>
  state.results.filter((r) => r.errors === 0).map((r) => r.lineId);

/** Lines with at least one error; these go to spaced repetition. */
export const failedLines = (state: RecallState): string[] =>
  state.results.filter((r) => r.errors > 0).map((r) => r.lineId);
