import { Button } from "@mui/material";
import { styled } from "@mui/material/styles";
import NextLink from "next/link";
import { useRouter } from "next/router";
import { ReactNode, useEffect } from "react";
import { KeyHint, MiniBoard, Panel, TextLink, UiIcon } from "@/components/ui";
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

/* The one next step on /learn, as Home leads with its next action: the same
 * soft green panel, the heading first with the course as a muted line under
 * it, a primary button and a TextLink secondary, and the real position on
 * the right. */

const Lead = styled("div")({
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr) 216px",
  gap: "var(--space-2xl)",
  alignItems: "center",
  "@media (max-width: 799px)": { gap: "var(--space-xl)" },
  "@media (max-width: 599px)": {
    gridTemplateColumns: "minmax(0, 1fr)",
    gap: "var(--space-md)",
    "& figure": { display: "none" },
  },
});

const Copy = styled("div")({
  minWidth: 0,
  display: "flex",
  flexDirection: "column",
  alignItems: "flex-start",
  gap: "var(--space-sm)",
  padding: "var(--space-xs) 0 var(--space-xs) var(--space-xs)",
  "@media (max-width: 599px)": { padding: 0 },
});

const Context = styled("p")({
  margin: 0,
  fontSize: "var(--text-sm)",
  color: "var(--color-muted)",
});

const Title = styled("h2")({
  margin: 0,
  fontSize: "var(--text-xl)",
  lineHeight: 1.2,
  letterSpacing: "var(--tracking-head)",
  maxWidth: "34ch",
  textWrap: "balance",
  "@media (max-width: 599px)": { fontSize: "var(--text-lg)" },
});

const Text = styled("p")({
  margin: 0,
  maxWidth: "54ch",
  color: "var(--color-ink-2)",
  lineHeight: 1.55,
  "@media (max-width: 599px)": { fontSize: "var(--text-sm)" },
});

const Facts = styled("p")({
  margin: 0,
  display: "flex",
  alignItems: "center",
  flexWrap: "wrap",
  gap: "var(--space-xs) var(--space-md)",
  fontSize: "var(--text-sm)",
  color: "var(--color-ink-2)",
  "& > span": { display: "inline-flex", alignItems: "center", gap: 8 },
  "& svg": { color: "var(--color-muted)" },
});

const Action = styled("div")({
  marginTop: "var(--space-sm)",
  display: "flex",
  flexWrap: "wrap",
  gap: "var(--space-sm)",
  "@media (max-width: 599px)": {
    gridColumn: "1 / -1",
    width: "100%",
    marginTop: 0,
    "& .MuiButton-contained": { width: "100%" },
  },
});

const Skeleton = styled("div")({
  height: 216,
  borderRadius: "var(--radius-panel)",
  background: "var(--color-paper-2)",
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
  if (!view) return null;

  return (
    <Panel
      as="section"
      tone="tint"
      aria-labelledby="learn-next-title"
      style={{ marginBottom: "var(--region-gap)" }}
    >
      <Lead>
        <Copy>
          <Title id="learn-next-title">{view.title}</Title>
          {view.context && <Context>{view.context}</Context>}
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
              size="large"
              component={NextLink}
              href={view.href}
            >
              {view.label}
              <KeyHint keys={["Enter"]} tone="onAccent" />
            </Button>
            {view.secondary && (
              <TextLink href={view.secondary.href}>
                {view.secondary.label}
              </TextLink>
            )}
          </Action>
        </Copy>
        <figure style={{ margin: 0, minWidth: 0 }}>
          {view.fen ? (
            <MiniBoard
              fen={view.fen}
              orientation={view.orientation}
              size="100%"
              coordinates
              label={`Position: ${view.title}`}
            />
          ) : (
            <div
              style={{
                aspectRatio: "1 / 1",
                borderRadius: "var(--board-radius)",
                background: "var(--color-paper-3)",
              }}
            />
          )}
        </figure>
      </Lead>
    </Panel>
  );
}
