import { Button, ToggleButton, ToggleButtonGroup } from "@mui/material";
import { styled } from "@mui/material/styles";
import NextLink from "next/link";
import { useState } from "react";
import {
  EmptyState,
  MoveText,
  ResultBadge,
  rowHover,
  rowRecipe,
  Section,
  sideOfPly,
  StatusChip,
  TextLink,
} from "@/components/ui";
import type { Departure, GamesReport, Side } from "@/lib/repertoire";
import { formatGameDate, parsePgnDate } from "@/sections/games/gameSummary";
import { List, Row } from "./GapList";
import type { OwnerGames } from "./hooks";
import { ErrorNote, Loading, Text } from "./ui";
import { plural } from "./words";

const SHOWN = 6;

/** "Yesterday" inside a sentence; a month keeps its capital. */
const inSentence = (date: string) =>
  date.replace(/^(Today|Yesterday)/, (w) => w.toLowerCase());

const GameLink = styled(NextLink)({
  ...rowRecipe,
  ...rowHover,
  display: "grid",
  gridTemplateColumns: "auto minmax(0, 1fr)",
  alignItems: "center",
  gap: "var(--space-sm)",
  textDecoration: "none",
  color: "var(--color-ink-2)",
  "& .what": {
    display: "block",
    fontSize: "var(--text-md)",
    lineHeight: 1.4,
    color: "var(--color-ink)",
  },
  "& .meta": {
    display: "block",
    marginTop: 2,
    fontSize: "var(--text-sm)",
    color: "var(--color-muted)",
  },
  "&:focus-visible": { outlineOffset: -2 },
});

const What = ({ departure }: { departure: Departure }) => {
  const { who, played, expected, ply } = departure;
  const side = sideOfPly(ply);
  return (
    <span className="what">
      {who === "you" ? "You played " : "They played "}
      <b>
        <MoveText san={played.san} side={side} />
      </b>
      {who === "you" ? ", not " : ", a gap"}
      {who === "you" && (
        <b>
          <MoveText san={expected[0]} side={side} />
        </b>
      )}
    </span>
  );
};

export function GamesList({
  games,
  report,
  side,
  today,
  onOpen,
}: {
  games: OwnerGames;
  report: GamesReport;
  side: Side;
  today: Date;
  onOpen: (sans: string[]) => void;
}) {
  const [who, setWho] = useState<"all" | "you" | "opponent">("all");
  const [all, setAll] = useState(false);
  const yours = report.departures.filter((d) => d.who === "you").length;
  const filtered = report.departures.filter(
    (d) => who === "all" || d.who === who
  );
  const shown = filtered.slice(0, all ? 60 : SHOWN);
  const colour = side === "w" ? "White" : "Black";

  return (
    <Section title="In your games">
      <div>
        {games.error ? (
          <ErrorNote>Your games could not be read. {games.error}</ErrorNote>
        ) : games.loading ? (
          <Loading label="Reading your games" heights={[56, 56, 56]} />
        ) : report.compared === 0 ? (
          <EmptyState
            size="inline"
            title={`No games of yours as ${colour}`}
            description={
              games.saved > 0
                ? `${plural(games.saved, "saved game")} checked. Games count when your name is known: add your usernames in Settings.`
                : "Save or import your games, and this list shows where each one left your repertoire."
            }
            actions={
              <TextLink href={games.saved > 0 ? "/settings" : "/games"}>
                {games.saved > 0 ? "Open Settings" : "Go to your games"}
              </TextLink>
            }
          />
        ) : report.departures.length === 0 ? (
          <EmptyState
            size="inline"
            title="Every game followed your repertoire"
            description={`${plural(report.compared, "game")} as ${colour} checked, each one up to where your line ends.`}
          />
        ) : (
          <>
            <ToggleButtonGroup
              exclusive
              size="small"
              value={who}
              onChange={(_, value: typeof who | null) => value && setWho(value)}
              aria-label="Who left the repertoire"
              sx={{ marginBottom: "var(--space-xs)" }}
            >
              <ToggleButton value="all">All</ToggleButton>
              <ToggleButton value="you">You left</ToggleButton>
              <ToggleButton value="opponent">They left</ToggleButton>
            </ToggleButtonGroup>
            {shown.length === 0 && (
              <Text style={{ paddingBlock: "var(--space-sm)" }}>
                {who === "you"
                  ? "You never left it first."
                  : "Your opponents never left it first."}
              </Text>
            )}
            <List aria-label="Games that left the repertoire, newest first">
              {shown.map((d) => (
                <Row key={d.game.id}>
                  <GameLink href={`/analysis?gameId=${d.game.id}`}>
                    {d.game.outcome ? (
                      <ResultBadge outcome={d.game.outcome} />
                    ) : (
                      <span />
                    )}
                    <span style={{ minWidth: 0 }}>
                      <What departure={d} />
                      <span className="meta">
                        Move {Math.floor(d.ply / 2) + 1} against{" "}
                        {d.game.opponent},{" "}
                        {inSentence(
                          formatGameDate(parsePgnDate(d.game.date), today)
                        )}
                      </span>
                      {d.times > 1 && (
                        <span style={{ display: "block", marginTop: 4 }}>
                          <StatusChip
                            size="sm"
                            variant={d.who === "you" ? "warn" : "neutral"}
                            label={`Same way in ${d.times} games`}
                          />
                        </span>
                      )}
                    </span>
                  </GameLink>
                  <Button
                    size="small"
                    variant="outlined"
                    onClick={() =>
                      onOpen(
                        d.game.sans.slice(
                          0,
                          d.who === "you" ? d.ply : d.ply + 1
                        )
                      )
                    }
                    aria-label={`Open the position before ${d.played.san} in the builder`}
                  >
                    {d.who === "you" ? "Open" : "Prepare"}
                  </Button>
                </Row>
              ))}
            </List>
            {filtered.length > SHOWN && (
              <Button
                variant="text"
                fullWidth
                onClick={() => setAll((v) => !v)}
              >
                {all ? "Show fewer" : "Show more"}
              </Button>
            )}
          </>
        )}
      </div>
      {!games.loading && report.departures.length > 0 && (
        <Text style={{ marginTop: "var(--space-xs)" }}>
          {plural(report.compared, "game")} as {colour}. You left first in{" "}
          {yours}, your opponent in {report.departures.length - yours}, and{" "}
          {report.followed} stayed inside to the end of your line.
        </Text>
      )}
    </Section>
  );
}
