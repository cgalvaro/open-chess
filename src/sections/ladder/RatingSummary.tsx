import { Box, Button } from "@mui/material";
import { useMemo, useState } from "react";
import { Card, Meta, Sparkline, TextLink, Tile } from "@/components/ui";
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

/** The play rating, the ladder progress and the games played, as tiles. */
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
  const played = totals.wins + totals.draws + totals.losses;
  const total = ladder.bots.length;

  let ratingTile: React.ReactNode;
  if (loading) {
    ratingTile = (
      <Tile icon="trophy" label="Game rating" emptyValue="Loading" />
    );
  } else if (error) {
    ratingTile = (
      <Tile
        icon="trophy"
        label="Game rating"
        emptyValue="Not available"
        sub="Could not be read on this device"
      />
    );
  } else if (view.unseeded) {
    ratingTile = (
      <Tile
        icon="trophy"
        label="Game rating"
        emptyValue="Not rated yet"
        sub={`Starts at ${DEFAULT_START_RATING} with your first game`}
      />
    );
  } else {
    const r = Math.round(view.rating.rating);
    ratingTile = (
      <Tile
        icon="trophy"
        label="Game rating"
        value={`${r}${view.rating.provisional ? "?" : ""}`}
        corner={
          view.series.length > 1 ? (
            <Sparkline
              data={view.series}
              width={72}
              height={32}
              label={`Game rating after each game, now ${r}`}
            />
          ) : undefined
        }
        sub={
          view.games === 0
            ? seedWords(view.seed)
            : `${
                view.delta !== undefined
                  ? `${view.delta > 0 ? "+" : view.delta < 0 ? "\u2212" : "\u00b1"}${Math.abs(view.delta)} `
                  : ""
              }${
                view.since30
                  ? "in 30 days"
                  : view.seed
                    ? `since your start at ${view.seed.rating}`
                    : "since your first game"
              }${view.rating.provisional ? ", still settling" : ""}`
        }
      />
    );
  }

  const fresh =
    !loading && !error && !ladderLoading && played === 0 && view.games === 0;
  const stat = (label: string, value: string) => (
    <Box component="div" role="listitem" sx={{ minWidth: 0 }}>
      <Box
        sx={{
          fontSize: "var(--text-xs)",
          fontWeight: 600,
          color: "var(--color-muted)",
        }}
      >
        {label}
      </Box>
      <Box
        sx={{
          marginTop: "2px",
          fontFamily: "var(--font-display)",
          fontSize: "var(--text-md)",
          fontWeight: 700,
          color: "var(--color-ink)",
        }}
      >
        {value}
      </Box>
    </Box>
  );

  const cell = { minWidth: 0 };
  return (
    <Box
      component="section"
      aria-label="Your rating and ladder progress"
      sx={{ display: "grid", gap: "var(--space-md)", alignContent: "start" }}
    >
      {fresh ? (
        <Card padding="md">
          <Box
            role="list"
            sx={{
              display: "grid",
              gap: "var(--space-sm) var(--space-md)",
              gridTemplateColumns: {
                xs: "repeat(3, minmax(0, 1fr))",
                lg: "minmax(0, 1fr)",
              },
            }}
          >
            {stat("Game rating", "Not rated")}
            {stat("Opponents beaten", `0 of ${total}`)}
            {stat("Ladder games", "None yet")}
          </Box>
        </Card>
      ) : (
        <Box
          role="list"
          sx={{
            display: "grid",
            gap: "var(--space-sm)",
            gridTemplateColumns: {
              xs: "repeat(2, minmax(0, 1fr))",
              sm: "repeat(3, minmax(0, 1fr))",
              lg: "minmax(0, 1fr)",
            },
            "& > [role=listitem]": cell,
            "@media (max-width: 599px)": {
              "& > [role=listitem]:last-of-type": { gridColumn: "1 / -1" },
            },
          }}
        >
          <Box role="listitem">{ratingTile}</Box>
          <Box role="listitem">
            {ladderLoading ? (
              <Tile icon="flag" label="Ladder" emptyValue="Loading" />
            ) : (
              <Tile
                icon="flag"
                value={`${ladder.beaten} of ${total}`}
                label="Opponents beaten"
                progress={(ladder.beaten / total) * 100}
                progressLabel={`${ladder.beaten} of ${total} opponents beaten`}
              />
            )}
          </Box>
          <Box role="listitem">
            {ladderLoading ? (
              <Tile icon="swords" label="Ladder games" emptyValue="Loading" />
            ) : (
              <Tile
                icon="swords"
                value={played === 0 ? undefined : played}
                emptyValue="None yet"
                label="Ladder games"
                sub={
                  played === 0
                    ? "Your first one is waiting"
                    : `${totals.wins} won, ${totals.draws} drawn, ${totals.losses} lost`
                }
              />
            )}
          </Box>
        </Box>
      )}
      {!loading && !error && view.rating.provisional && !fresh && (
        <Meta style={{ margin: 0 }}>
          A ? after a rating means it is still settling: it moves faster while
          you have played few games.
        </Meta>
      )}
      {!loading && !error && view.unseeded && (
        <Box>
          {username ? (
            <SeedQuestion username={username} />
          ) : (
            <Meta style={{ margin: 0 }}>
              Link chess.com in <TextLink href="/settings">Settings</TextLink>{" "}
              to start from your rating there.
            </Meta>
          )}
        </Box>
      )}
    </Box>
  );
}
