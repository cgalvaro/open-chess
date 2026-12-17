import { Button } from "@mui/material";
import { styled } from "@mui/material/styles";
import NextLink from "next/link";
import {
  Card,
  EmptyState,
  GameRow,
  Illustration,
  ResultTile,
  RowItem,
  RowList,
  Section,
  TextLink,
  TimeClass,
} from "@/components/ui";
import { HomeGame } from "@/lib/home/recentGames";
import { analysisHref } from "@/sections/games/GamesTable";
import { BlockState } from "./hooks";
import { Block, RowsSkeleton } from "./parts";

const COUNT = 5;
const CLASSES = ["bullet", "blitz", "rapid", "classical", "daily"];

const RawResult = styled("span")({
  display: "inline-grid",
  placeItems: "center",
  width: 28,
  height: 28,
  borderRadius: "var(--radius-sm)",
  background: "var(--color-paper-3)",
  fontFamily: "var(--font-mono)",
  fontSize: "var(--text-xs)",
  color: "var(--color-ink-2)",
});

const rawText = (r?: string) =>
  r === "1/2-1/2" ? "½" : r === "1-0" || r === "0-1" ? r : "?";

const timeClass = (g: HomeGame): TimeClass | undefined =>
  g.timeClass && CLASSES.includes(g.timeClass)
    ? (g.timeClass as TimeClass)
    : undefined;

const meta = (g: HomeGame) =>
  [g.source === "here" ? "Played here" : undefined, g.opening, g.dateLabel]
    .filter(Boolean)
    .join(", ");

/** The newest games, from every source, with result, opponent and review. */
export function RecentGames({
  state,
  total,
}: {
  state: BlockState<HomeGame[]>;
  total: number;
}) {
  return (
    <Section
      title="Recent games"
      note={
        total > 0 ? (
          <TextLink href="/games">View all games</TextLink>
        ) : undefined
      }
    >
      <Block
        state={state}
        skeleton={<RowsSkeleton rows={4} />}
        what="Your games"
      >
        {(games) =>
          games.length === 0 ? (
            <Card>
              <EmptyState
                size="inline"
                visualAbove
                illustration={<Illustration name="emptyGames" size={120} />}
                title="No games yet"
                description="Play a bot, or link your chess.com account in Settings and your latest games arrive here by themselves. Each one can be reviewed to find the move that decided it."
                actions={
                  <>
                    <Button
                      component={NextLink}
                      href="/play"
                      variant="outlined"
                      sx={{ minHeight: 44 }}
                    >
                      Play a bot
                    </Button>
                    <Button
                      component={NextLink}
                      href="/settings#accounts"
                      variant="outlined"
                      sx={{ minHeight: 44 }}
                    >
                      Link chess.com
                    </Button>
                  </>
                }
              />
            </Card>
          ) : (
            <Card padding="sm">
              <RowList aria-label="Recent games" bleed={false}>
                {games
                  .slice(0, COUNT)
                  .map((g) =>
                    g.outcome ? (
                      <GameRow
                        key={g.id}
                        href={analysisHref(g.id)}
                        outcome={g.outcome}
                        opponent={g.title}
                        rating={g.rating}
                        timeClass={timeClass(g)}
                        meta={meta(g)}
                        accuracy={g.accuracy}
                      />
                    ) : (
                      <RowItem
                        key={g.id}
                        href={analysisHref(g.id)}
                        leading={
                          g.outcome ? (
                            <ResultTile outcome={g.outcome} />
                          ) : (
                            <RawResult>{rawText(g.result)}</RawResult>
                          )
                        }
                        title={g.title}
                        meta={meta(g)}
                      />
                    )
                  )}
              </RowList>
            </Card>
          )
        }
      </Block>
    </Section>
  );
}
