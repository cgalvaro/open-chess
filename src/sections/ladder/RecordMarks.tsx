import { Box } from "@mui/material";
import { ResultTile } from "@/components/ui";
import type { GameRecord } from "@/lib/bots";
import { recordWords } from "./labels";

/**
 * Wins, draws and losses against one bot: a result glyph and a count for
 * each non-zero kind, with the words for assistive technology.
 */
export function RecordMarks({
  record,
  size = 20,
}: {
  record: GameRecord;
  size?: number;
}) {
  const { wins, draws, losses, games } = record;
  if (!games) return null;
  return (
    <Box
      component="span"
      role="img"
      aria-label={recordWords(record)}
      sx={{
        display: "inline-flex",
        gap: "var(--space-sm)",
        fontVariantNumeric: "tabular-nums",
        color: "var(--color-ink-2)",
        fontWeight: 500,
      }}
    >
      {(
        [
          ["win", wins],
          ["draw", draws],
          ["loss", losses],
        ] as const
      )
        .filter(([, n]) => n > 0)
        .map(([outcome, n]) => (
          <Box
            key={outcome}
            component="span"
            aria-hidden
            sx={{ display: "inline-flex", alignItems: "center", gap: "5px" }}
          >
            <ResultTile outcome={outcome} size={size} />
            {n}
          </Box>
        ))}
    </Box>
  );
}
