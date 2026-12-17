import { Box } from "@mui/material";
import { Card, GameRow, RowItem, RowList } from "@/components/ui";
import { useGameSummaries } from "@/sections/games/useGameSummaries";
import { BlockHeader, BlockTitle } from "../ui";

const COUNT = 3;

/**
 * The newest saved games as shortcuts under the empty screen: one tap opens
 * one on the board. Draws nothing until there is a saved game.
 */
export default function RecentShortcuts() {
  const { summaries } = useGameSummaries();
  const games = summaries.slice(0, COUNT);
  if (games.length === 0) return null;

  return (
    <Box component="section" aria-label="Recent games">
      <BlockHeader>
        <BlockTitle>Recent games</BlockTitle>
      </BlockHeader>
      <Card padding="sm">
        <RowList aria-label="Recent games" bleed={false}>
          {games.map((g) => {
            const href = `/analysis?gameId=${g.id}`;
            const meta = [g.opening.name, g.dateLabel]
              .filter(Boolean)
              .join(", ");
            return g.outcome ? (
              <GameRow
                key={g.id}
                href={href}
                outcome={g.outcome}
                opponent={g.opponent.name}
                rating={g.opponent.rating}
                meta={meta}
                accuracy={g.accuracy?.own}
              />
            ) : (
              <RowItem
                key={g.id}
                href={href}
                title={`${g.white.name} vs ${g.black.name}`}
                meta={meta}
              />
            );
          })}
        </RowList>
      </Card>
    </Box>
  );
}
