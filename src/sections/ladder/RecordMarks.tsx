import { Box } from "@mui/material";
import { ResultBadge } from "@/components/ui";
import type { GameRecord } from "@/lib/bots";
import { recordWords } from "./labels";

/**
 * Wins, draws and losses against one bot: a result badge (+ = −) and a
 * count for each non-zero kind, with the words for assistive technology.
 */
export function RecordMarks({
  record,
  size = 24,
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
        color: "var(--color-ink)",
        fontWeight: 700,
        fontSize: size >= 28 ? "var(--text-md)" : "var(--text-sm)",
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
            sx={{ display: "inline-flex", alignItems: "center", gap: "6px" }}
          >
            <ResultBadge outcome={outcome} size={size} />
            {n}
          </Box>
        ))}
    </Box>
  );
}
