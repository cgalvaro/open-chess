import { Button } from "@mui/material";
import { styled } from "@mui/material/styles";
import NextLink from "next/link";
import { useRouter } from "next/router";
import { ReactNode, useEffect } from "react";
import {
  Card,
  Illustration,
  IllustrationName,
  KeyHint,
  TextLink,
  UiIcon,
} from "@/components/ui";
import { findLessonEntry, useLesson } from "@/lib/lessons";
import {
  Recommendation,
  previewFen,
  stepOrdinal,
} from "@/lib/lessons/learnPlan";
import { gameAt } from "./lesson/useLessonPlayer";
import type { LearnData } from "./hooks";
import { MoveProse } from "./MoveProse";
import { courseHref, lessonHref, reviewHref } from "./links";

/* The one next step on /learn, as Home leads with its next action: the green
 * hero card with the learn picture, the heading, one hero button. Phone: the
 * picture sits beside the title; desktop: it stands at the left. */

const Layout = styled("div")({
  display: "grid",
  gridTemplateAreas: '"title art" "body body"',
  gridTemplateColumns: "minmax(0, 1fr) auto",
  columnGap: "var(--space-md)",
  alignItems: "center",
  "& .title": { gridArea: "title", minWidth: 0 },
  "& .art": { gridArea: "art", display: "grid", placeItems: "center" },
  "& .art .big": { display: "none" },
  "& .body": { gridArea: "body", minWidth: 0 },
  "@media (min-width: 720px)": {
    gridTemplateAreas: '"art title" "art body"',
    gridTemplateColumns: "auto minmax(0, 1fr)",
    columnGap: "var(--space-xl)",
    alignItems: "start",
    "& .art": { alignSelf: "center", gridRow: "1 / span 2" },
    "& .art .small": { display: "none" },
    "& .art .big": { display: "block" },
  },
});

const Context = styled("p")({
  margin: "0 0 var(--space-2xs)",
  fontSize: "var(--text-sm)",
  fontWeight: 600,
  color: "var(--color-accent-soft-ink)",
});

const Title = styled("h2")({
  margin: 0,
  fontFamily: "var(--font-display)",
  fontSize: "var(--text-xl)",
  lineHeight: 1.2,
  fontWeight: "var(--title-weight)",
  letterSpacing: "var(--tracking-display)",
  color: "var(--color-ink)",
  textWrap: "balance",
});

const Text = styled("p")({
  margin: "var(--space-sm) 0 0",
  maxWidth: "56ch",
  fontSize: "var(--text-md)",
  lineHeight: 1.5,
  color: "var(--color-accent-soft-ink)",
  textWrap: "pretty",
  "@media (max-width: 719px)": {
    fontSize: "var(--text-sm)",
    display: "-webkit-box",
    WebkitLineClamp: 3,
    WebkitBoxOrient: "vertical",
    overflow: "hidden",
  },
});

const Facts = styled("p")({
  margin: "var(--space-sm) 0 0",
  display: "flex",
  alignItems: "center",
  flexWrap: "wrap",
  gap: "var(--space-2xs) var(--space-md)",
  fontSize: "var(--text-sm)",
  fontWeight: 600,
  color: "var(--color-accent-soft-ink)",
  "& > span": { display: "inline-flex", alignItems: "center", gap: 6 },
});

const Action = styled("div")({
  marginTop: "var(--space-md)",
  display: "flex",
  alignItems: "center",
  flexWrap: "wrap",
  gap: "var(--space-md)",
  "& > .MuiButton-root": { marginBottom: "var(--edge-button)" },
  "@media (hover: none)": { "& .hint": { display: "none" } },
  "@media (max-width: 599px)": {
    "& > .MuiButton-root": { flex: "1 1 100%" },
  },
});

const Skeleton = styled("div")({
  minHeight: 200,
  borderRadius: "var(--radius-card)",
  background: "var(--color-accent-soft)",
  opacity: 0.6,
  marginBottom: "var(--region-gap)",
});

interface View {
  /** Muted line under the heading: the course and lesson number. */
  context?: string;
  title: string;
  text: ReactNode;
  facts: { icon: "pawn" | "clock" | "book" | "learn"; text: string }[];
  href: string;
  label: string;
  fen?: string;
  orientation: "white" | "black";
  secondary?: { href: string; label: string };
}

