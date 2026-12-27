import { styled } from "@mui/material/styles";
import NextLink from "next/link";
import { ProgressBar, UiIcon } from "@/components/ui";
import { CourseStatus } from "@/lib/lessons/learnPlan";
import { CourseBoard } from "./CourseBoard";
import { courseHref } from "./links";

/* One course as an entry of a catalogue: its own position on a board, the
 * title in the roman, the summary, and what comes next. The whole entry is a
 * link. A progress line appears once the course has been started. */

const Entry = styled(NextLink)({
  display: "grid",
  gridTemplateColumns: "132px minmax(0, 1fr)",
  columnGap: "var(--space-lg)",
  alignItems: "start",
  color: "var(--color-ink-2)",
  textDecoration: "none",
  "@media (max-width: 599px)": {
    gridTemplateColumns: "104px minmax(0, 1fr)",
    columnGap: "var(--space-md)",
  },
  "& .main": { minWidth: 0, display: "grid", gap: "var(--space-xs)" },
  "& .title": {
    marginTop: -5,
    fontFamily: "var(--font-display)",
    fontSize: "var(--text-lg)",
    lineHeight: 1.2,
    color: "var(--color-ink)",
    textWrap: "balance",
  },
  "& .summary": {
    fontSize: "var(--text-sm)",
    lineHeight: 1.5,
    color: "var(--color-muted)",
  },
  "& .foot": {
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "2px var(--space-md)",
    fontSize: "var(--text-sm)",
    color: "var(--color-muted)",
    fontVariantNumeric: "tabular-nums",
  },
  "& .next": {
    display: "inline-flex",
    alignItems: "center",
    gap: 4,
    fontWeight: 600,
    color: "var(--color-accent)",
    "& svg": { transition: "transform var(--dur-micro) var(--ease-out)" },
  },
  "& .board": {
    transition: "transform var(--dur-short) var(--ease-out)",
  },
  "@media (hover: hover)": {
    "&:hover .title": { color: "var(--color-accent)" },
    "&:hover .next svg": { transform: "translateX(3px)" },
    "&:hover .board": { transform: "translateY(-3px)" },
  },
  "&:focus-visible": {
    outline: "2px solid var(--color-focus)",
    outlineOffset: 8,
  },
  "@media (prefers-reduced-motion: reduce)": {
    "& .board, & .next svg": { transition: "none" },
  },
});

/** The words for what the course offers next. */
export const courseActionLabel = (s: CourseStatus): string => {
  const a = s.action;
  switch (a.kind) {
    case "continue":
      return `Continue lesson ${a.index + 1}`;
    case "review":
      return a.count === 1 ? "1 line to review" : `${a.count} lines to review`;
    case "next":
      return a.index === 0 && s.completed === 0
        ? "Start"
        : `Start lesson ${a.index + 1}`;
    case "done":
      return "Done";
  }
};

export const LEVEL: Record<string, string> = {
  beginner: "Beginner",
  intermediate: "Intermediate",
  advanced: "Advanced",
};

export function CourseRow({ s }: { s: CourseStatus }) {
  const { course } = s;
  const label = courseActionLabel(s);
  const ratio = s.total ? (s.completed / s.total) * 100 : 0;
  const finished = s.total > 0 && s.completed === s.total;
  const level = (LEVEL[course.level] ?? course.level).toLowerCase();
  return (
    <li>
      <Entry
        href={courseHref(course.id)}
        aria-label={`${course.title}. ${LEVEL[course.level] ?? course.level}. ${s.completed} of ${s.total} lessons done. ${label}.`}
      >
        <span className="board">
          <CourseBoard courseId={course.id} title={course.title} />
        </span>
        <span className="main">
          <span className="title">{course.title}</span>
          <span className="summary">{course.summary}</span>
          {s.completed > 0 && !finished && (
            <ProgressBar
              value={ratio}
              height={4}
              label={`${course.title} progress`}
            />
          )}
          <span className="foot">
            <span>
              {s.completed === 0
                ? `${s.total} ${s.total === 1 ? "lesson" : "lessons"}, ${level}`
                : `${s.completed} of ${s.total} lessons`}
            </span>
            <span className="next">
              {finished && <UiIcon name="check" size={16} strokeWidth={2.4} />}
              {label}
              {s.action.kind !== "done" && (
                <UiIcon name="chevronRight" size={16} />
              )}
            </span>
          </span>
        </span>
      </Entry>
    </li>
  );
}

export const CourseGrid = styled("ul")({
  listStyle: "none",
  margin: "var(--space-sm) 0 0",
  padding: 0,
  display: "grid",
  gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 420px), 1fr))",
  gap: "var(--space-xl) var(--space-2xl)",
  "& > li": { minWidth: 0 },
});
