import { styled } from "@mui/material/styles";
import {
  AccuracyBar,
  EmptyState,
  ResultTile,
  RowItem,
  RowList,
  Section,
  StatusChip,
  TextLink,
} from "@/components/ui";
import { HomeGame, sourceLabel } from "@/lib/home/recentGames";
import { analysisHref } from "@/sections/games/GamesTable";
import { BlockState } from "./hooks";
import { Block, RowsSkeleton } from "./parts";

const COUNT = 6;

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

const Who = styled("span")({
  "& .rating": {
    marginLeft: 8,
    fontWeight: 400,
    color: "var(--color-muted)",
    fontVariantNumeric: "tabular-nums",
  },
  "& .vs": { fontWeight: 400, color: "var(--color-muted)" },
});

const Trail = styled("span")({
  display: "inline-flex",
  justifyContent: "flex-end",
  minWidth: 96,
  "@media (max-width: 519px)": { display: "none" },
});

/* On a phone the review state moves under the meta line, so the title and
   the opening keep the full width of the row. */
const Under = styled("span")({
  display: "none",
  marginTop: "var(--space-2xs)",
  "@media (max-width: 519px)": { display: "inline-flex" },
});

const status = (g: HomeGame) =>
  g.reviewed && g.accuracy !== undefined ? (
    <AccuracyBar value={g.accuracy} />
  ) : g.reviewed ? (
    <StatusChip label="Reviewed" variant="ok" size="sm" />
  ) : g.ownerKnown && g.finished ? (
    <StatusChip label="To review" size="sm" />
  ) : null;

const rawText = (r?: string) =>
  r === "1/2-1/2" ? "½" : r === "1-0" || r === "0-1" ? r : "?";

const meta = (g: HomeGame) =>
  [sourceLabel(g), g.opening, g.dateLabel].filter(Boolean).join(", ");

/** The newest games, from every source, with result, opening and review. */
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
          <TextLink href="/games">
            {total === 1 ? "Games" : `All ${total} games`}
          </TextLink>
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
            <EmptyState
              size="inline"
              icon="games"
              title="No games yet"
              description="Play a bot, or link your chess.com account in Settings and your latest games arrive here by themselves. Each one can be reviewed to find the move that decided it."
              actions={
                <>
                  <TextLink href="/play">Play a bot</TextLink>{" "}
                  <TextLink href="/settings#accounts">Link chess.com</TextLink>
                </>
              }
            />
          ) : (
            <RowList aria-label="Recent games">
              {games.slice(0, COUNT).map((g) => (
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
                  title={
                    <Who>
                      {g.ownerKnown ? (
                        <>
                          {g.title}
                          {g.rating ? (
                            <span className="rating">{g.rating}</span>
                          ) : null}
                        </>
                      ) : (
                        g.title
                      )}
                    </Who>
                  }
                  meta={meta(g)}
                  trailing={<Trail>{status(g)}</Trail>}
                >
                  <Under>{status(g)}</Under>
                </RowItem>
              ))}
            </RowList>
          )
        }
      </Block>
    </Section>
  );
}
