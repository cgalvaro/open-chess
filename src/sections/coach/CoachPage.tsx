import { Button, ToggleButton, ToggleButtonGroup } from "@mui/material";
import { styled } from "@mui/material/styles";
import NextLink from "next/link";
import { useMemo, useState } from "react";
import { PageTitle } from "@/components/pageTitle";
import {
  EmptyState,
  Scene,
  SceneActions,
  SceneContext,
  SceneText,
} from "@/components/ui";
import { buildProfile, type Profile } from "@/lib/insights";
import { puzzleHref } from "@/lib/puzzles/query";
import { startReviewing, useReviewer } from "./backgroundReview";
import { useCoachData, useLatest, type CoachData } from "./data";
import { Habits } from "./Habits";
import { Heat } from "./Heat";
import { Openings } from "./Openings";
import { ReviewDesk } from "./ReviewDesk";
import { Slipped } from "./Slipped";
import { Trend } from "./Trend";
import { When } from "./When";
import { habitFacts, HABITS, percent, plural, themeOf } from "./words";

/** Fewer reviewed games than this say nothing about a habit. */
const MIN_GAMES = 3;
const RANGES = [20, 50] as const;

const Page = styled("div")({
  display: "flex",
  flexDirection: "column",
  gap: "var(--space-3xl)",
  marginTop: "var(--space-xl)",
  "@media (max-width: 799px)": { gap: "var(--space-2xl)" },
});

const Top = styled("div")({
  display: "flex",
  flexDirection: "column",
  gap: "var(--space-md)",
  marginBottom: "calc(-1 * var(--space-lg))",
});

const Columns = styled("div")({
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr) minmax(0, 340px)",
  "@media (max-width: 999px)": {
    gridTemplateColumns: "minmax(0, 1fr)",
    gap: "var(--space-2xl)",
  },
});

const Column = styled("div")({
  display: "flex",
  flexDirection: "column",
  gap: "var(--space-3xl)",
  minWidth: 0,
  "@media (min-width: 1000px)": { paddingRight: "var(--space-2xl)" },
});

const Aside = styled(Column)({
  "@media (min-width: 1000px)": {
    paddingRight: 0,
    paddingLeft: "var(--space-2xl)",
    borderLeft: "1px solid var(--color-rule-2)",
  },
});

const Halves = styled("div")({
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 420px), 1fr))",
  gap: "var(--space-2xl) var(--space-3xl)",
});

const Skeleton = styled("div")({
  display: "grid",
  gap: "var(--space-md)",
  marginTop: "var(--space-xl)",
  "& i": {
    display: "block",
    height: 64,
    background: "var(--color-paper-2)",
    borderRadius: "var(--radius-control)",
  },
  "& i:first-of-type": { height: 320 },
});

/** The one thing to work on, over the photograph. */
function Lead({ profile }: { profile: Profile }) {
  const habit = profile.focus[0];
  if (!habit) {
    return (
      <Scene name="outpost">
        <SceneContext>
          From {plural(profile.games, "reviewed game")}
        </SceneContext>
        <h1>No habit stands out yet</h1>
        <SceneText>
          A pattern shows once the same kind of error happens three times over
          two games. Review more of your games and look again.
        </SceneText>
      </Scene>
    );
  }
  const theme = themeOf(habit);
  return (
    <Scene name="outpost">
      <SceneContext>From {plural(profile.games, "reviewed game")}</SceneContext>
      <h1>{HABITS[habit.id].headline}</h1>
      <SceneText>
        It happened {habitFacts(habit)}, and it is {percent(habit.share)} of all
        the winning chances you lose. {HABITS[habit.id].advice}
      </SceneText>
      <SceneActions>
        <Button
          component={NextLink}
          href={puzzleHref(theme ? { theme } : { mode: "mine" })}
          variant="contained"
          color="wood"
          size="hero"
        >
          Train this
        </Button>
        {theme && (
          <Button
            component={NextLink}
            href={puzzleHref({ mode: "mine" })}
            variant="outlined"
            size="hero"
          >
            Replay your mistakes
          </Button>
        )}
      </SceneActions>
    </Scene>
  );
}

