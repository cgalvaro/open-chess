import { Button } from "@mui/material";
import { styled } from "@mui/material/styles";
import NextLink from "next/link";
import { useState } from "react";
import {
  MiniBoard,
  moveNumberLabel,
  MoveText,
  ProgressBar,
  Section,
} from "@/components/ui";
import type { ErrorFact, Habit, HabitId } from "@/lib/insights";
import { puzzleHref } from "@/lib/puzzles/query";
import { BoardRow } from "./BoardRow";
import { ReasonText } from "./ReasonText";
import { habitFacts, HABITS, percent, themeOf, trainLabel } from "./words";

const Rows = styled("div")({
  display: "grid",
  margin: "0 calc(-1 * var(--space-sm))",
});

const Row = styled("button")({
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr) minmax(90px, 220px) 5ch",
  alignItems: "center",
  columnGap: "var(--space-lg)",
  minHeight: "var(--row-h)",
  padding: "var(--space-xs) var(--space-sm)",
  border: "none",
  borderRadius: "var(--radius-control)",
  background: "transparent",
  color: "var(--color-ink-2)",
  font: "inherit",
  textAlign: "left",
  cursor: "pointer",
  transition: "background-color var(--dur-micro) var(--ease-out)",
  "& .name": {
    display: "block",
    fontSize: "var(--text-md)",
    fontWeight: 600,
    lineHeight: 1.35,
    color: "var(--color-ink)",
  },
  "& .facts": {
    display: "block",
    marginTop: 2,
    fontSize: "var(--text-sm)",
    color: "var(--color-muted)",
  },
  "& .share": {
    fontSize: "var(--text-md)",
    fontVariantNumeric: "tabular-nums",
    textAlign: "right",
    color: "var(--color-ink)",
  },
  "@media (hover: hover)": {
    "&:hover": { background: "var(--color-paper-2)" },
  },
  "&:focus-visible": {
    outline: "2px solid var(--color-focus)",
    outlineOffset: -2,
  },
  '&[aria-pressed="true"]': {
    background: "var(--color-accent-soft)",
    "& .name, & .share": { color: "var(--color-accent-soft-ink)" },
    "& .facts": { color: "var(--color-accent-soft-ink)" },
  },
  "@media (max-width: 599px)": {
    gridTemplateColumns: "minmax(0, 1fr) 5ch",
    rowGap: "var(--space-xs)",
    "& .bar": { gridColumn: "1 / -1", gridRow: 2 },
  },
});

const Advice = styled("p")({
  margin: 0,
  maxWidth: "60ch",
  fontSize: "var(--text-lg)",
  lineHeight: 1.5,
  color: "var(--color-ink)",
  textWrap: "pretty",
});

const Actions = styled("div")({
  display: "flex",
  flexWrap: "wrap",
  gap: "var(--space-sm)",
  marginTop: "var(--space-md)",
});

const Boards = styled(BoardRow)({ marginTop: "var(--space-xl)" });

const Example = styled(NextLink)({
  display: "block",
  color: "inherit",
  textDecoration: "none",
  "& .said": {
    display: "block",
    margin: "var(--space-sm) 0 0",
    fontSize: "var(--text-md)",
    lineHeight: 1.5,
    color: "var(--color-ink)",
    textWrap: "pretty",
  },
  "& .where": {
    display: "block",
    marginTop: "var(--space-2xs)",
    fontSize: "var(--text-sm)",
    color: "var(--color-muted)",
  },
  "&:hover .where": {
    color: "var(--color-accent)",
    textDecoration: "underline",
    textUnderlineOffset: "0.2em",
  },
  "&:focus-visible": {
    outline: "2px solid var(--color-focus)",
    outlineOffset: 4,
  },
});

/** The review of the game, open at the move. */
export const momentHref = (gameId: number, ply: number) =>
  `/analysis?gameId=${gameId}&ply=${ply}`;

/** A mistake of the owner's: the board before it, the move and the reason. */
export function ErrorExample({ error }: { error: ErrorFact }) {
  const { side, reason } = error;
  return (
    <Example href={momentHref(error.gameId, error.ply + 1)}>
      <MiniBoard
        fen={error.fenBefore}
        size="100%"
        coordinates
        orientation={side === "w" ? "white" : "black"}
        lastMove={[error.from, error.to]}
        arrows={[{ from: error.from, to: error.to, color: "var(--q-mistake)" }]}
        label={`Your move ${error.san} against ${error.opponent}`}
      />
      <span className="said">
        <strong>
          {moveNumberLabel(error.ply, true)}
          <MoveText san={error.san} side={side} />
        </strong>{" "}
        <ReasonText reason={reason} />
      </span>
      <span className="where">Against {error.opponent}</span>
    </Example>
  );
}

/** What costs the most, and for the chosen habit the advice and the proof. */
export function Habits({ habits }: { habits: Habit[] }) {
  const [chosen, setChosen] = useState<HabitId>();
  const habit = habits.find((h) => h.id === chosen) ?? habits[0];
  if (!habit) return null;
  const theme = themeOf(habit);
  const most = Math.max(...habits.map((h) => h.share));
  return (
    <>
      <Section
        title="What costs you games"
        note="Share of the winning chances you lose"
      >
        <Rows role="group" aria-label="Habits, the costliest first">
          {habits.map((h) => (
            <Row
              key={h.id}
              type="button"
              aria-pressed={h.id === habit.id}
              onClick={() => setChosen(h.id)}
            >
              <span>
                <span className="name">{HABITS[h.id].name}</span>
                <span className="facts">{habitFacts(h)}</span>
              </span>
              <span className="bar">
                <ProgressBar
                  value={(h.share / most) * 100}
                  color="var(--q-mistake)"
                />
              </span>
              <span className="share">{percent(h.share)}</span>
            </Row>
          ))}
        </Rows>
      </Section>

      <Section
        key={habit.id}
        className="oc-swap"
        title={HABITS[habit.id].name}
        aria-live="polite"
      >
        <Advice>{HABITS[habit.id].advice}</Advice>
        {theme && (
          <Actions>
            <Button
              component={NextLink}
              href={puzzleHref({ theme })}
              variant="contained"
            >
              {trainLabel(theme)}
            </Button>
          </Actions>
        )}
        <Boards aria-label="From your games">
          {habit.examples.slice(0, 3).map((e, i) => (
            <li
              key={`${e.gameId}-${e.ply}`}
              className="oc-rise"
              style={{ animationDelay: `${i * 60}ms` }}
            >
              <ErrorExample error={e} />
            </li>
          ))}
        </Boards>
      </Section>
    </>
  );
}