function useView(data: LearnData, rec: Recommendation): View | undefined {
  const lessonId =
    rec.kind === "continue" || rec.kind === "next" ? rec.lessonId : undefined;
  const lesson = useLesson(lessonId);
  const reviewLesson = useLesson(
    rec.kind === "review" ? data.due[0]?.lessonId : undefined
  );
  const l = lesson.data;

  if (rec.kind === "continue") {
    const pos = rec.position;
    const step = l ? stepOrdinal(l, pos.lineIndex, pos.stepIndex) : undefined;
    const line = l?.lines[pos.lineIndex];
    return {
      context: `${rec.course.title}, lesson ${rec.index + 1} of ${rec.course.lessons.length}`,
      title: `Continue: ${rec.course.lessons[rec.index]?.title ?? ""}`,
      text: l ? (
        <MoveProse text={l.goal} fallback={l.side === "white" ? "w" : "b"} />
      ) : (
        "Pick up the lesson where you stopped."
      ),
      facts: [
        ...(step
          ? [
              {
                icon: "pawn" as const,
                text: `Move ${step.ordinal} of ${step.total}`,
              },
            ]
          : []),
        ...(l && l.lines.length > 1
          ? [
              {
                icon: "book" as const,
                text: `Line ${pos.lineIndex + 1} of ${l.lines.length}`,
              },
            ]
          : []),
        ...(data.due.length
          ? [
              {
                icon: "clock" as const,
                text: `${data.due.length} ${data.due.length === 1 ? "line" : "lines"} to review`,
              },
            ]
          : []),
      ],
      href: lessonHref(rec.lessonId),
      label: `Continue lesson ${rec.index + 1}`,
      fen: l && line ? gameAt(l, line, pos.stepIndex).fen() : undefined,
      orientation: l?.side ?? "white",
      secondary: data.due.length
        ? { href: reviewHref(), label: "Review first" }
        : undefined,
    };
  }
  if (rec.kind === "review") {
    const r = reviewLesson.data;
    const entry =
      r && data.catalogue ? findLessonEntry(data.catalogue, r.id) : undefined;
    return {
      title:
        rec.count === 1
          ? "One line to replay from memory"
          : `${rec.count} lines to replay from memory`,
      text: "Lines you missed in a quiz come back here. Replaying them now, before they fade, is the fastest way to keep an opening.",
      facts: [
        {
          icon: "learn",
          text: `${rec.lessons} ${rec.lessons === 1 ? "lesson" : "lessons"}`,
        },
        ...(entry
          ? [{ icon: "book" as const, text: `First: ${entry.entry.title}` }]
          : []),
      ],
      href: reviewHref(),
      label: "Start the review",
      fen: r ? previewFen(r) : undefined,
      orientation: r?.side ?? "white",
    };
  }
  if (rec.kind === "next") {
    const lines = l?.lines.length;
    return {
      context: rec.first
        ? `Lesson 1 of ${rec.course.lessons.length}`
        : `${rec.course.title}, lesson ${rec.index + 1} of ${rec.course.lessons.length}`,
      title: rec.first
        ? `${rec.course.title}: ${rec.course.lessons[0]?.title ?? ""}`
        : `Next: ${rec.course.lessons[rec.index]?.title ?? ""}`,
      text: rec.first ? (
        rec.course.summary
      ) : l ? (
        <MoveProse text={l.goal} fallback={l.side === "white" ? "w" : "b"} />
      ) : (
        rec.course.summary
      ),
      facts: [
        ...(l
          ? [
              {
                icon: "pawn" as const,
                text: `You play ${l.side === "white" ? "White" : "Black"}`,
              },
            ]
          : []),
        ...(lines
          ? [
              {
                icon: "book" as const,
                text: `${lines} ${lines === 1 ? "line" : "lines"} on the board`,
              },
            ]
          : []),
        ...(rec.first
          ? [
              {
                icon: "learn" as const,
                text: `${rec.course.lessons.length} short lessons`,
              },
            ]
          : []),
      ],
      href: lessonHref(rec.lessonId),
      label: rec.first
        ? "Start the first lesson"
        : `Start lesson ${rec.index + 1}`,
      fen: l ? previewFen(l) : undefined,
      orientation: l?.side ?? "white",
      secondary: rec.first
        ? undefined
        : { href: courseHref(rec.course.id), label: "See the course" },
    };
  }
  return undefined;
}

/** The single recommended next step that leads /learn. */
export function NextStep({ data }: { data: LearnData }) {
  const router = useRouter();
  const rec = data.recommendation;
  const view = useView(data, rec ?? { kind: "allDone" });
  const href = view?.href;
  useEffect(() => {
    if (!href) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Enter" || e.metaKey || e.ctrlKey || e.altKey) return;
      const t = e.target as HTMLElement | null;
      // A focused link, button or field handles Enter itself.
      if (t?.closest?.("a, button, input, textarea, select, [role='button']"))
        return;
      e.preventDefault();
      void router.push(href);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [href, router]);
  if (!rec || data.loading) return <Skeleton aria-hidden />;

  const art: IllustrationName =
    rec.kind === "review"
      ? "review"
      : rec.kind === "allDone"
        ? "allDone"
        : "learn";
  if (rec.kind === "allDone")
    return (
      <Card
        as="section"
        tone="tint"
        aria-labelledby="learn-next-title"
        style={{ marginBottom: "var(--region-gap)" }}
      >
        <Layout>
          <div className="title">
            <Title id="learn-next-title">Every lesson is done</Title>
          </div>
          <div className="art" aria-hidden>
            <span className="small">
              <Illustration name="allDone" size={80} />
            </span>
            <span className="big">
              <Illustration name="allDone" size={144} />
            </span>
          </div>
          <div className="body">
            <Text>
              Replay any course from its page, or turn the ideas into practice
              with puzzles.
            </Text>
          </div>
        </Layout>
      </Card>
    );
  if (!view) return null;

  return (
    <Card
      as="section"
      tone="tint"
      aria-labelledby="learn-next-title"
      style={{ marginBottom: "var(--region-gap)" }}
    >
      <Layout>
        <div className="title">
          {view.context && <Context>{view.context}</Context>}
          <Title id="learn-next-title">{view.title}</Title>
        </div>
        <div className="art" aria-hidden>
          <span className="small">
            <Illustration name={art} size={80} />
          </span>
          <span className="big">
            <Illustration name={art} size={144} />
          </span>
        </div>
        <div className="body">
          <Text>{view.text}</Text>
          {view.facts.length > 0 && (
            <Facts>
              {view.facts.map((f) => (
                <span key={f.text}>
                  <UiIcon name={f.icon} size={17} />
                  {f.text}
                </span>
              ))}
            </Facts>
          )}
          <Action>
            <Button
              variant="contained"
              size="hero"
              component={NextLink}
              href={view.href}
              endIcon={
                <span className="hint">
                  <KeyHint keys={["Enter"]} tone="onAccent" />
                </span>
              }
            >
              {view.label}
            </Button>
            {view.secondary && (
              <TextLink href={view.secondary.href}>
                {view.secondary.label}
              </TextLink>
            )}
          </Action>
        </div>
      </Layout>
    </Card>
  );
}
