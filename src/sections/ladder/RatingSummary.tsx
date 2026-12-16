import { Box, Button } from "@mui/material";
import { useMemo, useState } from "react";
import {
  Meta,
  ProgressBar,
  ResultTile,
  Sparkline,
  StatTile,
  TextLink,
} from "@/components/ui";
import type { LadderState } from "@/lib/bots";
import { getChessComAccountSummary } from "@/lib/chesscom";
import { foldRatings, ratingEvents, ratingSeries } from "@/lib/rating";
import { useRecords } from "@/lib/storage";
import { getAccountUsername } from "@/sections/settings/accountsStore";
import {
  DEFAULT_START_RATING,
  needsSeed,
  ratedGameCount,
  readSeed,
  SeedInfo,
  writeSeed,
} from "./seed";

const DAY = 86_400_000;

/** Where the first estimate came from, in words. */
const seedWords = (seed: SeedInfo | undefined) =>
  !seed
    ? undefined
    : seed.origin === "chesscom"
      ? `Started from your chess.com ${seed.timeClass ?? "rapid"} rating, ${seed.rating}`
      : `Started at ${seed.rating}`;

/** Asked once, before the first rated game, when chess.com is linked. */
function SeedQuestion({ username }: { username: string }) {
  const [state, setState] = useState<"idle" | "loading" | "error">("idle");

  const applyChessCom = async () => {
    setState("loading");
    try {
      const summary = await getChessComAccountSummary({ username });
      if (!summary.suggestedPlayRating) {
        setState("error");
        return;
      }
      await writeSeed({
        rating: summary.suggestedPlayRating,
        origin: "chesscom",
        username,
        timeClass: summary.suggestedFrom,
      });
    } catch {
      setState("error");
    }
  };

  return (
    <Box sx={{ display: "grid", gap: "var(--space-sm)" }}>
      <Box
        component="p"
        sx={{
          margin: 0,
          fontSize: "var(--text-sm)",
          lineHeight: 1.5,
          color: "var(--color-ink-2)",
        }}
      >
        {state === "error"
          ? `chess.com did not answer with a rating for ${username}. Try again, or start at ${DEFAULT_START_RATING}.`
          : `Start from your chess.com rating for ${username}? Otherwise the first estimate is ${DEFAULT_START_RATING}. Either way it settles over your first games.`}
      </Box>
      <Box sx={{ display: "flex", gap: "var(--space-xs)", flexWrap: "wrap" }}>
        <Button
          variant="outlined"
          size="small"
          onClick={applyChessCom}
          disabled={state === "loading"}
        >
          {state === "loading" ? "Asking chess.com" : "Use chess.com rating"}
        </Button>
        <Button
          variant="text"
          size="small"
          onClick={() =>
            writeSeed({ rating: DEFAULT_START_RATING, origin: "default" })
          }
          disabled={state === "loading"}
        >
          Start at {DEFAULT_START_RATING}
        </Button>
      </Box>
    </Box>
  );
}

