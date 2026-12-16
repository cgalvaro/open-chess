// Lesson player as pure functions over an immutable state. The UI keeps a
// PlayerState, renders currentStep(), sends learner moves to submitMove() and
// calls playOpponent() (after a short delay) while status is "opponent".
import { Chess } from "chess.js";
import type {
  Lesson,
  LessonAlternative,
  LessonLine,
  LessonMistake,
  LessonStep,
} from "./types";
import { toUci } from "./validate";

export type PlayerStatus =
  /** Waiting for the learner's move. */
  | "learner"
  /** The next step is an opponent move; call playOpponent(). */
  | "opponent"
  /** The current line is done; call nextLine() or finishLesson(). */
  | "lineDone"
  /** Every line is done. */
  | "finished";

export interface LineResult {
  lineId: string;
  /** Wrong moves and known mistakes played in this line. */
  errors: number;
}

export interface PlayerState {
  lessonId: string;
  lineIndex: number;
  /** Index of the step to play next (equals steps.length when the line is done). */
  stepIndex: number;
  status: PlayerStatus;
  /** Errors in the current line. */
  errors: number;
  /** Lines finished so far, in order. */
  results: LineResult[];
  /** Verdict of the last learner move, for feedback. */
  last?: MoveVerdict;
}

export type MoveVerdict =
  | { kind: "expected"; step: LessonStep }
  | { kind: "alternative"; step: LessonStep; alternative: LessonAlternative }
  | { kind: "mistake"; step: LessonStep; mistake: LessonMistake }
  | { kind: "wrong"; step: LessonStep; uci: string }
  | { kind: "illegal"; step: LessonStep };

/** A learner move as UCI ("e2e4", "e7e8q"), SAN, or from/to. */
export type MoveInput =
  | string
  | { from: string; to: string; promotion?: string };

export const isLearnerStep = (lesson: Lesson, step: LessonStep): boolean =>
  step.side === lesson.side;

const statusAt = (
  lesson: Lesson,
  line: LessonLine,
  stepIndex: number
): PlayerStatus => {
  const step = line.steps[stepIndex];
  if (!step) return "lineDone";
  return isLearnerStep(lesson, step) ? "learner" : "opponent";
};

/** Starts a lesson at a given line (default the first). */
export const startLesson = (lesson: Lesson, lineIndex = 0): PlayerState => {
  const line = lesson.lines[lineIndex];
  if (!line) throw new Error(`Lesson ${lesson.id} has no line ${lineIndex}`);
  return {
    lessonId: lesson.id,
    lineIndex,
    stepIndex: 0,
    status: statusAt(lesson, line, 0),
    errors: 0,
    results: [],
  };
};

export const currentLine = (lesson: Lesson, state: PlayerState): LessonLine =>
  lesson.lines[state.lineIndex];

export const currentStep = (
  lesson: Lesson,
  state: PlayerState
): LessonStep | undefined => currentLine(lesson, state)?.steps[state.stepIndex];

/** FEN to show on the board: before the current step, or the end of the line. */
export const currentFen = (lesson: Lesson, state: PlayerState): string => {
  const line = currentLine(lesson, state);
  const step = line.steps[state.stepIndex];
  if (step) return step.fen;
  return fenAfter(line.steps[line.steps.length - 1]);
};

/** Position after a step's move. */
export const fenAfter = (step: LessonStep): string => {
  const chess = new Chess(step.fen);
  chess.move(step.san);
  return chess.fen();
};

/** Normalises a move to UCI in the given position, or null when illegal. */
export const toUciMove = (fen: string, move: MoveInput): string | null => {
  const chess = new Chess(fen);
  try {
    const m =
      typeof move === "string"
        ? /^[a-h][1-8][a-h][1-8][qrbn]?$/.test(move)
          ? chess.move({
              from: move.slice(0, 2),
              to: move.slice(2, 4),
              promotion: move[4],
            })
          : chess.move(move)
        : chess.move(move);
    return toUci(m);
  } catch {
    return null;
  }
};

/** Classifies a move at a step without changing any state. */
export const checkMove = (step: LessonStep, move: MoveInput): MoveVerdict => {
  const uci = toUciMove(step.fen, move);
  if (!uci) return { kind: "illegal", step };
  if (uci === step.uci) return { kind: "expected", step };
  const alternative = step.alternatives?.find((a) => a.uci === uci);
  if (alternative) return { kind: "alternative", step, alternative };
  const mistake = step.mistakes?.find((m) => m.uci === uci);
  if (mistake) return { kind: "mistake", step, mistake };
  return { kind: "wrong", step, uci };
};

