// Helpers over the catalogue. Pure.
import {
  COURSE_GROUPS,
  COURSE_GROUP_TITLES,
  Catalogue,
  CatalogueCourse,
  CatalogueLessonEntry,
  CourseGroup,
} from "./types";

export interface CourseGroupView {
  group: CourseGroup;
  title: string;
  /** Sorted by order, then title. May be empty. */
  courses: CatalogueCourse[];
}

/** All five groups in display order, each with its courses sorted. */
export const groupCourses = (catalogue: Catalogue): CourseGroupView[] =>
  COURSE_GROUPS.map((group) => ({
    group,
    title: COURSE_GROUP_TITLES[group],
    courses: catalogue.courses
      .filter((c) => c.group === group)
      .sort((a, b) => a.order - b.order || a.title.localeCompare(b.title)),
  }));

export const findCourse = (catalogue: Catalogue, courseId: string) =>
  catalogue.courses.find((c) => c.id === courseId);

export interface LessonLocation {
  course: CatalogueCourse;
  entry: CatalogueLessonEntry;
  index: number;
}

export const findLessonEntry = (
  catalogue: Catalogue,
  lessonId: string
): LessonLocation | undefined => {
  for (const course of catalogue.courses) {
    const index = course.lessons.findIndex((l) => l.id === lessonId);
    if (index >= 0) return { course, entry: course.lessons[index], index };
  }
  return undefined;
};

/** The lesson after `lessonId` in its course, if any. */
export const nextLessonEntry = (
  catalogue: Catalogue,
  lessonId: string
): CatalogueLessonEntry | undefined => {
  const loc = findLessonEntry(catalogue, lessonId);
  return loc?.course.lessons[loc.index + 1];
};

/** Courses whose opening tags include any of `tags` (Lichess puzzle tags). */
export const coursesForOpeningTags = (catalogue: Catalogue, tags: string[]) =>
  catalogue.courses.filter((c) => c.openingTags?.some((t) => tags.includes(t)));
