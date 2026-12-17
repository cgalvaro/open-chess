import { Box, Button, CircularProgress, useMediaQuery } from "@mui/material";
import { useRouter } from "next/router";
import NextLink from "next/link";
import { useEffect, useMemo, useState } from "react";
import Board from "@/components/board";
import { EmptyState, Illustration } from "@/components/ui";
import { stageHeight, WIDE_QUERY } from "@/sections/analysis/workspace";
import { Color } from "@/types/enums";
import {
  Lesson,
  LessonLineCard,
  findLessonEntry,
  groupDueByLesson,
  useCatalogue,
  useDueReviews,
  useLesson,
} from "@/lib/lessons";
import { COLLECTIONS, useRecords } from "@/lib/storage";
import { LessonPosition, openPosition } from "@/lib/lessons/learnPlan";
import { puzzleLoader } from "@/lib/puzzles";
import { lessonGameAtom } from "../states";
import { openingFamilyFor, openingPuzzlesHref } from "../links";
import {
  Header,
  LessonContext,
  LessonFeedback,
  LessonPanel,
  PuzzleOffer,
} from "./LessonPanel";
import { useLessonPlayer } from "./useLessonPlayer";
import { useLessonKeys } from "./useLessonKeys";

const first = (v: unknown): string | undefined => {
  const x = Array.isArray(v) ? v[0] : v;
  return typeof x === "string" && x ? x : undefined;
};

function Loading({ label }: { label: string }) {
  return (
    <Box
      role="status"
      sx={{
        display: "flex",
        alignItems: "center",
        gap: "var(--space-sm)",
        color: "var(--color-muted)",
        fontSize: "var(--text-sm)",
        minHeight: 160,
        justifyContent: "center",
      }}
    >
      <CircularProgress size={18} />
      {label}
    </Box>
  );
}

function Message({
  title,
  description,
  retry,
}: {
  title: string;
  description: string;
  retry?: boolean;
}) {
  return (
    <Box sx={{ maxWidth: 640, marginX: "auto", paddingTop: "var(--space-xl)" }}>
      <EmptyState
        illustration={
          <Illustration name={retry ? "offline" : "learn"} size={140} />
        }
        size="page"
        title={title}
        description={description}
        actions={
          <>
            {retry && (
              <Button
                variant="contained"
                onClick={() => window.location.reload()}
              >
                Try again
              </Button>
            )}
            <Button
              variant={retry ? "text" : "contained"}
              component={NextLink}
              href="/learn"
            >
              All courses
            </Button>
          </>
        }
      />
    </Box>
  );
}

