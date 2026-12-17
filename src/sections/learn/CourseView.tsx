import { Box, Button } from "@mui/material";
import { styled } from "@mui/material/styles";
import NextLink from "next/link";
import { useEffect, useState } from "react";
import {
  Card,
  EmptyState,
  Illustration,
  MiniBoard,
  PageHeader,
  ProgressBar,
  StatusChip,
  StickyActionBar,
  TextLink,
  UiIcon,
  VisuallyHidden,
} from "@/components/ui";
import { CatalogueLessonEntry, LessonSummary, useLesson } from "@/lib/lessons";
import {
  CourseStatus,
  LessonPosition,
  previewFen,
  stepOrdinal,
} from "@/lib/lessons/learnPlan";
import { puzzleLoader } from "@/lib/puzzles";
import { shell } from "@/theme/tokens";
import { CourseBadge } from "./CourseBadge";
import { courseActionLabel } from "./CourseRow";
import { LearnData, useCourse, useLessonSummaries } from "./hooks";
import {
  lessonHref,
  openingFamilyFor,
  openingPuzzlesHref,
  reviewHref,
} from "./links";
import { MoveProse } from "./MoveProse";
import { dueWords } from "./words";

const Hero = styled("div")({
  display: "flex",
  alignItems: "flex-start",
  gap: "var(--space-md)",
  "& > svg": { marginTop: 4 },
  "& header": { marginBottom: "var(--space-xl)" },
  "@media (max-width: 599px)": {
    "& > svg": { width: 56, height: 56 },
  },
});

const PHONE = `@media (max-width: ${shell.mobileMax}px)`;
const WIDE = `@media (min-width: ${shell.mobileMax + 1}px)`;

const Layout = styled("div")({
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr) 300px",
  gap: "var(--space-2xl)",
  alignItems: "start",
  "@media (max-width: 1023px)": {
    gridTemplateColumns: "minmax(0, 1fr)",
    gap: "var(--space-xl)",
  },
});

const Back = styled(NextLink)({
  display: "inline-flex",
  alignItems: "center",
  gap: 4,
  marginBottom: "var(--space-md)",
  marginLeft: -6,
  padding: "6px 8px 6px 4px",
  borderRadius: "var(--radius-control)",
  fontSize: "var(--text-sm)",
  fontWeight: 500,
  color: "var(--color-ink-2)",
  textDecoration: "none",
  "&:hover": { background: "var(--color-paper-2)" },
});

const Facts = styled("div")({
  display: "flex",
  alignItems: "center",
  flexWrap: "wrap",
  gap: "var(--space-xs) var(--space-lg)",
  margin: "calc(-1 * var(--space-md)) 0 var(--space-xl)",
  fontSize: "var(--text-sm)",
  color: "var(--color-ink-2)",
  "& > span": { display: "inline-flex", alignItems: "center", gap: 8 },
  "& svg": { color: "var(--color-muted)" },
  "& .bar": { width: 96 },
});

const Lessons = styled("ol")({
  listStyle: "none",
  margin: 0,
  padding: 0,
  display: "flex",
  flexDirection: "column",
  gap: "var(--space-md)",
});

const LessonBody = styled("span")({
  display: "grid",
  gridTemplateColumns: "40px minmax(0, 1fr) auto",
  columnGap: "var(--space-md)",
  alignItems: "start",
  "& .title": {
    display: "block",
    fontSize: "var(--text-md)",
    fontWeight: 700,
    lineHeight: 1.3,
    color: "var(--color-ink)",
  },
  "& .goal": {
    display: "block",
    marginTop: 4,
    fontSize: "var(--text-sm)",
    lineHeight: 1.5,
    color: "var(--color-ink-2)",
  },
  "& .meta": {
    display: "block",
    marginTop: 6,
    fontSize: "var(--text-xs)",
    color: "var(--color-muted)",
  },
  "& .trail": {
    display: "flex",
    flexDirection: "column",
    alignItems: "flex-end",
    gap: 6,
    paddingTop: 2,
  },
  "@media (max-width: 599px)": {
    gridTemplateColumns: "36px minmax(0, 1fr)",
    columnGap: "var(--space-sm)",
    "& .trail": {
      gridColumn: "2",
      flexDirection: "row",
      flexWrap: "wrap",
      alignItems: "center",
      justifyContent: "flex-start",
      marginTop: "var(--space-xs)",
    },
  },
});