/** Before there is anything to say: what is missing, and how to get it. */
function Beginning({ data }: { data: CoachData }) {
  const { state } = useReviewer();
  const busy = state === "running" || state === "paused";
  const unknown = data.saved > 0 && data.strangers === data.saved;
  const missing = MIN_GAMES - data.facts.length;
  return (
    <>
      <Scene name="outpost">
        <h1>Your games are the best teacher</h1>
        <SceneText>
          {unknown
            ? "The coach does not know which player is you. Save your chess.com or Lichess name and it can start."
            : data.waiting > 0
              ? "The engine reads your games on this device and finds the errors you repeat, with the positions where they happened."
              : `The coach finds the errors you repeat. It needs ${plural(missing, data.facts.length ? "more finished game" : "finished game")} of yours: import some or play a bot.`}
        </SceneText>
        <SceneActions>
          {unknown ? (
            <Button
              component={NextLink}
              href="/settings#accounts"
              variant="contained"
              color="wood"
              size="hero"
            >
              Add your name
            </Button>
          ) : data.waiting > 0 ? (
            <Button
              onClick={startReviewing}
              disabled={busy}
              variant="contained"
              color="wood"
              size="hero"
            >
              {busy ? "Reviewing" : `Review ${plural(data.waiting, "game")}`}
            </Button>
          ) : (
            <>
              <Button
                component={NextLink}
                href="/games"
                variant="contained"
                color="wood"
                size="hero"
              >
                Add your games
              </Button>
              <Button
                component={NextLink}
                href="/play"
                variant="outlined"
                size="hero"
              >
                Play a bot
              </Button>
            </>
          )}
        </SceneActions>
      </Scene>
      {data.waiting > 0 && (
        <Page>
          <ReviewDesk waiting={data.waiting} />
        </Page>
      )}
    </>
  );
}

function Report({ data }: { data: CoachData }) {
  const [range, setRange] = useState<number>(RANGES[1]);
  const latest = useLatest(data.facts, range);
  const profile = useMemo(() => buildProfile(latest), [latest]);
  const choices = RANGES.filter((n) => n < data.facts.length);
  return (
    <>
      <Lead profile={profile} />
      <Page>
        <Top>
          <ReviewDesk waiting={data.waiting} />
          {choices.length > 0 && (
            <ToggleButtonGroup
              exclusive
              value={range}
              onChange={(_, v: number | null) => v && setRange(v)}
              aria-label="Games to look at"
              sx={{ alignSelf: "flex-start" }}
            >
              {choices.map((n) => (
                <ToggleButton key={n} value={n}>
                  Last {n} games
                </ToggleButton>
              ))}
              <ToggleButton value={Number.MAX_SAFE_INTEGER}>
                All {data.facts.length}
              </ToggleButton>
            </ToggleButtonGroup>
          )}
        </Top>
        <Columns>
          <Column>
            {profile.habits.length ? (
              <Habits habits={profile.habits} />
            ) : (
              <EmptyState
                size="inline"
                icon="check"
                title="No mistakes in these games"
                description="The engine marked no mistake and no blunder of yours."
              />
            )}
          </Column>
          <Aside>
            <When profile={profile} />
            <Heat profile={profile} />
          </Aside>
        </Columns>
        <Slipped profile={profile} />
        <Halves>
          <Trend trend={profile.trend} />
          <Openings profile={profile} />
        </Halves>
      </Page>
    </>
  );
}

export default function CoachPage() {
  const state = useCoachData();
  return (
    <>
      <PageTitle title="Coach" />
      {state.status === "loading" ? (
        <Skeleton aria-busy aria-label="Reading your games">
          <i />
          <i />
          <i />
        </Skeleton>
      ) : state.status === "error" ? (
        <EmptyState
          icon="info"
          title="Your games could not be read"
          description="They are still on this device. Try again, or reload the page."
          actions={
            <Button variant="contained" onClick={state.retry}>
              Try again
            </Button>
          }
        />
      ) : state.data.facts.length >= MIN_GAMES ? (
        <Report data={state.data} />
      ) : (
        <Beginning data={state.data} />
      )}
    </>
  );
}
