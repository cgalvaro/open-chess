import { styled } from "@mui/material/styles";
import NextLink from "next/link";
import { MiniBoard, ProgressBar } from "@/components/ui";
import { useLesson } from "@/lib/lessons";
import { CourseStatus, previewFen } from "@/lib/lessons/learnPlan";
import { courseHref } from "./links";

/* An airy row for one course: its position as a small board, the title and
 * summary, progress, and what to do next in words. The whole row is a link. */

const Row = styled(NextLink)({
  position: "relative",
  display: "grid",
  gridTemplateColumns: "72px minmax(0, 1fr)",
  columnGap: "var(--space-md)",
  alignItems: "start",
  padding: "var(--space-sm) var(--row-pad-x)",
  borderRadius: "var(--radius-card)",
  color: "var(--color-ink-2)",
  textDecoration: "none",
  transition: "background-color var(--dur-micro) var(--ease-out)",
  "@media (hover: hover)": {
    "&:hover": { background: "var(--color-paper-2)" },
  },
  "&:active": { background: "var(--color-paper-3)" },
  "@media (max-width: 599px)": {
    gridTemplateColumns: "56px minmax(0, 1fr)",
    columnGap: "var(--space-sm)",
  },
});

const Thumb = styled("span")({
  display: "block",
  width: "100%",
  aspectRatio: "1 / 1",
  borderRadius: "var(--board-radius)",
  background: "var(--color-paper-3)",
  overflow: "hidden",
});

const Main = styled("span")({
  minWidth: 0,
  display: "flex",
  flexDirection: "column",
  gap: 3,
  "& .title": {
    fontSize: "var(--text-md)",
    fontWeight: 600,
    lineHeight: 1.3,
    color: "var(--color-ink)",
  },
  "& .summary": {
    fontSize: "var(--text-sm)",
    lineHeight: 1.45,
    color: "var(--color-muted)",
    display: "-webkit-box",
    WebkitLineClamp: 2,
    WebkitBoxOrient: "vertical",
    overflow: "hidden",
  },
  "& .foot": {
    marginTop: "var(--space-xs)",
    display: "flex",
    alignItems: "center",
    gap: "var(--space-sm)",
    fontSize: "var(--text-sm)",
    flexWrap: "wrap",
  },
  "& .bar": { width: 88, flex: "none" },
  "& .count": {
    color: "var(--color-ink-2)",
    fontVariantNumeric: "tabular-nums",
  },
  "& .next": { fontWeight: 600, color: "var(--color-accent)" },
  "& .done": { fontWeight: 600, color: "var(--color-accent-soft-ink)" },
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

function CourseThumb({ s }: { s: CourseStatus }) {
  const firstId = s.course.lessons[0]?.id;
  const lesson = useLesson(firstId);
  return (
    <Thumb aria-hidden>
      {lesson.data && (
        <MiniBoard
          fen={previewFen(lesson.data)}
          orientation={lesson.data.side}
          size="100%"
        />
      )}
    </Thumb>
  );
}

const LEVEL: Record<string, string> = {
  beginner: "Beginner",
  intermediate: "Intermediate",
  advanced: "Advanced",
};

export function CourseRow({ s }: { s: CourseStatus }) {
  const { course } = s;
  const label = courseActionLabel(s);
  const ratio = s.total ? (s.completed / s.total) * 100 : 0;
  return (
    <li>
      <Row
        href={courseHref(course.id)}
        aria-label={`${course.title}. ${s.completed} of ${s.total} lessons done. ${label}.`}
      >
        <CourseThumb s={s} />
        <Main>
          <span className="title">{course.title}</span>
          <span className="summary">{course.summary}</span>
          <span className="foot">
            {s.completed > 0 ? (
              <>
                <span className="bar">
                  <ProgressBar value={ratio} height={5} />
                </span>
                <span className="count">
                  {s.completed} of {s.total}
                </span>
              </>
            ) : (
              <span className="count">
                {LEVEL[course.level] ?? course.level}, {s.total}{" "}
                {s.total === 1 ? "lesson" : "lessons"}
              </span>
            )}
            <span className={s.action.kind === "done" ? "done" : "next"}>
              {label}
            </span>
          </span>
        </Main>
      </Row>
    </li>
  );
}

export const CourseGrid = styled("ul")({
  listStyle: "none",
  margin: "0 calc(-1 * var(--row-pad-x))",
  padding: 0,
  display: "grid",
  gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 420px), 1fr))",
  gap: "var(--space-xs) var(--space-lg)",
});