const UpNext = styled("span")({
  display: "inline-flex",
  alignItems: "center",
  gap: 4,
  minHeight: 36,
  padding: "0 14px",
  borderRadius: "var(--radius-control)",
  background: "var(--color-accent)",
  color: "var(--color-accent-ink)",
  fontSize: "var(--text-sm)",
  fontWeight: 700,
  boxShadow: "0 var(--edge-button) 0 0 var(--color-accent-edge)",
  marginBottom: "var(--edge-button)",
});

const Step = styled("span", {
  shouldForwardProp: (p) => p !== "state",
})<{ state: "done" | "current" | "todo" }>(({ state }) => ({
  display: "grid",
  placeItems: "center",
  width: 36,
  height: 36,
  borderRadius: "var(--radius-control)",
  fontSize: "var(--text-md)",
  fontWeight: 600,
  fontVariantNumeric: "tabular-nums",
  background:
    state === "done"
      ? "var(--color-accent-soft)"
      : state === "current"
        ? "var(--color-accent)"
        : "var(--color-paper-3)",
  color:
    state === "done"
      ? "var(--color-accent-soft-ink)"
      : state === "current"
        ? "var(--color-accent-ink)"
        : "var(--color-ink-2)",
}));

const Aside = styled("aside")({
  display: "flex",
  flexDirection: "column",
  gap: "var(--space-lg)",
  "@media (max-width: 1023px)": {
    "& > :first-of-type": { display: "none" },
  },
});

const AsideNote = styled("div")({
  display: "flex",
  flexDirection: "column",
  gap: "var(--space-xs)",
  fontSize: "var(--text-sm)",
  lineHeight: 1.55,
  color: "var(--color-ink-2)",
  "& h2": {
    margin: 0,
    fontSize: "var(--text-md)",
    fontWeight: 600,
    color: "var(--color-ink)",
  },
});

const Skeleton = styled("div")({
  display: "flex",
  flexDirection: "column",
  gap: "var(--space-sm)",
  "& i": {
    display: "block",
    height: 84,
    borderRadius: "var(--radius-card)",
    background: "var(--color-paper-2)",
  },
});

function LessonRow({
  entry,
  index,
  summary,
  due,
  nextReview,
  open,
  current,
}: {
  entry: CatalogueLessonEntry;
  index: number;
  summary?: LessonSummary;
  due: number;
  /** When the next review of this lesson's lines is due, if not today. */
  nextReview?: string;
  open?: LessonPosition;
  current: boolean;
}) {
  const lesson = useLesson(entry.id);
  const l = lesson.data;
  const done = !!summary?.completed;
  const state = done ? "done" : current ? "current" : "todo";
  const where =
    open && l ? stepOrdinal(l, open.lineIndex, open.stepIndex) : undefined;
  const lines = l?.lines.length;

  let chip = null;
  if (open)
    chip = (
      <StatusChip
        variant="accent"
        label={
          where
            ? `In progress, move ${where.ordinal} of ${where.total}`
            : "In progress"
        }
      />
    );
  else if (done)
    chip = (
      <StatusChip
        variant="ok"
        icon="check"
        label={summary?.lastRecallPassed ? "Done, recalled" : "Done"}
      />
    );
  else if (current)
    chip = (
      <UpNext>
        Up next
        <UiIcon name="chevronRight" size={16} strokeWidth={2.6} />
      </UpNext>
    );

  return (
    <li>
      <Card
        href={lessonHref(entry.id)}
        padding="md"
        tone={current ? "tint" : "raised"}
        aria-current={current ? "step" : undefined}
      >
        <LessonBody>
          <Step state={state} aria-hidden>
            {done ? (
              <UiIcon name="check" size={16} strokeWidth={2.2} />
            ) : (
              index + 1
            )}
          </Step>
          <span style={{ minWidth: 0 }}>
            <span className="title">
              <VisuallyHidden>{`Lesson ${index + 1}: `}</VisuallyHidden>
              {entry.title}
            </span>
            <span className="goal">
              {l ? (
                <MoveProse
                  text={l.goal}
                  fallback={l.side === "white" ? "w" : "b"}
                />
              ) : lesson.error ? (
                "This lesson file could not load."
              ) : (
                " "
              )}
            </span>
            {l && (
              <span className="meta">
                {lines} {lines === 1 ? "line" : "lines"}, you play{" "}
                {l.side === "white" ? "White" : "Black"}
              </span>
            )}
          </span>
          <span className="trail">
            {chip}
            {due === 0 && nextReview && (
              <StatusChip
                variant="neutral"
                icon="clock"
                label={`Review ${dueWords(nextReview)}`}
              />
            )}
            {due > 0 && (
              <StatusChip
                variant="solid"
                icon="clock"
                label={
                  due === 1 ? "1 line to review" : `${due} lines to review`
                }
              />
            )}
          </span>
        </LessonBody>
      </Card>
    </li>
  );
}

