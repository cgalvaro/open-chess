import { Box } from "@mui/material";
import { ResultTile } from "@/components/ui";
import type { LadderResult } from "@/lib/bots";

/**
 * The games of a match as result letters, then the games still to play as
 * numbered empty squares (three in a regular match, one more in a decider).
 */
export function MatchStrip({
  results,
  size = 30,
  label,
}: {
  results: readonly LadderResult[];
  size?: number;
  /** Accessible summary, e.g. "Match 1: won, lost". */
  label: string;
}) {
  const slots = Math.max(3, results.length + 1);
  return (
    <Box
      role="img"
      aria-label={label}
      sx={{ display: "flex", gap: "var(--space-2xs)", flexWrap: "wrap" }}
    >
      {Array.from({ length: slots }, (_, i) =>
        i < results.length ? (
          <ResultTile key={i} outcome={results[i]} size={size} />
        ) : (
          <Box
            key={i}
            component="span"
            sx={{
              width: size,
              height: size,
              display: "inline-grid",
              placeItems: "center",
              borderRadius: "var(--radius-sm)",
              boxShadow: "inset 0 0 0 1px var(--color-rule)",
              color: "var(--color-muted)",
              fontSize: "var(--text-xs)",
              fontVariantNumeric: "tabular-nums",
              ...(i === results.length && {
                boxShadow: "inset 0 0 0 1.5px var(--color-accent)",
                color: "var(--color-accent)",
                fontWeight: 600,
              }),
            }}
          >
            {i + 1}
          </Box>
        )
      )}
    </Box>
  );
}
