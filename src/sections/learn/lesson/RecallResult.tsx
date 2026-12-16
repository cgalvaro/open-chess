import { Button } from "@mui/material";
import { styled } from "@mui/material/styles";
import NextLink from "next/link";
import {
  KeyHint,
  Panel,
  RowItem,
  RowList,
  StatusChip,
  UiIcon,
} from "@/components/ui";
import type { LessonContext } from "./LessonPanel";
import type { LessonPlayer, RecallLineOutcome } from "./useLessonPlayer";
import { courseHref, lessonHref } from "../links";
import { dueWords } from "../words";

const H2 = styled("h2")({
  margin: 0,
  fontFamily: "var(--font-display)",
  fontSize: "var(--text-lg)",
  fontWeight: 600,
  letterSpacing: "var(--tracking-head)",
  color: "var(--color-ink)",
});

const Lead = styled("p")({
  margin: 0,
  fontSize: "var(--text-md)",
  lineHeight: 1.55,
  color: "var(--color-ink-2)",
  textWrap: "pretty",
});

const Stack = styled("div")({
  display: "flex",
  flexDirection: "column",
  gap: "var(--space-sm)",
});

const Actions = styled("div")({
  display: "flex",
  alignItems: "center",
  flexWrap: "wrap",
  gap: "var(--space-sm)",
});

const Mark = styled("span", {
  shouldForwardProp: (p) => p !== "ok",
})<{ ok: boolean }>(({ ok }) => ({
  display: "inline-grid",
  placeItems: "center",
  width: 28,
  height: 28,
  borderRadius: "var(--radius-sm)",
  background: ok ? "var(--color-accent-soft)" : "var(--color-paper-3)",
  color: ok ? "var(--color-accent-soft-ink)" : "var(--color-ink-2)",
}));

const errorWords = (l: RecallLineOutcome) =>
  l.errors === 0
    ? "Every move from memory"
    : `${l.errors} ${l.errors === 1 ? "error" : "errors"}${
        l.revealed ? `, ${l.revealed} shown` : ""
      }`;

function LineRow({ l }: { l: RecallLineOutcome }) {
  const ok = l.errors === 0;
  return (
    <RowItem
      leading={
        <Mark ok={ok} aria-hidden>
          <UiIcon name={ok ? "check" : "clock"} size={16} strokeWidth={2} />
        </Mark>
      }
      title={l.title}
      meta={errorWords(l)}
      trailing={
        ok ? (
          l.card ? (
            <StatusChip
              variant="ok"
              label={`Solid, next check ${dueWords(l.card.due)}`}
            />
          ) : (
            <StatusChip variant="ok" label="Solid" />
          )
        ) : (
          <StatusChip
            variant="solid"
            label={l.card ? `Back ${dueWords(l.card.due)}` : "Back for review"}
          />
        )
      }
    />
  );
}

/** The quiz result: what was solid, what comes back later, and what to do next. */
export function RecallResult({
  p,
  ctx,
}: {
  p: LessonPlayer;
  ctx: LessonContext;
}) {
  const lines = p.outcome?.lines ?? [];
  const solid = lines.filter((l) => l.errors === 0);
  const again = lines.filter((l) => l.errors > 0);
  const errors = lines.reduce((n, l) => n + l.errors, 0);

  const headline =
    again.length === 0
      ? lines.length === 1
        ? "You remembered the line"
        : `You remembered all ${lines.length} lines`
      : solid.length === 0
        ? "These lines need another look"
        : `${solid.length} of ${lines.length} lines solid`;

  const review = ctx.review;
  const primary = review ? (
    review.next ? (
      <Button
        variant="contained"
        data-learn-primary=""
        onClick={review.next.onNext}
      >
        Next review: {review.next.title}
        <KeyHint keys={["Enter"]} tone="onAccent" />
      </Button>
    ) : (
      <Button
        variant="contained"
        data-learn-primary=""
        component={NextLink}
        href="/learn"
      >
        Back to Learn
        <KeyHint keys={["Enter"]} tone="onAccent" />
      </Button>
    )
  ) : ctx.puzzles ? (
    <Button
      variant="contained"
      data-learn-primary=""
      component={NextLink}
      href={ctx.puzzles.href}
    >
      Practise {ctx.puzzles.name} puzzles
      <KeyHint keys={["Enter"]} tone="onAccent" />
    </Button>
  ) : ctx.nextLesson ? (
    <Button
      variant="contained"
      data-learn-primary=""
      component={NextLink}
      href={lessonHref(ctx.nextLesson.id)}
    >
      {ctx.nextLesson.title.length <= 30
        ? `Next: ${ctx.nextLesson.title}`
        : "Next lesson"}
      <KeyHint keys={["Enter"]} tone="onAccent" />
    </Button>
  ) : (
    <Button
      variant="contained"
      data-learn-primary=""
      component={NextLink}
      href={ctx.course ? courseHref(ctx.course.id) : "/learn"}
    >
      Back to the course
      <KeyHint keys={["Enter"]} tone="onAccent" />
    </Button>
  );

  return (
    <>
      <Stack>
        <H2>{headline}</H2>
        <Lead>
          {errors === 0
            ? again.length === 0 && solid.some((l) => l.card)
              ? "Clean. Lines that were due move further out in the schedule."
              : "Clean from memory. Nothing to review for this lesson."
            : "Lines with an error come back on a growing schedule: tomorrow, then 3, 7, 14 and 30 days while you keep them clean."}
        </Lead>
        {p.outcome?.error && (
          <Lead role="alert" style={{ color: "var(--color-error)" }}>
            The result could not be saved: {p.outcome.error}
          </Lead>
        )}
      </Stack>

      {solid.length > 0 && (
        <section aria-label="Solid lines">
          <RowList>
            {solid.map((l) => (
              <LineRow key={l.lineId} l={l} />
            ))}
          </RowList>
        </section>
      )}
      {again.length > 0 && (
        <section aria-label="Lines that come back">
          <RowList>
            {again.map((l) => (
              <LineRow key={l.lineId} l={l} />
            ))}
          </RowList>
        </section>
      )}

      {ctx.puzzles && !review && (
        <Panel padding="md">
          <Stack>
            <H2>Use it in real positions</H2>
            <Lead>
              That was the last lesson of {ctx.course?.title}.{" "}
              {ctx.puzzles.count} puzzles come from games in the{" "}
              {ctx.puzzles.name}; a short set shows the same ideas in action.
            </Lead>
          </Stack>
        </Panel>
      )}

      <Actions>
        {primary}
        {!review && ctx.puzzles && ctx.nextLesson && (
          <Button
            variant="outlined"
            component={NextLink}
            href={lessonHref(ctx.nextLesson.id)}
          >
            Next lesson
          </Button>
        )}
        {!review && (ctx.puzzles || ctx.nextLesson) && ctx.course && (
          <Button
            variant="text"
            component={NextLink}
            href={courseHref(ctx.course.id)}
          >
            Back to the course
          </Button>
        )}
        {!review && (
          <Button variant="text" onClick={p.actions.beginRecall}>
            Quiz again
          </Button>
        )}
      </Actions>
    </>
  );
}
