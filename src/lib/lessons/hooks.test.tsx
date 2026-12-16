// @vitest-environment jsdom
import "fake-indexeddb/auto";
import { act } from "react";
import { createRoot, Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { resetStorageForTests } from "@/lib/storage/testing";
import { COLLECTIONS, putRecord } from "@/lib/storage";
import {
  useCatalogue,
  useCourseProgress,
  useDueReviews,
  useLesson,
  useLessonProgress,
} from "./hooks";
import { clearLessonCache } from "./loaders";
import { lessonProgress } from "./progress";
import { lessonCardId, scheduleLine } from "./srs";
import { fixtureLesson } from "./testFixtures";
import { CATALOGUE_FORMAT, CatalogueCourse } from "./types";

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement;
let root: Root;

const waitFor = async (check: () => boolean) => {
  for (let i = 0; i < 50; i++) {
    if (check()) return;
    await act(async () => {
      await new Promise((r) => setTimeout(r, 10));
    });
  }
  throw new Error(`Timed out; DOM is: ${container.textContent}`);
};

const lesson = fixtureLesson();
const course: CatalogueCourse = {
  id: "test-course",
  title: "T",
  summary: "S",
  group: "principles",
  level: "beginner",
  order: 1,
  lessons: [
    { id: lesson.id, title: lesson.title, file: "test-course/basics.json" },
  ],
};

function Progress() {
  const { summary, loading } = useLessonProgress(lesson.id);
  const { summary: c } = useCourseProgress(course);
  const { cards } = useDueReviews(new Date(2030, 0, 1));
  if (loading) return <p>loading</p>;
  return (
    <p>
      {summary?.timesCompleted}|{c?.completed}/{c?.total}|{cards.length}
    </p>
  );
}

function Loader({ id }: { id?: string }) {
  const cat = useCatalogue();
  const l = useLesson(id);
  return (
    <p>
      {cat.loading ? "cat-loading" : `cat-${cat.data?.courses.length ?? "err"}`}
      |
      {l.loading
        ? "lesson-loading"
        : (l.data?.id ?? l.error?.message ?? "none")}
    </p>
  );
}

beforeEach(async () => {
  await resetStorageForTests();
  clearLessonCache();
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(async () => {
  act(() => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
  await resetStorageForTests();
});

describe("lesson hooks", () => {
  it("follow progress records and due cards", async () => {
    act(() => root.render(<Progress />));
    await waitFor(() => container.textContent === "0|0/1|0");
    await act(() =>
      lessonProgress.add({
        v: 1,
        kind: "lesson",
        lessonId: lesson.id,
        courseId: "test-course",
        at: new Date().toISOString(),
        errors: 0,
        lines: [],
      })
    );
    await waitFor(() => container.textContent === "1|1/1|0");
    const card = scheduleLine(
      undefined,
      { lessonId: lesson.id, lineId: "main", errors: 1 },
      new Date()
    )!;
    await act(() =>
      putRecord(COLLECTIONS.srsCards, lessonCardId(lesson.id, "main"), card)
    );
    await waitFor(() => container.textContent === "1|1/1|1");
  });

  it("load the catalogue and a lesson", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn((url: string) =>
        Promise.resolve({
          ok: !url.includes("missing"),
          status: url.includes("missing") ? 404 : 200,
          json: () =>
            Promise.resolve(
              url.endsWith("catalogue.json")
                ? { format: CATALOGUE_FORMAT, schemaVersion: 1, courses: [] }
                : lesson
            ),
        })
      )
    );
    act(() => root.render(<Loader id={lesson.id} />));
    await waitFor(() => container.textContent === `cat-0|${lesson.id}`);
    act(() => root.render(<Loader id="test-course.missing" />));
    await waitFor(
      () => container.textContent === "cat-0|Lesson file not found (404)."
    );
    act(() => root.render(<Loader />));
    await waitFor(() => container.textContent === "cat-0|none");
    expect(fetch).toHaveBeenCalledTimes(3);
  });
});
