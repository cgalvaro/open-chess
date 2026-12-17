import { Box, Button } from "@mui/material";
import { styled } from "@mui/material/styles";
import { useRouter } from "next/router";
import { useMemo } from "react";
import {
  EmptyState,
  Illustration,
  PageHeader,
  RowItem,
  RowList,
  Section,
  TextLink,
  UiIcon,
} from "@/components/ui";
import {
  COURSE_GROUPS,
  COURSE_GROUP_TITLES,
  findLessonEntry,
  groupDueByLesson,
} from "@/lib/lessons";
import { CourseGrid, CourseRow } from "./CourseRow";
import { CourseView } from "./CourseView";
import { LearnData, useLearnData } from "./hooks";
import { reviewHref } from "./links";
import { NextStep } from "./NextStep";
import { dueWords, plural } from "./words";

const Regions = styled("div")({
  display: "flex",
  flexDirection: "column",
  gap: "var(--region-gap)",
});

const Jump = styled("nav")({
  display: "flex",
  flexWrap: "nowrap",
  overflowX: "auto",
  scrollbarWidth: "none",
  "&::-webkit-scrollbar": { display: "none" },
  "@media (max-width: 599px)": {
    margin:
      "calc(-1 * var(--space-lg)) calc(-1 * var(--space-md)) var(--space-xl)",
    padding: "0 var(--space-md)",
  },
  gap: "var(--space-xs)",
  marginTop: "calc(-1 * var(--space-lg))",
  marginBottom: "var(--space-xl)",
  "& a": {
    flex: "none",
    display: "inline-flex",
    alignItems: "center",
    gap: 6,
    minHeight: 44,
    padding: "0 16px",
    borderRadius: "var(--radius-pill)",
    background: "var(--color-paper-2)",
    color: "var(--color-ink-2)",
    fontSize: "var(--text-sm)",
    fontWeight: 500,
    textDecoration: "none",
    transition: "background-color var(--dur-micro) var(--ease-out)",
    "&:hover": { background: "var(--color-paper-3)" },
    "& .n": { color: "var(--color-muted)", fontVariantNumeric: "tabular-nums" },
  },
});

const SkeletonRows = styled("div")({
  display: "grid",
  gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 380px), 1fr))",
  gap: "var(--space-md)",
  "& i": {
    display: "block",
    height: 168,
    borderRadius: "var(--radius-card)",
    background: "var(--color-paper-2)",
  },
});

const DueMark = styled("span")({
  display: "inline-grid",
  placeItems: "center",
  width: 32,
  height: 32,
  borderRadius: "var(--radius-sm)",
  background: "var(--color-paper-3)",
  color: "var(--color-ink-2)",
});

/** Due reviews, one row per lesson; else the next ones coming up. */
function Reviews({ data }: { data: LearnData }) {
  const groups = useMemo(
    () => [...groupDueByLesson(data.due).entries()],
    [data.due]
  );
  const soon = useMemo(() => {
    const map = new Map<string, { lines: number; due: string }>();
    for (const c of data.upcoming) {
      const g = map.get(c.lessonId);
      if (g) g.lines++;
      else map.set(c.lessonId, { lines: 1, due: c.due });
    }
    return [...map.entries()].slice(0, 3);
  }, [data.upcoming]);
  const catalogue = data.catalogue;
  if (!catalogue) return null;
  const where = (lessonId: string) => {
    const loc = findLessonEntry(catalogue, lessonId);
    return {
      title: loc?.entry.title ?? lessonId,
      meta: loc ? `${loc.course.title}, lesson ${loc.index + 1}` : undefined,
    };
  };

  if (groups.length) {
    return (
      <Section
        title="Due for review"
        note={
          <TextLink href={reviewHref()}>Review all {data.due.length}</TextLink>
        }
      >
        <RowList aria-label="Lessons with lines due">
          {groups.map(([lessonId, lines]) => (
            <RowItem
              key={lessonId}
              href={reviewHref(lessonId)}
              leading={
                <DueMark>
                  <UiIcon name="clock" size={17} />
                </DueMark>
              }
              {...where(lessonId)}
              trailing={
                <span style={{ fontWeight: 600, color: "var(--color-accent)" }}>
                  {plural(lines.length, "line")}
                </span>
              }
            />
          ))}
        </RowList>
      </Section>
    );
  }
  if (!soon.length) return null;
  return (
    <Section title="Coming back for review" note="Nothing due today">
      <RowList aria-label="Lines coming back for review">
        {soon.map(([lessonId, g]) => (
          <RowItem
            key={lessonId}
            leading={
              <DueMark>
                <UiIcon name="clock" size={17} />
              </DueMark>
            }
            {...where(lessonId)}
            trailing={
              <span>
                {plural(g.lines, "line")} {dueWords(g.due)}
              </span>
            }
          />
        ))}
      </RowList>
    </Section>
  );
}

