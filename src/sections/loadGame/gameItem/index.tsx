import type { FC } from "react";
import { Box, ListItemButton } from "@mui/material";
import type { LoadedGame } from "@/types/game";
import { ResultTile, rowSeparator } from "@/components/ui";
import type { GameOutcome } from "@/components/ui";

interface GameItemProps {
  game: LoadedGame;
  onClick: () => void;
  perspectiveUserColor: "white" | "black";
}

const formatPlayerName = (player: LoadedGame["white"]): string =>
  player.title ? `${player.title} ${player.name}` : player.name;

const movesLabel = (plies: number): string => {
  const moves = Math.ceil(plies / 2);
  return moves === 1 ? "1 move" : `${moves} moves`;
};

const outcomeFor = (
  result: string | undefined,
  side: "white" | "black"
): GameOutcome | undefined => {
  if (result === "1/2-1/2") return "draw";
  if (result === "1-0") return side === "white" ? "win" : "loss";
  if (result === "0-1") return side === "black" ? "win" : "loss";
  return undefined;
};

/** One game to import: the result from your side, the players, then the details. */
export const GameItem: FC<GameItemProps> = ({
  game,
  onClick,
  perspectiveUserColor,
}) => {
  const { white, black, result, timeControl, movesNb, date } = game;
  const outcome = outcomeFor(result, perspectiveUserColor);
  const details = [
    result,
    timeControl,
    movesNb ? movesLabel(movesNb) : undefined,
    date,
  ].filter(Boolean);
  return (
    <ListItemButton
      onClick={onClick}
      sx={{
        gap: "var(--space-sm)",
        minHeight: "var(--row-h)",
        paddingX: "var(--row-pad-x)",
        paddingY: "var(--space-xs)",
        borderRadius: "var(--radius-control)",
        "& + &::before": { ...rowSeparator, height: "1px" },
        "&:hover::before, &:hover + &::before": { opacity: 0 },
      }}
    >
      {outcome ? (
        <ResultTile outcome={outcome} />
      ) : (
        <Box sx={{ width: 28, flex: "none" }} />
      )}
      <Box sx={{ minWidth: 0, flex: 1 }}>
        <Box
          sx={{
            fontSize: "var(--text-sm)",
            fontWeight: 500,
            color: "var(--color-ink)",
            whiteSpace: "nowrap",
            overflow: "hidden",
            textOverflow: "ellipsis",
          }}
        >
          {formatPlayerName(white)}
          {white.rating ? (
            <Box
              component="span"
              sx={{
                fontWeight: 400,
                color: "var(--color-muted)",
                fontVariantNumeric: "tabular-nums",
              }}
            >
              {` ${white.rating}`}
            </Box>
          ) : null}
          <Box component="span" sx={{ fontWeight: 400 }}>
            {" vs "}
          </Box>
          {formatPlayerName(black)}
          {black.rating ? (
            <Box
              component="span"
              sx={{
                fontWeight: 400,
                color: "var(--color-muted)",
                fontVariantNumeric: "tabular-nums",
              }}
            >
              {` ${black.rating}`}
            </Box>
          ) : null}
        </Box>
        <Box
          sx={{
            marginTop: "var(--space-3xs)",
            fontSize: "var(--text-xs)",
            color: "var(--color-muted)",
            fontVariantNumeric: "tabular-nums",
            whiteSpace: "nowrap",
            overflow: "hidden",
            textOverflow: "ellipsis",
          }}
        >
          {details.join(", ")}
        </Box>
      </Box>
    </ListItemButton>
  );
};