/** Puzzles of the course's opening, after the last lesson of an opening course. */
const usePuzzleOffer = (
  tags: string[] | undefined,
  enabled: boolean
): PuzzleOffer | undefined => {
  const family = enabled ? openingFamilyFor(tags) : undefined;
  const [count, setCount] = useState<number>();
  useEffect(() => {
    if (!family) return;
    let active = true;
    puzzleLoader
      .loadIndex()
      .then((index) => {
        if (!active) return;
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
  return family && count
    ? { href: openingPuzzlesHref(family.key), name: family.name, count }
    : undefined;
};

/** The board and the lesson panel, side by side or stacked. */
function LessonStage({
  lesson,
  ctx,
  mode,
  reviewLines,
  resume,
}: {
  lesson: Lesson;
  ctx: LessonContext;
  mode: "lesson" | "review";
  reviewLines?: string[];
  resume?: LessonPosition;
}) {
  const wide = useMediaQuery(WIDE_QUERY, { noSsr: true });
  const p = useLessonPlayer({ lesson, mode, reviewLines, resume });
  useLessonKeys(p);
  const color = lesson.side === "white" ? Color.White : Color.Black;

  const board = (
    <Board
      id="LessonBoard"
      ref={p.boardRef}
      gameAtom={lessonGameAtom}
      canPlay={color}
      boardOrientation={color}
      interactive={p.interactive}
      onMoveAttempt={p.onMoveAttempt}
      arrows={p.arrows}
      squareMarks={p.squareMarks}
      hidePlayers
      fit={wide ? "contain" : "width"}
      compact={!wide}
      ariaLabel={`Lesson board, you play ${lesson.side === "white" ? "White" : "Black"}`}
    />
  );
  const panel = (
    <LessonPanel p={p} ctx={ctx} feedbackOutside={!wide} hideHeader={!wide} />
  );

  if (!wide) {
    return (
      <Box
        sx={{
          display: "grid",
          gap: "6px",
          paddingBottom: "var(--space-xl)",
        }}
      >
        <Header p={p} ctx={ctx} compact />
        {/* The takeaways and the result are read, not played: the board steps aside. */}
        {p.phase !== "summary" && p.phase !== "result" && (
          <Box
            sx={{
              // Tablets in portrait: the board leaves room for the card and the dock.
              width: "min(100%, 60dvh, 560px)",
              marginX: "auto",
            }}
          >
            {board}
          </Box>
        )}
        <LessonFeedback p={p} />
        <Box component="section" aria-label="Lesson">
          {panel}
        </Box>
      </Box>
    );
  }
  return (
    <Box
      sx={{
        display: "grid",
        gridTemplateColumns: "minmax(0, 1fr) clamp(360px, 34%, 460px)",
        columnGap: { md: "var(--space-xl)", lg: "var(--space-2xl)" },
        ...stageHeight,
        minHeight: 560,
      }}
    >
      <Box sx={{ minWidth: 0, minHeight: 0, height: "100%" }}>
        <Box sx={{ width: "100%", height: "100%" }}>{board}</Box>
      </Box>
      <Box
        component="section"
        aria-label="Lesson"
        sx={{
          minWidth: 0,
          minHeight: 0,
          overflowY: "auto",
          scrollbarWidth: "thin",
          paddingRight: "var(--space-2xs)",
          paddingTop: "var(--space-xs)",
        }}
      >
        {panel}
      </Box>
    </Box>
  );
}

/** One lesson: /learn/lesson?id=... */
function SingleLesson({ lessonId }: { lessonId: string }) {
  const cat = useCatalogue();
  const lesson = useLesson(lessonId);
  const progress = useRecords<unknown>(COLLECTIONS.lessonProgress);
  const loc = cat.data ? findLessonEntry(cat.data, lessonId) : undefined;
  const isLast = !!loc && loc.index === loc.course.lessons.length - 1;
  const puzzles = usePuzzleOffer(
    loc?.course.group === "openings" ? loc.course.openingTags : undefined,
    isLast
  );
  // Read when the stage mounts; the player keeps its own state after that.
  const resume = progress.loading
    ? undefined
    : openPosition(progress.records, lessonId);

  if (lesson.error)
    return (
      <Message
        title="This lesson could not open"
        description={`${lesson.error.message} Lessons load once with a connection, then work offline.`}
        retry
      />
    );
  if (!lesson.data || progress.loading || cat.loading)
    return <Loading label="Opening the lesson" />;

  const ctx: LessonContext = {
    course: loc?.course,
    index: loc?.index ?? 0,
    nextLesson: loc ? loc.course.lessons[loc.index + 1] : undefined,
    puzzles,
  };
  return (
    <LessonStage
      key={lesson.data.id}
      lesson={lesson.data}
      ctx={ctx}
      mode="lesson"
      resume={resume}
    />
  );
}

/** A review session over due lines, one lesson at a time: /learn/lesson?review=1 */
function ReviewSession({ only }: { only?: string }) {
  const { cards, loading } = useDueReviews();
  const cat = useCatalogue();
  // The queue is fixed when the session starts, so finished lessons stay in it.
  const [queue, setQueue] = useState<[string, string[]][]>();
  const [index, setIndex] = useState(0);
  useEffect(() => {
    if (queue || loading || !cat.data) return;
    const known = new Set(
      cat.data.courses.flatMap((c) => c.lessons.map((l) => l.id))
    );
    const due: LessonLineCard[] = cards.filter(
      (c) => known.has(c.lessonId) && (!only || c.lessonId === only)
    );
    setQueue([...groupDueByLesson(due).entries()]);
  }, [queue, loading, cards, cat.data, only]);

  const current = queue?.[index];
  const lesson = useLesson(current?.[0]);
  const titles = useMemo(
    () =>
      new Map(
        (cat.data?.courses ?? []).flatMap((c) =>
          c.lessons.map((l) => [l.id, l.title] as const)
        )
      ),
    [cat.data]
  );

  if (cat.error)
    return (
      <Message
        title="Reviews could not load"
        description={`${cat.error.message} Check the connection once; after that lessons work offline.`}
        retry
      />
    );
  if (!queue) return <Loading label="Gathering your reviews" />;
  if (queue.length === 0)
    return (
      <Message
        title="Nothing to review today"
        description="Lines you miss in a recall quiz come back here on a schedule: the next day, then after 3, 7, 14 and 30 days."
      />
    );
  if (lesson.error)
    return (
      <Message
        title="This review could not open"
        description={lesson.error.message}
        retry
      />
    );
  if (!lesson.data || !current) return <Loading label="Opening the review" />;

  const loc = cat.data ? findLessonEntry(cat.data, current[0]) : undefined;
  const next = queue[index + 1];
  const ctx: LessonContext = {
    course: loc?.course,
    index: loc?.index ?? 0,
    review: {
      position: index + 1,
      total: queue.length,
      next: next
        ? {
            title: titles.get(next[0]) ?? next[0],
            onNext: () => setIndex((i) => i + 1),
          }
        : undefined,
    },
  };
  return (
    <LessonStage
      key={`review-${lesson.data.id}-${index}`}
      lesson={lesson.data}
      ctx={ctx}
      mode="review"
      reviewLines={current[1]}
    />
  );
}

/** /learn/lesson: one lesson (?id=) or a review session (?review=1). */
export default function LessonWorkspace() {
  const router = useRouter();
  if (!router.isReady) return <Loading label="Opening the lesson" />;
  const id = first(router.query.id);
  const review = first(router.query.review);
  if (review) return <ReviewSession only={id} />;
  if (!id)
    return (
      <Message
        title="No lesson chosen"
        description="Pick a course on the Learn page, then a lesson in it."
      />
    );
  return <SingleLesson key={id} lessonId={id} />;
}
