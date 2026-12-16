// Data hooks of the Learn pages, and the small hooks the Home page uses.
import { useMemo } from "react";
import { COLLECTIONS, useRecords } from "@/lib/storage";
import {
  Catalogue,
  CatalogueCourse,
  LessonLineCard,
  isLessonLineCard,
  findLessonEntry,
  summariseLesson,
  useCatalogue,
  useDueReviews,
  useLesson,
} from "@/lib/lessons";
import {
  CourseStatus,
  LessonPosition,
  Recommendation,
  courseStatus,
  openPositions,
  orderedCourses,
  recommendNext,
  stepOrdinal,
} from "@/lib/lessons/learnPlan";
import { courseHref, lessonHref, reviewHref } from "./links";

export interface LearnData {
  catalogue: Catalogue | undefined;
  /** Catalogue, progress and cards are all read. */
  loading: boolean;
  error: Error | null;
  statuses: CourseStatus[];
  due: LessonLineCard[];
  /** Lesson cards not due yet, soonest first. */
  upcoming: LessonLineCard[];
  recommendation: Recommendation | undefined;
  /** Lessons done at least once, over all courses. */
  completed: number;
  total: number;
  retry: () => void;
}

/** Everything /learn needs: the catalogue joined with progress and due reviews. */
export const useLearnData = (): LearnData => {
  const cat = useCatalogue();
  const progress = useRecords<unknown>(COLLECTIONS.lessonProgress);
  const { cards: due, loading: dueLoading } = useDueReviews();
  const srs = useRecords<unknown>(COLLECTIONS.srsCards);
  const upcoming = useMemo(() => {
    const dueKeys = new Set(due.map((c) => `${c.lessonId}:${c.lineId}`));
    return srs.records
      .map((r) => r.data)
      .filter(isLessonLineCard)
      .filter((c) => !dueKeys.has(`${c.lessonId}:${c.lineId}`))
      .sort((a, b) => a.due.localeCompare(b.due));
  }, [srs.records, due]);
  const catalogue = cat.data;

  const statuses = useMemo(
    () =>
      catalogue
        ? orderedCourses(catalogue).map((c) =>
            courseStatus(c, progress.records, due)
          )
        : [],
    [catalogue, progress.records, due]
  );
  // Cards of lessons no longer in the catalogue are left out.
  const known = useMemo(() => {
    if (!catalogue) return [];
    const ids = new Set(
      catalogue.courses.flatMap((c) => c.lessons.map((l) => l.id))
    );
    return due.filter((c) => ids.has(c.lessonId));
  }, [catalogue, due]);
  const recommendation = useMemo(
    () =>
      catalogue ? recommendNext(catalogue, progress.records, known) : undefined,
    [catalogue, progress.records, known]
  );

  return {
    catalogue,
    loading: cat.loading || progress.loading || dueLoading,
    error: cat.error ?? progress.error,
    statuses,
    due: known,
    upcoming,
    recommendation,
    completed: statuses.reduce((n, s) => n + s.completed, 0),
    total: statuses.reduce((n, s) => n + s.total, 0),
    retry: () => window.location.reload(),
  };
};

/* ---------- Home hooks ---------- */

export interface ContinueLesson {
  /** continue: a lesson run stopped half way; next: the next lesson to start. */
  kind: "continue" | "next";
  course: { id: string; title: string };
  lesson: { id: string; title: string; index: number; total: number };
  /** Where the run stopped, for "continue". */
  step?: { line: number; lines: number; ordinal: number; total: number };
  href: string;
  /** Button label, e.g. "Continue lesson 3" or "Start lesson 1". */
  label: string;
  /** True for the very first lesson of a new learner. */
  first: boolean;
}

/**
 * The lesson Home should offer: the unfinished one, else the next one.
 * Undefined while loading and when every lesson is done.
 */
export const useContinueLesson = (): {
  item: ContinueLesson | undefined;
  loading: boolean;
} => {
  const { catalogue, recommendation, statuses, loading } = useLearnData();
  // For "review", Home shows the review count; still offer the next lesson.
  const rec = useMemo<Recommendation | undefined>(() => {
    if (!recommendation || recommendation.kind !== "review")
      return recommendation;
    const next = statuses.find((s) => s.action.kind === "next");
    if (!next || next.action.kind !== "next") return undefined;
    return {
      kind: "next",
      course: next.course,
      lessonId: next.action.lessonId,
      index: next.action.index,
      first: false,
    };
  }, [recommendation, statuses]);
  const lessonId =
    rec && (rec.kind === "continue" || rec.kind === "next")
      ? rec.lessonId
      : undefined;
  const lesson = useLesson(rec?.kind === "continue" ? lessonId : undefined);

  const item = useMemo<ContinueLesson | undefined>(() => {
    if (!catalogue || !rec || (rec.kind !== "continue" && rec.kind !== "next"))
      return undefined;
    const loc = findLessonEntry(catalogue, rec.lessonId);
    if (!loc) return undefined;
    const base = {
      course: { id: loc.course.id, title: loc.course.title },
      lesson: {
        id: loc.entry.id,
        title: loc.entry.title,
        index: loc.index,
        total: loc.course.lessons.length,
      },
      href: lessonHref(loc.entry.id),
    };
    if (rec.kind === "continue") {
      const pos: LessonPosition = rec.position;
      const l = lesson.data;
      return {
        ...base,
        kind: "continue",
        label: `Continue lesson ${loc.index + 1}`,
        first: false,
        step: l
          ? {
              line: pos.lineIndex + 1,
              lines: l.lines.length,
              ...stepOrdinal(l, pos.lineIndex, pos.stepIndex),
            }
          : undefined,
      };
    }
    return {
      ...base,
      kind: "next",
      label: `Start lesson ${loc.index + 1}`,
      first: rec.first,
    };
  }, [catalogue, rec, lesson.data]);

  return { item, loading };
};

/** Lesson lines due for review today. */
export const useDueLessonReviews = (): {
  count: number;
  lessons: number;
  href: string;
  loading: boolean;
} => {
  const { due, loading } = useLearnData();
  return {
    count: due.length,
    lessons: new Set(due.map((c) => c.lessonId)).size,
    href: reviewHref(),
    loading,
  };
};

/** Lessons finished at least once, and the number in the catalogue. */
export const useCompletedLessonCount = (): {
  count: number;
  total: number;
  loading: boolean;
} => {
  const { completed, total, loading } = useLearnData();
  return { count: completed, total, loading };
};

/** Status of one course (the course view). */
export const useCourse = (
  data: LearnData,
  courseId: string | undefined
): CourseStatus | undefined =>
  courseId ? data.statuses.find((s) => s.course.id === courseId) : undefined;

/** Per-lesson summaries for a course, from the progress records. */
export const useLessonSummaries = (course: CatalogueCourse | undefined) => {
  const { records } = useRecords<unknown>(COLLECTIONS.lessonProgress);
  return useMemo(
    () =>
      new Map(
        (course?.lessons ?? []).map((l) => [
          l.id,
          summariseLesson(records, l.id),
        ])
      ),
    [course, records]
  );
};

/** Unfinished runs, most recent first. */
export const useOpenPositions = () => {
  const { records, loading } = useRecords<unknown>(COLLECTIONS.lessonProgress);
  return {
    positions: useMemo(() => openPositions(records), [records]),
    loading,
  };
};

export { courseHref };
