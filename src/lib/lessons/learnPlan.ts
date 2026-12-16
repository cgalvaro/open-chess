// Pure helpers for the Learn pages: where the owner stopped inside a lesson,
// what each course offers next, and the one recommended next step.
//
// Where the owner stopped is a small mutable record in "lessonProgress" with
// the natural id "position:<lessonId>" (latest wins). It is not a completion
// record, so summariseLesson() ignores it.
import { Chess } from "chess.js";
import type { StoredRecord } from "@/lib/storage";
import type { Catalogue, CatalogueCourse, Lesson, LessonLine } from "./types";
import { COURSE_GROUPS } from "./types";
import {
  LineResult,
  PlayerState,
  advance,
  isLearnerStep,
  startLesson,
} from "./player";
import { LessonCompletion, summariseCourse } from "./progress";
import type { LessonLineCard } from "./srs";

export interface LessonPosition {
  v: 1;
  kind: "position";
  lessonId: string;
  courseId: string;
  lineIndex: number;
  stepIndex: number;
  /** Lines finished before this one in the same run. */
  results: LineResult[];
  /** ISO time of the last move. */
  at: string;
}

export const positionId = (lessonId: string): string => `position:${lessonId}`;

export const isLessonPosition = (d: unknown): d is LessonPosition => {
  const p = d as Partial<LessonPosition> | null;
  return (
    !!p &&
    p.kind === "position" &&
    typeof p.lessonId === "string" &&
    typeof p.lineIndex === "number" &&
    typeof p.stepIndex === "number" &&
    typeof p.at === "string"
  );
};

const isCompletion = (d: unknown): d is LessonCompletion => {
  const c = d as Partial<LessonCompletion> | null;
  return (
    !!c &&
    (c.kind === "lesson" || c.kind === "recall") &&
    typeof c.lessonId === "string" &&
    typeof c.at === "string"
  );
};

export const positionFromPlayer = (
  lesson: Lesson,
  state: PlayerState,
  now: Date
): LessonPosition => ({
  v: 1,
  kind: "position",
  lessonId: lesson.id,
  courseId: lesson.courseId,
  lineIndex: state.lineIndex,
  stepIndex: state.stepIndex,
  results: state.results,
  at: now.toISOString(),
});

/**
 * The player state at a stored position. Falls back to the start when the
 * position does not fit the lesson (the content changed since).
 */
export const resumeLesson = (
  lesson: Lesson,
  position: Pick<LessonPosition, "lineIndex" | "stepIndex" | "results">
): PlayerState => {
  const line = lesson.lines[position.lineIndex];
  if (!line || position.stepIndex < 0 || position.stepIndex > line.steps.length)
    return startLesson(lesson);
  let state = startLesson(lesson, position.lineIndex);
  for (let i = 0; i < position.stepIndex; i++) state = advance(lesson, state);
  const earlier = (position.results ?? []).filter((r) =>
    lesson.lines.slice(0, position.lineIndex).some((l) => l.id === r.lineId)
  );
  return {
    ...state,
    results:
      state.status === "lineDone" ? [...earlier, ...state.results] : earlier,
  };
};

/** True when the position is worth resuming: inside the lesson, after its last finished run. */
const isOpen = (p: LessonPosition, completions: LessonCompletion[]) => {
  if (p.lineIndex === 0 && p.stepIndex === 0) return false;
  return !completions.some(
    (c) => c.kind === "lesson" && c.lessonId === p.lessonId && c.at >= p.at
  );
};

/** Open positions (unfinished lessons), most recent first. */
export const openPositions = (
  records: StoredRecord<unknown>[]
): LessonPosition[] => {
  const data = records.map((r) => r.data);
  const completions = data.filter(isCompletion);
  return data
    .filter(isLessonPosition)
    .filter((p) => isOpen(p, completions))
    .sort((a, b) => b.at.localeCompare(a.at));
};

export const openPosition = (
  records: StoredRecord<unknown>[],
  lessonId: string
): LessonPosition | undefined =>
  openPositions(records).find((p) => p.lessonId === lessonId);

/* ---------- counting steps ---------- */

/** Learner moves in a line. */
export const learnerMoves = (lesson: Lesson, line: LessonLine): number =>
  line.steps.filter((s) => isLearnerStep(lesson, s)).length;

/** Steps over all lines, and the ordinal (1-based) of a position among them. */
export const stepOrdinal = (
  lesson: Lesson,
  lineIndex: number,
  stepIndex: number
): { ordinal: number; total: number } => {
  const total = lesson.lines.reduce((n, l) => n + l.steps.length, 0);
  const before = lesson.lines
    .slice(0, lineIndex)
    .reduce((n, l) => n + l.steps.length, 0);
  return { ordinal: Math.min(before + stepIndex + 1, total), total };
};

/**
 * A recognisable position for a thumbnail: the start of the first line, a few
 * moves in when the lesson starts from the initial position.
 */
export const previewFen = (lesson: Lesson, plies = 6): string => {
  const line = lesson.lines[0];
  const start = line?.startFen ?? lesson.startFen;
  if (!line || !start.startsWith("rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR"))
    return line?.steps[0]?.fen ?? start;
  const chess = new Chess(start);
  for (const step of line.steps.slice(0, plies)) {
    try {
      chess.move(step.san);
    } catch {
      break;
    }
  }
  return chess.fen();
};

/* ---------- what to do next ---------- */

