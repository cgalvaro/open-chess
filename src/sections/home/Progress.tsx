import { styled } from "@mui/material/styles";
import { useMemo } from "react";
import {
  buildWeek,
  Panel,
  Sparkline,
  StatTile,
  TextLink,
  WeekStrip,
} from "@/components/ui";
import { BotMark } from "@/sections/ladder/BotMark";
import { MatchStrip } from "@/sections/ladder/MatchStrip";
import { HomeData, RatingStat } from "./hooks";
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

const Label = styled("div")({
  fontSize: "var(--text-sm)",
  color: "var(--color-muted)",
});

const Pair = styled("div")({
  display: "grid",
  gridTemplateColumns: "1fr 1fr",
  gap: "var(--space-lg)",
  "@media (max-width: 420px)": { gridTemplateColumns: "1fr" },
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
});

const Next = styled("div")({
  display: "flex",
  alignItems: "center",
  gap: "var(--space-sm)",
  "& .who": { minWidth: 0, flex: 1 },
  "& .name": { fontWeight: 600, color: "var(--color-ink)" },
});

function Rating({
  label,
  stat,
  empty,
  hint,
}: {
  label: string;
  stat?: RatingStat;
  empty: string;
  hint: string;
}) {
  return (
    <StatTile
      size="md"
      label={label}
      value={stat?.value}
      emptyValue={empty}
      delta={stat?.delta30d}
      sub={
        stat
          ? `${stat.delta30d !== undefined ? "in 30 days, " : ""}${stat.note}`
          : hint
      }
      sparkline={
        stat && stat.history.length > 1 ? (
          <Sparkline
            data={stat.history}
            width={72}
            height={30}
            label={`${label} over time, now ${stat.value}`}
          />
        ) : undefined
      }
    />
  );
}

const days = (n: number) => `${n} ${n === 1 ? "day" : "days"}`;

/** Ratings, the training streak and the ladder: one soft panel of figures. */
export function Progress({ data }: { data: HomeData }) {
  const { today, ratings, streak, ladder } = data;
  const week = useMemo(() => {
    if (!today || streak.status !== "ready") return [];
    return buildWeek(today, new Set(streak.data.trainedDates), {
      done: "trained",
      none: "no training",
      today: "today, not trained yet",
    });
  }, [today, streak]);

  return (
    <Panel as="section" aria-label="Your progress">
      <Heading>Your progress</Heading>

      <Group style={{ marginTop: "var(--space-lg)" }}>
        <Block
          state={ratings}
          skeleton={<RowsSkeleton rows={1} />}
          what="Your ratings"
        >
          {(r) => (
            <Pair>
              <Rating
                label="Play rating"
                stat={r.play}
                empty="Not rated"
                hint="Play a bot to get one"
              />
              <Rating
                label="Puzzle rating"
                stat={r.puzzle}
                empty="Not rated"
                hint="Solve a puzzle to get one"
              />
            </Pair>
          )}
        </Block>
      </Group>

      <Group>
        <Label>Training streak</Label>
        <Block
          state={streak}
          skeleton={<RowsSkeleton rows={1} />}
          what="Your streak"
        >
          {(s) => (
            <>
              <Big>
                {days(s.current)}
                {s.best > s.current && <small>best {days(s.best)}</small>}
              </Big>
              <WeekStrip days={week} label="This week" />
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

      <Group>
        <Label>Bot ladder</Label>
        {ladder.loading ? (
          <RowsSkeleton rows={1} />
        ) : ladder.error ? (
          <Note role="alert">The ladder could not be read on this device.</Note>
        ) : (
          <>
            <Big>
              {ladder.beaten} of {ladder.total}
              <small>bots beaten</small>
            </Big>
            <Marks aria-label="Bots on the ladder">
              {ladder.rungs.map((r) => (
                <span
                  key={r.bot.id}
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
                  <span className="name">{ladder.current.bot.name}</span> is
                  next. {ladder.current.matchText}.
                </div>
                <MatchStrip
                  results={ladder.current.results}
                  size={22}
                  label={`Match against ${ladder.current.bot.name}: ${ladder.current.matchText}`}
                />
              </Next>
            ) : ladder.complete ? (
              <Note>You beat every bot on the ladder.</Note>
            ) : null}
            <TextLink href="/play">Open the ladder</TextLink>
          </>
        )}
      </Group>
    </Panel>
  );
}