/** The play rating with its history, the ladder record and progress. */
export function RatingSummary({
  ladder,
  ladderLoading,
}: {
  ladder: LadderState;
  ladderLoading: boolean;
}) {
  const { records, loading, error } = useRecords(ratingEvents);
  const username = useMemo(() => getAccountUsername("chesscom"), []);
  const view = useMemo(() => {
    const rating = foldRatings(records, "play");
    const series = ratingSeries(records, "play");
    const cutoff = Date.now() - 30 * DAY;
    const before = [...series].reverse().find((p) => Date.parse(p.at) < cutoff);
    const games = ratedGameCount(records);
    return {
      rating,
      series: series.map((p) => p.rating),
      games,
      delta:
        games > 0 && series.length > 1
          ? Math.round(rating.rating - (before?.rating ?? series[0].rating))
          : undefined,
      since30: !!before,
      seed: readSeed(records),
      unseeded: needsSeed(records),
    };
  }, [records]);

  const totals = ladder.bots.reduce(
    (acc, b) => ({
      wins: acc.wins + b.record.wins,
      draws: acc.draws + b.record.draws,
      losses: acc.losses + b.record.losses,
    }),
    { wins: 0, draws: 0, losses: 0 }
  );

  let ratingBlock: React.ReactNode;
  if (loading) {
    ratingBlock = <StatTile label="Play rating" emptyValue="Loading" />;
  } else if (error) {
    ratingBlock = (
      <StatTile
        label="Play rating"
        emptyValue="Not available"
        sub="Your ratings could not be read on this device."
      />
    );
  } else if (view.unseeded) {
    ratingBlock = (
      <Box sx={{ display: "grid", gap: "var(--space-md)" }}>
        <StatTile
          label="Play rating"
          emptyValue="Not rated yet"
          sub={
            username
              ? undefined
              : `Starts at ${DEFAULT_START_RATING} with your first ladder game.`
          }
        />
        {username ? (
          <SeedQuestion username={username} />
        ) : (
          <Meta style={{ margin: 0 }}>
            Link chess.com in <TextLink href="/settings">Settings</TextLink> to
            start from your rating there.
          </Meta>
        )}
      </Box>
    );
  } else {
    const r = Math.round(view.rating.rating);
    ratingBlock = (
      <StatTile
        label="Play rating"
        value={r}
        delta={view.games > 0 ? view.delta : undefined}
        sub={
          view.games === 0
            ? seedWords(view.seed)
            : `${
                view.since30
                  ? "in 30 days"
                  : view.seed
                    ? `since your start at ${view.seed.rating}`
                    : "since your first game"
              }${view.rating.provisional ? ", still settling" : ""}`
        }
        sparkline={
          <Sparkline
            data={view.series}
            width={84}
            height={36}
            label={`Play rating after each game, now ${r}`}
          />
        }
      />
    );
  }

  const played = totals.wins + totals.draws + totals.losses;

  return (
    <Box
      component="section"
      aria-label="Your rating and ladder progress"
      sx={{ display: "grid", gap: "var(--space-xl)", alignContent: "start" }}
    >
      {ratingBlock}

      <Box sx={{ display: "grid", gap: "var(--space-xs)" }}>
        <Box sx={{ fontSize: "var(--text-sm)", color: "var(--color-muted)" }}>
          Ladder
        </Box>
        {ladderLoading ? (
          <Meta style={{ margin: 0 }}>Loading</Meta>
        ) : (
          <>
            <Box
              sx={{
                fontFamily: "var(--font-display)",
                fontSize: "var(--text-xl)",
                fontWeight: 600,
                letterSpacing: "var(--tracking-display)",
                color: "var(--color-ink)",
                fontVariantNumeric: "tabular-nums",
              }}
            >
              {ladder.beaten} of {ladder.bots.length}{" "}
              <Box
                component="span"
                sx={{
                  fontSize: "var(--text-md)",
                  fontWeight: 500,
                  color: "var(--color-ink-2)",
                  letterSpacing: 0,
                }}
              >
                beaten
              </Box>
            </Box>
            <Box sx={{ maxWidth: 240 }}>
              <ProgressBar
                value={(ladder.beaten / ladder.bots.length) * 100}
                label={`${ladder.beaten} of ${ladder.bots.length} opponents beaten`}
              />
            </Box>
          </>
        )}
      </Box>

      <Box sx={{ display: "grid", gap: "var(--space-xs)" }}>
        <Box sx={{ fontSize: "var(--text-sm)", color: "var(--color-muted)" }}>
          Your ladder games
        </Box>
        {played === 0 ? (
          <Meta style={{ margin: 0 }}>None yet.</Meta>
        ) : (
          <Box
            sx={{
              display: "flex",
              alignItems: "center",
              gap: "var(--space-md)",
              fontSize: "var(--text-md)",
              fontWeight: 600,
              color: "var(--color-ink)",
              fontVariantNumeric: "tabular-nums",
            }}
          >
            {(
              [
                ["win", totals.wins],
                ["draw", totals.draws],
                ["loss", totals.losses],
              ] as const
            ).map(([outcome, n]) => (
              <Box
                key={outcome}
                component="span"
                sx={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                }}
              >
                <ResultTile outcome={outcome} size={22} />
                {n}
              </Box>
            ))}
          </Box>
        )}
      </Box>
    </Box>
  );
}
