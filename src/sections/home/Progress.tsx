import { styled } from "@mui/material/styles";
import { useAtomValue } from "jotai";
import { useMemo } from "react";
import { pieceSetAtom } from "@/components/board/states";
import { buildWeek, Section, TextLink, WeekStrip } from "@/components/ui";
import { assetPath } from "@/lib/assetPath";
import { botMarkPiece } from "@/sections/ladder/labels";
import { RecordMarks } from "@/sections/ladder/RecordMarks";
import { HomeData } from "./hooks";
import { Block, RowsSkeleton } from "./parts";

const Stack = styled("div")({
  display: "flex",
  flexDirection: "column",
  alignItems: "stretch",
  gap: "var(--space-md)",
});

const Big = styled("div")({
  display: "flex",
  alignItems: "baseline",
  gap: "var(--space-xs)",
  fontFamily: "var(--font-display)",
  fontSize: "var(--text-3xl)",
  fontWeight: "var(--figure-weight)",
  lineHeight: 0.95,
  letterSpacing: "var(--tracking-display)",
  fontVariantNumeric: "tabular-nums lining-nums",
  color: "var(--color-ink)",
  "& small": {
    fontFamily: "var(--font-body)",
    fontSize: "var(--text-sm)",
    letterSpacing: 0,
    color: "var(--color-muted)",
  },
});

const Note = styled("p")({
  margin: 0,
  fontSize: "var(--text-sm)",
  lineHeight: 1.5,
  color: "var(--color-ink-2)",
});

/* The ladder is a rank of the board: each bot's own piece on its square. */
const Rank = styled("ol")({
  display: "grid",
  gridAutoFlow: "column",
  gridAutoColumns: "minmax(0, 1fr)",
  margin: 0,
  padding: 0,
  listStyle: "none",
  "& li": {
    position: "relative",
    aspectRatio: "1",
    background: "var(--sq-light)",
  },
  "& li:nth-of-type(even)": { background: "var(--sq-dark)" },
  "& i": {
    position: "absolute",
    inset: "8%",
    backgroundSize: "contain",
    backgroundPosition: "center",
    backgroundRepeat: "no-repeat",
  },
  "& li[data-s='locked'] i": { opacity: 0.4 },
  // The next one stands on a marked square, as the last move does.
  "& li[data-s='current']": {
    boxShadow: "inset 0 0 0 2px var(--color-ink)",
  },
});

const Next = styled("div")({
  display: "flex",
  alignItems: "center",
  gap: "var(--space-sm)",
  fontSize: "var(--text-sm)",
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
    <Section title="Training streak" aria-label="Training streak">
      <Block
        state={streak}
        skeleton={<RowsSkeleton rows={1} />}
        what="Your streak"
      >
        {(s) => (
          <Stack>
            <Big>
              {s.current}
              <small>
                {s.current === 1 ? "day" : "days"}
                {s.best > s.current ? `, best ${days(s.best)}` : ""}
              </small>
            </Big>
            <WeekStrip days={week} label="This week" />
            <Note>
              {s.current === 0
                ? "Finish a lesson, a puzzle or a game today to start one."
                : s.trainedToday
                  ? "You trained today. Come back tomorrow to keep it."
                  : "Train today to keep it going."}
            </Note>
          </Stack>
        )}
      </Block>
    </Section>
  );
}

/** Progress up the bot ladder. */
export function LadderCard({ data }: { data: HomeData }) {
  const { ladder } = data;
  const pieceSet = useAtomValue(pieceSetAtom);
  return (
    <Section
      title="Bot ladder"
      aria-label="Bot ladder"
      note={<TextLink href="/play">Open the ladder</TextLink>}
    >
      {ladder.loading ? (
        <RowsSkeleton rows={1} />
      ) : ladder.error ? (
        <Note role="alert">The ladder could not be read on this device.</Note>
      ) : (
        <Stack>
          <Big>
            {ladder.beaten}
            <small>of {ladder.total} bots beaten</small>
          </Big>
          <Rank aria-label="Bots on the ladder">
            {ladder.rungs.map((r) => {
              const word =
                r.status === "beaten"
                  ? "beaten"
                  : r.status === "locked"
                    ? "locked"
                    : "next";
              return (
                <li
                  key={r.bot.id}
                  data-s={word === "next" ? "current" : word}
                  title={`${r.bot.name}, ${word}`}
                  aria-label={`${r.bot.name}, ${word}`}
                >
                  <i
                    aria-hidden
                    style={{
                      backgroundImage: `url(${assetPath(`/piece/${pieceSet}/${botMarkPiece(r.bot.id)}.svg`)})`,
                    }}
                  />
                </li>
              );
            })}
          </Rank>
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
        </Stack>
      )}
    </Section>
  );
}