const usePuzzleCount = (tags: string[] | undefined) => {
  const family = openingFamilyFor(tags);
  const [count, setCount] = useState<number>();
  useEffect(() => {
    if (!family) return;
    let active = true;
    puzzleLoader
      .loadIndex()
      .then((index) => {
        if (active)
          setCount(
            index.openings
              .filter((o) => family.tags.includes(o.key))
              .reduce((n, o) => n + o.count, 0)
          );
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [family]);
  return family && count ? { family, count } : undefined;
};

function CourseAside({ s }: { s: CourseStatus }) {
  const lesson = useLesson(s.course.lessons[0]?.id);
  const puzzles = usePuzzleCount(
    s.course.group === "openings" ? s.course.openingTags : undefined
  );
  const finished = s.completed === s.total && s.total > 0;
  return (
    <Aside aria-label="About this course">
      <Box sx={{ maxWidth: { xs: 220, md: 300 } }}>
        {lesson.data ? (
          <MiniBoard
            fen={previewFen(lesson.data)}
            orientation={lesson.data.side}
            size="100%"
            coordinates
            label={`Position from ${s.course.title}`}
          />
        ) : (
          <div
            style={{
              aspectRatio: "1 / 1",
              borderRadius: "var(--board-radius)",
              background: "var(--color-paper-2)",
            }}
          />
        )}
      </Box>
      {puzzles && (
        <AsideNote>
          <h2>Puzzles from this opening</h2>
          <span>
            {puzzles.count} puzzles come from real {puzzles.family.name} games.
            {finished
              ? " You finished the course: try a short set."
              : " They open up after the last lesson, or any time you like."}
          </span>
          <span>
            <TextLink href={openingPuzzlesHref(puzzles.family.key)}>
              Practise {puzzles.family.name} puzzles
            </TextLink>
          </span>
        </AsideNote>
      )}
      <AsideNote>
        <h2>How a lesson works</h2>
        <span>
          Read the idea, play the move on the board. A tempting mistake shows
          how it is punished. At the end, replay the lines from memory; misses
          come back for review.
        </span>
      </AsideNote>
    </Aside>
  );
}

/** /learn?course=<id>: the lessons of one course, in order, with status. */
export function CourseView({
  data,
  courseId,
}: {
  data: LearnData;
  courseId: string;
}) {
  const s = useCourse(data, courseId);
  const summaries = useLessonSummaries(s?.course);

  const back = (
    <Back href="/learn">
      <UiIcon name="chevronLeft" size={18} />
      All courses
    </Back>
  );

  if (data.error)
    return (
      <>
        {back}
        <EmptyState
          illustration={<Illustration name="offline" size={140} />}
          title="The course could not load"
          description={`${data.error.message} Lessons load once with a connection, then work offline.`}
          actions={
            <Button variant="contained" onClick={data.retry}>
              Try again
            </Button>
          }
        />
      </>
    );
  if (!data.catalogue || data.loading)
    return (
      <>
        {back}
        <Skeleton aria-busy aria-label="Loading the course">
          <i style={{ height: 60, width: "40%" }} />
          <i />
          <i />
          <i />
        </Skeleton>
      </>
    );
  if (!s)
    return (
      <>
        {back}
        <EmptyState
          illustration={<Illustration name="learn" size={140} />}
          title="This course does not exist"
          description="It may have been renamed. Pick one from the library."
          actions={
            <Button variant="contained" component={NextLink} href="/learn">
              All courses
            </Button>
          }
        />
      </>
    );

  const a = s.action;
  const href =
    a.kind === "continue" || a.kind === "next"
      ? lessonHref(a.lessonId)
      : a.kind === "review"
        ? reviewHref()
        : lessonHref(s.course.lessons[0].id);
  const label =
    a.kind === "done"
      ? "Replay lesson 1"
      : a.kind === "review"
        ? `Review ${a.count === 1 ? "1 line" : `${a.count} lines`}`
        : courseActionLabel(s) === "Start"
          ? "Start lesson 1"
          : courseActionLabel(s);
  const currentId =
    a.kind === "continue" || a.kind === "next" ? a.lessonId : undefined;

  return (
    <Box sx={{ paddingBottom: "var(--space-2xl)" }}>
      {back}
      <Hero>
        <CourseBadge group={s.course.group} courseId={s.course.id} size={72} />
        <div style={{ minWidth: 0, flex: 1 }}>
          <PageHeader
            title={s.course.title}
            description={s.course.summary}
            actions={
              <Box sx={{ [PHONE]: { display: "none" } }}>
                <Button
                  variant="contained"
                  size="hero"
                  component={NextLink}
                  href={href}
                >
                  {label}
                </Button>
              </Box>
            }
          />
        </div>
      </Hero>
      <Facts>
        <span>
          <UiIcon name="learn" size={17} />
          {s.total} {s.total === 1 ? "lesson" : "lessons"}
        </span>
        <span>
          <UiIcon name="star" size={17} />
          {s.course.level === "beginner"
            ? "Beginner"
            : s.course.level === "intermediate"
              ? "Intermediate"
              : "Advanced"}
        </span>
        <span>
          <span className="bar">
            <ProgressBar
              value={s.total ? (s.completed / s.total) * 100 : 0}
              height={5}
              label="Course progress"
            />
          </span>
          {s.completed === 0
            ? s.open
              ? "In progress"
              : "Not started"
            : s.completed === s.total
              ? "All done"
              : `${s.completed} of ${s.total} done`}
        </span>
        {s.dueCount > 0 && (
          <span>
            <UiIcon name="clock" size={17} />
            {s.dueCount === 1
              ? "1 line to review"
              : `${s.dueCount} lines to review`}
          </span>
        )}
      </Facts>
      <Layout>
        <section aria-label="Lessons">
          <Lessons>
            {s.course.lessons.map((entry, i) => (
              <LessonRow
                key={entry.id}
                entry={entry}
                index={i}
                summary={summaries.get(entry.id)}
                due={s.due.get(entry.id) ?? 0}
                nextReview={
                  data.upcoming.find((c) => c.lessonId === entry.id)?.due
                }
                open={s.open?.lessonId === entry.id ? s.open : undefined}
                current={entry.id === currentId}
              />
            ))}
          </Lessons>
        </section>
        <CourseAside s={s} />
      </Layout>
      <Box sx={{ [WIDE]: { display: "none" } }}>
        <StickyActionBar label="Course action">
          <Button
            variant="contained"
            size="hero"
            component={NextLink}
            href={href}
          >
            {label}
          </Button>
        </StickyActionBar>
      </Box>
    </Box>
  );
}
