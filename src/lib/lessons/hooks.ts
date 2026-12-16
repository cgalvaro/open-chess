// React hooks for the Learn pages. They re-render on local writes, sync,
// import and other tabs through the storage layer.
import { useEffect, useMemo, useState } from "react";
import { COLLECTIONS, useRecords } from "@/lib/storage";
import type { Catalogue, CatalogueCourse, Lesson } from "./types";
import { loadCatalogue, loadLesson } from "./loaders";
import {
  CourseSummary,
  LessonSummary,
  summariseCourse,
  summariseLesson,
} from "./progress";
import { LessonLineCard, dueLessonCards } from "./srs";

interface AsyncState<T> {
  data: T | undefined;
  loading: boolean;
  error: Error | null;
}

const useAsync = <T>(
  load: (() => Promise<T>) | null,
  key: string
): AsyncState<T> => {
  const [state, setState] = useState<AsyncState<T> & { key: string }>({
    data: undefined,
    loading: true,
    error: null,
    key,
  });
  useEffect(() => {
    if (!load) return;
    let active = true;
    load()
      .then(
        (data) => active && setState({ data, loading: false, error: null, key })
      )
      .catch(
        (e: unknown) =>
          active &&
          setState({
            data: undefined,
            loading: false,
            error: e instanceof Error ? e : new Error(String(e)),
            key,
          })
      );
    return () => {
      active = false;
    };
    // load is recreated each render; key identifies the request.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  if (!load) return { data: undefined, loading: false, error: null };
  if (state.key !== key) return { data: undefined, loading: true, error: null };
  return { data: state.data, loading: state.loading, error: state.error };
};

/** The lesson catalogue. */
export const useCatalogue = (): AsyncState<Catalogue> =>
  useAsync(() => loadCatalogue(), "catalogue");

/** One lesson by id; idle when id is undefined. */
export const useLesson = (lessonId: string | undefined): AsyncState<Lesson> =>
  useAsync(lessonId ? () => loadLesson(lessonId) : null, lessonId ?? "");

/** Progress of one lesson. */
export const useLessonProgress = (
  lessonId: string | undefined
): { summary: LessonSummary | undefined; loading: boolean } => {
  const { records, loading } = useRecords<unknown>(COLLECTIONS.lessonProgress);
  const summary = useMemo(
    () => (lessonId ? summariseLesson(records, lessonId) : undefined),
    [records, lessonId]
  );
  return { summary, loading };
};

/** Progress of one course. */
export const useCourseProgress = (
  course: CatalogueCourse | undefined
): { summary: CourseSummary | undefined; loading: boolean } => {
  const { records, loading } = useRecords<unknown>(COLLECTIONS.lessonProgress);
  const summary = useMemo(
    () => (course ? summariseCourse(course, records) : undefined),
    [records, course]
  );
  return { summary, loading };
};

/**
 * Lesson lines due for review. `now` defaults to the time of the last
 * change; pass a value to re-check on a timer.
 */
export const useDueReviews = (
  now?: Date
): { cards: LessonLineCard[]; loading: boolean } => {
  const { records, loading } = useRecords<unknown>(COLLECTIONS.srsCards);
  const time = now?.getTime();
  const cards = useMemo(
    () =>
      dueLessonCards(records, time === undefined ? new Date() : new Date(time)),
    [records, time]
  );
  return { cards, loading };
};
