import { Button } from "@mui/material";
import NextLink from "next/link";
import { useRouter } from "next/router";
import { ReactNode, useEffect } from "react";
import {
  KeyHint,
  Scene,
  SceneActions,
  SceneContext,
  SceneFacts,
  SceneText,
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
      title: rec.course.lessons[rec.index]?.title ?? rec.course.title,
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
      context: `${rec.course.title}, lesson ${rec.index + 1} of ${rec.course.lessons.length}`,
      title: rec.course.lessons[rec.index]?.title ?? rec.course.title,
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
  if (!rec || data.loading)
    return (
      <Scene name="opening" aria-busy aria-label="Next lesson">
        <SceneContext>Learn</SceneContext>
        <h1>Finding your next lesson</h1>
      </Scene>
    );

  if (rec.kind === "allDone")
    return (
      <Scene name="endgame" aria-label="Next lesson">
        <SceneContext>Learn</SceneContext>
        <h1>Every lesson is done</h1>
        <SceneText>
          Replay any course from its page, or turn the ideas into practice with
          puzzles.
        </SceneText>
      </Scene>
    );
  if (!view) return null;

  return (
    <Scene
      name={rec.kind === "review" ? "endgame" : "opening"}
      aria-label="Next lesson"
    >
      <SceneContext>{view.context ?? "Lines to review"}</SceneContext>
      <h1>{view.title}</h1>
      <SceneText>{view.text}</SceneText>
      {view.facts.length > 0 && (
        <SceneFacts>
          {view.facts.map((f) => (
            <span key={f.text}>
              <UiIcon name={f.icon} size={17} />
              {f.text}
            </span>
          ))}
        </SceneFacts>
      )}
      <SceneActions>
        <Button
          variant="contained"
          color="wood"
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
          <TextLink href={view.secondary.href}>{view.secondary.label}</TextLink>
        )}
      </SceneActions>
    </Scene>
  );
}