/** True when the verdict counts as an error in the line. */
export const isError = (v: MoveVerdict): boolean =>
  v.kind === "mistake" || v.kind === "wrong";

/**
 * Handles a learner move. The expected move advances the line; an acceptable
 * alternative is praised but the learner is asked for the lesson's move; a
 * known mistake or any other legal move counts one error and stays on the
 * step. Illegal moves change nothing but `last`.
 */
export const submitMove = (
  lesson: Lesson,
  state: PlayerState,
  move: MoveInput
): { state: PlayerState; verdict: MoveVerdict } => {
  const step = currentStep(lesson, state);
  if (!step || state.status !== "learner") {
    throw new Error("submitMove called when no learner move is expected");
  }
  const verdict = checkMove(step, move);
  if (verdict.kind === "expected") {
    return { state: { ...advance(lesson, state), last: verdict }, verdict };
  }
  return {
    state: {
      ...state,
      errors: state.errors + (isError(verdict) ? 1 : 0),
      last: verdict,
    },
    verdict,
  };
};

/** Moves past the current step, whoever plays it. */
export const advance = (lesson: Lesson, state: PlayerState): PlayerState => {
  const line = currentLine(lesson, state);
  const stepIndex = Math.min(state.stepIndex + 1, line.steps.length);
  const status = statusAt(lesson, line, stepIndex);
  const next: PlayerState = { ...state, stepIndex, status };
  if (status === "lineDone") {
    next.results = [
      ...state.results,
      { lineId: line.id, errors: state.errors },
    ];
  }
  return next;
};

/** Plays one opponent step. Returns the step so the UI can show its note. */
export const playOpponent = (
  lesson: Lesson,
  state: PlayerState
): { state: PlayerState; step: LessonStep } => {
  const step = currentStep(lesson, state);
  if (!step || state.status !== "opponent") {
    throw new Error("playOpponent called when no opponent move is pending");
  }
  return { state: { ...advance(lesson, state), last: undefined }, step };
};

/** Plays every pending opponent step at once (for tests and instant mode). */
export const autoPlayOpponent = (
  lesson: Lesson,
  state: PlayerState
): { state: PlayerState; played: LessonStep[] } => {
  const played: LessonStep[] = [];
  let s = state;
  while (s.status === "opponent") {
    const r = playOpponent(lesson, s);
    played.push(r.step);
    s = r.state;
  }
  return { state: s, played };
};

/** Reveals the expected move: counts an error and plays it. */
export const revealMove = (lesson: Lesson, state: PlayerState): PlayerState => {
  const step = currentStep(lesson, state);
  if (!step || state.status !== "learner") return state;
  return advance(lesson, {
    ...state,
    errors: state.errors + 1,
    last: undefined,
  });
};

/** Starts the next line, or finishes the lesson after the last one. */
export const nextLine = (lesson: Lesson, state: PlayerState): PlayerState => {
  if (state.status !== "lineDone") return state;
  const lineIndex = state.lineIndex + 1;
  if (lineIndex >= lesson.lines.length)
    return { ...state, status: "finished", last: undefined };
  const line = lesson.lines[lineIndex];
  return {
    ...state,
    lineIndex,
    stepIndex: 0,
    status: statusAt(lesson, line, 0),
    errors: 0,
    last: undefined,
  };
};

/** Restarts the current line, dropping its errors. */
export const restartLine = (
  lesson: Lesson,
  state: PlayerState
): PlayerState => {
  const line = currentLine(lesson, state);
  const results =
    state.status === "lineDone" ? state.results.slice(0, -1) : state.results;
  return {
    ...state,
    stepIndex: 0,
    status: statusAt(lesson, line, 0),
    errors: 0,
    results,
    last: undefined,
  };
};

export const isFinished = (state: PlayerState): boolean =>
  state.status === "finished";

/** Total errors over finished lines. */
export const totalErrors = (state: PlayerState): number =>
  state.results.reduce((n, r) => n + r.errors, 0);

/** Progress through the lesson as finished steps over all steps, 0..1. */
export const lessonProgressRatio = (
  lesson: Lesson,
  state: PlayerState
): number => {
  const total = lesson.lines.reduce((n, l) => n + l.steps.length, 0);
  if (state.status === "finished") return 1;
  const done =
    lesson.lines
      .slice(0, state.lineIndex)
      .reduce((n, l) => n + l.steps.length, 0) + state.stepIndex;
  return total ? done / total : 1;
};