export type CourseAction =
  /** An unfinished lesson run: continue where it stopped. */
  | {
      kind: "continue";
      lessonId: string;
      index: number;
      position: LessonPosition;
    }
  /** Lines of this course are due for review. */
  | { kind: "review"; count: number; lessonIds: string[] }
  /** The next lesson not done yet; `index` 0 means the course is new. */
  | { kind: "next"; lessonId: string; index: number }
  | { kind: "done" };

export interface CourseStatus {
  course: CatalogueCourse;
  completed: number;
  total: number;
  /** Lesson ids done at least once. */
  done: Set<string>;
  /** Due lines per lesson id. */
  due: Map<string, number>;
  dueCount: number;
  open?: LessonPosition;
  action: CourseAction;
  /** Latest activity in the course (completion or position), ISO. */
  lastAt?: string;
}

export const courseStatus = (
  course: CatalogueCourse,
  progress: StoredRecord<unknown>[],
  dueCards: LessonLineCard[]
): CourseStatus => {
  const summary = summariseCourse(course, progress);
  const ids = new Set(course.lessons.map((l) => l.id));
  const done = new Set(
    summary.lessons.filter((l) => l.completed).map((l) => l.lessonId)
  );
  const due = new Map<string, number>();
  for (const c of dueCards) {
    if (ids.has(c.lessonId))
      due.set(c.lessonId, (due.get(c.lessonId) ?? 0) + 1);
  }
  const dueCount = [...due.values()].reduce((a, b) => a + b, 0);
  const open = openPositions(progress).find((p) => ids.has(p.lessonId));
  const indexOf = (id: string) => course.lessons.findIndex((l) => l.id === id);

  let action: CourseAction;
  if (open)
    action = {
      kind: "continue",
      lessonId: open.lessonId,
      index: indexOf(open.lessonId),
      position: open,
    };
  else if (dueCount > 0)
    action = { kind: "review", count: dueCount, lessonIds: [...due.keys()] };
  else if (summary.nextLessonId)
    action = {
      kind: "next",
      lessonId: summary.nextLessonId,
      index: indexOf(summary.nextLessonId),
    };
  else action = { kind: "done" };

  const times = [
    ...progress
      .map((r) => r.data)
      .filter(
        (d): d is LessonCompletion | LessonPosition =>
          (isCompletion(d) || isLessonPosition(d)) && ids.has(d.lessonId)
      )
      .map((d) => d.at),
  ].sort();

  return {
    course,
    completed: summary.completed,
    total: summary.total,
    done,
    due,
    dueCount,
    open,
    action,
    lastAt: times[times.length - 1],
  };
};

export type Recommendation =
  | {
      kind: "continue";
      course: CatalogueCourse;
      lessonId: string;
      index: number;
      position: LessonPosition;
    }
  | { kind: "review"; count: number; lessons: number }
  | {
      kind: "next";
      course: CatalogueCourse;
      lessonId: string;
      index: number;
      /** True when nothing was done yet: the beginner's first course. */
      first: boolean;
    }
  | { kind: "allDone" };

/** Courses in display order: by group, then order, then title. */
export const orderedCourses = (catalogue: Catalogue): CatalogueCourse[] =>
  [...catalogue.courses].sort(
    (a, b) =>
      COURSE_GROUPS.indexOf(a.group) - COURSE_GROUPS.indexOf(b.group) ||
      a.order - b.order ||
      a.title.localeCompare(b.title)
  );

/**
 * The one next step on /learn: an unfinished lesson, then due reviews, then
 * the next lesson of the course trained last, then the first beginner course
 * of the Principles group (Opening principles), then any course not done.
 */
export const recommendNext = (
  catalogue: Catalogue,
  progress: StoredRecord<unknown>[],
  dueCards: LessonLineCard[]
): Recommendation => {
  const statuses = orderedCourses(catalogue).map((c) =>
    courseStatus(c, progress, dueCards)
  );
  const open = openPositions(progress).find((p) =>
    statuses.some((s) => s.course.id === p.courseId)
  );
  if (open) {
    const s = statuses.find((x) => x.course.id === open.courseId)!;
    return {
      kind: "continue",
      course: s.course,
      lessonId: open.lessonId,
      index: s.course.lessons.findIndex((l) => l.id === open.lessonId),
      position: open,
    };
  }
  if (dueCards.length > 0) {
    return {
      kind: "review",
      count: dueCards.length,
      lessons: new Set(dueCards.map((c) => c.lessonId)).size,
    };
  }
  const nextOf = (s: CourseStatus) => {
    const id = s.course.lessons.find((l) => !s.done.has(l.id))?.id;
    return id
      ? { lessonId: id, index: s.course.lessons.findIndex((l) => l.id === id) }
      : undefined;
  };
  const started = statuses
    .filter((s) => s.completed > 0 && s.completed < s.total)
    .sort((a, b) => (b.lastAt ?? "").localeCompare(a.lastAt ?? ""));
  if (started[0]) {
    const n = nextOf(started[0])!;
    return { kind: "next", course: started[0].course, ...n, first: false };
  }
  const anyDone = statuses.some((s) => s.completed > 0);
  const fresh = statuses.filter((s) => s.completed === 0);
  const beginnerFirst =
    fresh.find(
      (s) => s.course.group === "principles" && s.course.level === "beginner"
    ) ??
    fresh.find((s) => s.course.level === "beginner") ??
    fresh[0];
  if (beginnerFirst && beginnerFirst.course.lessons.length > 0) {
    return {
      kind: "next",
      course: beginnerFirst.course,
      lessonId: beginnerFirst.course.lessons[0].id,
      index: 0,
      first: !anyDone,
    };
  }
  return { kind: "allDone" };
};