function Library({ data }: { data: LearnData }) {
  const groups = useMemo(
    () =>
      COURSE_GROUPS.map((g) => ({
        group: g,
        title: COURSE_GROUP_TITLES[g],
        statuses: data.statuses.filter((s) => s.course.group === g),
      })).filter((g) => g.statuses.length > 0),
    [data.statuses]
  );
  const description = data.loading
    ? "Short lessons played on the board, one idea at a time."
    : data.completed === 0
      ? `${data.total} short lessons played on the board, one idea at a time.`
      : `${data.completed} of ${data.total} lessons done, each one played on the board.`;

  return (
    <>
      <PageHeader title="Learn" description={description} />
      {data.error ? (
        <EmptyState
          illustration={<Illustration name="offline" size={140} />}
          title="The lessons could not load"
          description={`${data.error.message} Lessons load once with a connection, then work offline.`}
          actions={
            <Button variant="contained" onClick={data.retry}>
              Try again
            </Button>
          }
        />
      ) : (
        <>
          <NextStep data={data} />
          {groups.length > 1 && (
            <Jump aria-label="Course groups">
              {groups.map((g) => (
                <a key={g.group} href={`#group-${g.group}`}>
                  {g.title}
                  <span className="n">{g.statuses.length}</span>
                </a>
              ))}
            </Jump>
          )}
          <Regions>
            <Reviews data={data} />
            {data.loading && !data.catalogue ? (
              <Section title="Courses" aria-busy>
                <SkeletonRows aria-hidden>
                  <i />
                  <i />
                  <i />
                  <i />
                </SkeletonRows>
              </Section>
            ) : groups.length === 0 ? (
              <EmptyState
                illustration={<Illustration name="learn" size={140} />}
                title="No courses yet"
                description="The lesson catalogue is empty. Courses appear here as soon as they are added."
              />
            ) : (
              groups.map((g) => {
                const done = g.statuses.reduce((n, s) => n + s.completed, 0);
                const total = g.statuses.reduce((n, s) => n + s.total, 0);
                return (
                  <Section
                    key={g.group}
                    id={`group-${g.group}`}
                    title={g.title}
                    note={
                      done > 0
                        ? `${done} of ${total} lessons done`
                        : `${g.statuses.length} ${g.statuses.length === 1 ? "course" : "courses"}, ${total} lessons`
                    }
                    style={{ scrollMarginTop: 24 }}
                  >
                    <CourseGrid aria-label={`${g.title} courses`}>
                      {g.statuses.map((s) => (
                        <CourseRow key={s.course.id} s={s} />
                      ))}
                    </CourseGrid>
                  </Section>
                );
              })
            )}
          </Regions>
        </>
      )}
    </>
  );
}

/** /learn: the course library, or one course with ?course=<id>. */
export default function LearnPage() {
  const router = useRouter();
  const data = useLearnData();
  const raw = router.query.course;
  const courseId = typeof raw === "string" && raw ? raw : undefined;
  if (!router.isReady) return null;
  if (courseId) {
    return <CourseView data={data} courseId={courseId} />;
  }
  return (
    <Box sx={{ paddingBottom: "var(--space-2xl)" }}>
      <Library data={data} />
    </Box>
  );
}
