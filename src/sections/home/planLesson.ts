/**
 * The lesson row of Home's plan. The row shows the lesson the owner would
 * open next; it is never marked Done, because that lesson is not done. When a
 * lesson was finished today the row says so in its own title and keeps the
 * next lesson in the meta line, so the check mark belongs to the finished
 * work. A lesson left half way stays "In progress" whatever else happened.
 */
export type LessonPlanState = "due" | "done" | "todo" | "going";

export interface LessonPlanInput {
  /** Next lesson title. */
  title: string;
  /** "Italian Game, step 7 of 19" or "Opening principles, lesson 1 of 6". */
  where: string;
  kind: "continue" | "next";
  /** Lines due for review. */
  reviews: number;
  doneToday: boolean;
}

export interface LessonPlanRow {
  title: string;
  meta: string;
  state: LessonPlanState;
  chip: string;
  /** True when the link should open the review instead of the lesson. */
  review: boolean;
}

export const lessonPlanRow = (i: LessonPlanInput): LessonPlanRow => {
  if (i.reviews > 0)
    return {
      title: i.title,
      meta: i.where,
      state: "due",
      chip: `${i.reviews} ${i.reviews === 1 ? "line" : "lines"} to review`,
      review: true,
    };
  if (i.kind === "continue")
    return {
      title: i.title,
      meta: i.where,
      state: "going",
      chip: "In progress",
      review: false,
    };
  if (i.doneToday)
    return {
      title: "Lesson done today",
      meta: `Next: ${i.title}`,
      state: "done",
      chip: "Done",
      review: false,
    };
  return {
    title: i.title,
    meta: i.where,
    state: "todo",
    chip: "To do",
    review: false,
  };
};
