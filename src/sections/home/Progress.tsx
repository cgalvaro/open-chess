import { styled } from "@mui/material/styles";
import { useMemo } from "react";
import {
  buildWeek,
  Card,
  Illustration,
  TextLink,
  UiIcon,
  WeekStrip,
} from "@/components/ui";
import { BotMark } from "@/sections/ladder/BotMark";
import { RecordMarks } from "@/sections/ladder/RecordMarks";
import { HomeData } from "./hooks";
import { Block, RowsSkeleton } from "./parts";

const Heading = styled("h2")({
  margin: 0,
  fontFamily: "var(--font-display)",
  fontSize: "var(--text-lg)",
  fontWeight: 600,
  letterSpacing: "var(--tracking-display)",
  color: "var(--color-ink)",
});

const Group = styled("div")({
  display: "flex",
  flexDirection: "column",
  gap: "var(--space-sm)",
  "& + &": { marginTop: "var(--space-xl)" },
});

const Big = styled("div")({
  fontFamily: "var(--font-display)",
  fontSize: "var(--text-xl)",
  fontWeight: 600,
  letterSpacing: "var(--tracking-display)",
  fontVariantNumeric: "tabular-nums",
  color: "var(--color-ink)",
  "& small": {
    fontFamily: "var(--font-body)",
    fontSize: "var(--text-sm)",
    fontWeight: 400,
    letterSpacing: 0,
    color: "var(--color-muted)",
    marginLeft: 6,
  },
});

const Flame = styled("span")({
  display: "inline-grid",
  placeItems: "center",
  flex: "none",
  width: 48,
  height: 48,
  borderRadius: "var(--radius-control)",
  background: "var(--color-accent-soft)",
  color: "var(--color-accent-soft-ink)",
});

const StreakHead = styled("div")({
  display: "flex",
  alignItems: "center",
  gap: "var(--space-md)",
});

const Note = styled("p")({
  margin: 0,
  fontSize: "var(--text-sm)",
  lineHeight: 1.5,
  color: "var(--color-ink-2)",
});

const Marks = styled("div")({
  display: "flex",
  alignItems: "center",
  // One line at 390 px: ten marks and nine small gaps fit the panel.
  flexWrap: "nowrap",
  gap: 4,
  // Locked bots stay legible in dark mode: a ring and less fade.
  "& [data-locked] > span": {
    opacity: 0.85,
    boxShadow: "inset 0 0 0 1.5px var(--color-rule)",
  },
});

/* Empty days of the week strip need an edge on the card in dark mode. */
const Week = styled("div")({
  "& li:not([aria-label*='today']) i:empty": {
    boxShadow: "inset 0 0 0 1.5px var(--color-rule)",
  },
});

const Next = styled("div")({
  display: "flex",
  alignItems: "center",
  gap: "var(--space-sm)",
  "& .who": { minWidth: 0, flex: 1 },
  "& .name": { fontWeight: 600, color: "var(--color-ink)" },
});

const days = (n: number) => `${n} ${n === 1 ? "day" : "days"}`;

/** The training streak and its week. */
export function StreakCard({ data }: { data: HomeData }) {
  const { today, streak } = data;
  const week = useMemo(() => {
    if (!today || streak.status !== "ready") return [];
    return buildWeek(today, new Set(streak.data.trainedDates), {
      done: "trained",
      none: "no training",
      today: "today, not trained yet",
    });
  }, [today, streak]);
  return (
    <Card as="section" aria-label="Training streak">
      <Heading>Training streak</Heading>
      <Group style={{ marginTop: "var(--space-md)" }}>
        <Block
          state={streak}
          skeleton={<RowsSkeleton rows={1} />}
          what="Your streak"
        >
          {(s) => (
            <>
              <StreakHead>
                <Flame aria-hidden>
                  <UiIcon name="flame" size={26} />
                </Flame>
                <Big>
                  {days(s.current)}
                  {s.best > s.current && <small>best {days(s.best)}</small>}
                </Big>
              </StreakHead>
              <Week>
                <WeekStrip days={week} label="This week" />
              </Week>
              <Note>
                {s.current === 0
                  ? "Finish a lesson, a puzzle or a game today to start one."
                  : s.trainedToday
                    ? "You trained today. Come back tomorrow to keep it."
                    : "Train today to keep it going."}
              </Note>
            </>
          )}
        </Block>
      </Group>
    </Card>
  );
}

const Top = styled("div")({
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  gap: "var(--space-md)",
});

/** Progress up the bot ladder. */
export function LadderCard({ data }: { data: HomeData }) {
  const { ladder } = data;
  return (
    <Card as="section" aria-label="Bot ladder">
      <Top>
        <div style={{ minWidth: 0 }}>
          <Heading>Bot ladder</Heading>
          <Group style={{ marginTop: "var(--space-sm)" }}>
            {ladder.loading ? (
              <RowsSkeleton rows={1} />
            ) : ladder.error ? (
              <Note role="alert">
                The ladder could not be read on this device.
              </Note>
            ) : (
              <Big>
                {ladder.beaten} of {ladder.total}
                <small>bots beaten</small>
              </Big>
            )}
          </Group>
        </div>
        <span aria-hidden style={{ flex: "none", display: "grid" }}>
          <Illustration name="play" size={88} />
        </span>
      </Top>
      {!ladder.loading && !ladder.error && (
        <Group style={{ marginTop: "var(--space-md)" }}>
          <Marks aria-label="Bots on the ladder">
            {ladder.rungs.map((r) => (
              <span
                key={r.bot.id}
                data-locked={r.status === "locked" ? "" : undefined}
                title={`${r.bot.name}, ${r.status === "beaten" ? "beaten" : r.status === "locked" ? "locked" : "next"}`}
              >
                <BotMark
                  botId={r.bot.id}
                  size={26}
                  locked={r.status === "locked"}
                />
              </span>
            ))}
          </Marks>
          {ladder.current && !ladder.complete ? (
            <Next>
              <div className="who">
                <span className="name">{ladder.current.bot.name}</span> is next.{" "}
                {ladder.current.recordText}.
              </div>
              <RecordMarks record={ladder.current.record} size={22} />
            </Next>
          ) : ladder.complete ? (
            <Note>You beat every bot on the ladder.</Note>
          ) : null}
          <TextLink href="/play">Open the ladder</TextLink>
        </Group>
      )}
    </Card>
  );
}
