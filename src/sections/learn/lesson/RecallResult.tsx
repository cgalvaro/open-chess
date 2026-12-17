import { Button } from "@mui/material";
import { styled } from "@mui/material/styles";
import NextLink from "next/link";
import {
  Card,
  KeyHint,
  RowItem,
  RowList,
  StatusChip,
  UiIcon,
} from "@/components/ui";
import type { LessonContext } from "./LessonPanel";
import { Actions, Dock, HeroCard, btnSize, usePhone } from "./dock";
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
  const phone = usePhone();
  const size = btnSize(phone);
  const hint = <KeyHint keys={["Enter"]} tone="onAccent" />;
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
        ? "No line solid yet"
        : `${solid.length} of ${lines.length} lines solid`;

  const review = ctx.review;
  const primary = review ? (
    review.next ? (
      <Button
        variant="contained"
        size={size}
        data-learn-primary=""
        onClick={review.next.onNext}
      >
        Next review: {review.next.title}
        {!phone && hint}
      </Button>
    ) : (
      <Button
        variant="contained"
        size={size}
        data-learn-primary=""
        component={NextLink}
        href="/learn"
      >
        Back to Learn
        {!phone && hint}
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
      {!phone && hint}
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
      {!phone && hint}
    </Button>
  ) : (
    <Button
      variant="contained"
      data-learn-primary=""
      component={NextLink}
      href={ctx.course ? courseHref(ctx.course.id) : "/learn"}
    >
      Back to the course
      {!phone && hint}
    </Button>
  );

  const secondary = (
    <>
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
    </>
  );

  return (
    <>
      <HeroCard
        scene={again.length === 0 ? "allDone" : "learn"}
        neutral={again.length > 0}
        label="Result"
        title={
          <span
            style={{ display: "inline-flex", alignItems: "center", gap: 8 }}
          >
            <UiIcon name="check" size={22} strokeWidth={3} />
            Lesson done
          </span>
        }
      >
        <Stack>
          <Lead style={{ color: "inherit" }}>
            {headline}.{" "}
            {errors === 0 &&
              (again.length === 0 && solid.some((l) => l.card)
                ? "Lines that were due move further out."
                : "Nothing to review for this lesson.")}
          </Lead>
          {p.outcome?.error && (
            <Lead role="alert" style={{ color: "var(--color-error)" }}>
              The result could not be saved: {p.outcome.error}
            </Lead>
          )}
          {!phone && <Actions>{primary}</Actions>}
        </Stack>
      </HeroCard>

      {again.length > 0 && (
        <Card
          padding="md"
          as="section"
          aria-label="Lines that need another look"
        >
          <Stack>
            <H2>These lines need another look</H2>
            <Lead>
              They come back for review: tomorrow, then after 3, 7, 14 and 30
              days.
            </Lead>
          </Stack>
        </Card>
      )}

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
        <Card padding="md">
          <Stack>
            <H2>Use it in real positions</H2>
            <Lead>
              That was the last lesson of {ctx.course?.title}.{" "}
              {ctx.puzzles.count} puzzles come from games in the{" "}
              {ctx.puzzles.name}; a short set shows the same ideas in action.
            </Lead>
          </Stack>
        </Card>
      )}

      <Actions>{secondary}</Actions>
      {phone && <Dock label="Next step">{primary}</Dock>}
    </>
  );
}
