import { styled } from "@mui/material/styles";
import { Card, ProgressBar, StatusChip, UiIcon } from "@/components/ui";
import { CourseStatus } from "@/lib/lessons/learnPlan";
import { CourseBadge } from "./CourseBadge";
import { courseHref } from "./links";

/* A raised card for one course: a chess glyph, the title and summary, the
 * level in words, progress as "n of m" with a bar, and what to do next. The
 * whole card is a link. A finished course carries a check and the word Done. */

const Body = styled("span")({
  display: "grid",
  gridTemplateColumns: "56px minmax(0, 1fr)",
  columnGap: "var(--space-md)",
  alignItems: "start",
  "& .badge": { position: "relative", display: "block", width: 56, height: 56 },
  "& .done": {
    position: "absolute",
    right: -4,
    bottom: -4,
    display: "grid",
    placeItems: "center",
    width: 24,
    height: 24,
    borderRadius: "50%",
    background: "var(--color-accent)",
    color: "var(--color-accent-ink)",
    boxShadow: "0 0 0 3px var(--color-surface)",
  },
  "& .main": {
    minWidth: 0,
    display: "flex",
    flexDirection: "column",
    gap: 4,
  },
  "& .title": {
    fontSize: "var(--text-md)",
    fontWeight: 700,
    lineHeight: 1.25,
    color: "var(--color-ink)",
  },
  "& .summary": {
    fontSize: "var(--text-sm)",
    lineHeight: 1.45,
    color: "var(--color-muted)",
  },
  "& .tags": {
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 6,
    marginTop: 4,
  },
  "& .progress": {
    gridColumn: "1 / -1",
    marginTop: "var(--space-md)",
    display: "flex",
    flexDirection: "column",
    gap: 6,
  },
  "& .row": {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "var(--space-sm)",
    fontSize: "var(--text-sm)",
  },
  "& .count": {
    color: "var(--color-ink-2)",
    fontVariantNumeric: "tabular-nums",
  },
  "& .next": {
    display: "inline-flex",
    alignItems: "center",
    gap: 2,
    fontWeight: 700,
    color: "var(--color-accent-soft-ink)",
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
  return (
    <li>
      <Card
        href={courseHref(course.id)}
        padding="md"
        aria-label={`${course.title}. ${LEVEL[course.level] ?? course.level}. ${s.completed} of ${s.total} lessons done. ${label}.`}
      >
        <Body>
          <span className="badge">
            <CourseBadge group={course.group} courseId={course.id} size={56} />
            {finished && (
              <span className="done" aria-hidden>
                <UiIcon name="check" size={14} strokeWidth={3} />
              </span>
            )}
          </span>
          <span className="main">
            <span className="title">{course.title}</span>
            <span className="summary">{course.summary}</span>
            <span className="tags">
              <StatusChip
                label={LEVEL[course.level] ?? course.level}
                variant="solid"
                size="sm"
              />
              {finished && (
                <StatusChip label="Done" variant="ok" icon="check" size="sm" />
              )}
            </span>
          </span>
          <span className="progress">
            <ProgressBar
              value={ratio}
              height={8}
              label={`${course.title} progress`}
            />
            <span className="row">
              <span className="count">
                {s.completed === 0
                  ? `${s.total} ${s.total === 1 ? "lesson" : "lessons"}`
                  : `${s.completed} of ${s.total} lessons`}
              </span>
              <span className="next">
                {label}
                {s.action.kind !== "done" && (
                  <UiIcon name="chevronRight" size={16} strokeWidth={2.4} />
                )}
              </span>
            </span>
          </span>
        </Body>
      </Card>
    </li>
  );
}

export const CourseGrid = styled("ul")({
  listStyle: "none",
  margin: 0,
  padding: 0,
  display: "grid",
  gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 380px), 1fr))",
  gap: "var(--space-md)",
  "& > li": { minWidth: 0, display: "flex", flexDirection: "column" },
  "& > li > [data-card]": { flex: 1 },
});
