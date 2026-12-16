import { Box, Button } from "@mui/material";
import { keyframes } from "@mui/material/styles";
import { ResultBadge } from "@/components/ui";
import { signed } from "@/sections/ladder/labels";
import { endHeadline } from "./endActions";
import { EndButtons } from "./endButtons";
import type { PlaySession } from "./session";

const rise = keyframes({
  from: { opacity: 0, transform: "scale(0.94)" },
  to: { opacity: 1, transform: "scale(1)" },
});

interface Props {
  session: PlaySession;
  /** Hides the card so the final position can be seen. */
  onDismiss: () => void;
}

/**
 * The game-end moment, centred over the board: the result in a few words,
 * the rating change, and the same next steps as the panel's recap.
 */
export default function EndCard({ session, onDismiss }: Props) {
  const end = session.end;
  if (!end) return null;
  const { outcome } = session;
  const delta =
    outcome?.ratingAfter !== undefined && outcome.ratingBefore !== undefined
      ? outcome.ratingAfter - outcome.ratingBefore
      : undefined;

  return (
    <Box
      sx={{
        position: "absolute",
        inset: 0,
        display: "grid",
        placeItems: "center",
        zIndex: 20,
        padding: "var(--space-sm)",
        pointerEvents: "none",
      }}
    >
      <Box
        role="group"
        aria-label="Game result"
        onKeyDown={(e) => e.key === "Escape" && onDismiss()}
        sx={{
          pointerEvents: "auto",
          width: "min(100%, 320px)",
          maxHeight: "100%",
          overflowY: "auto",
          display: "grid",
          gap: "var(--space-sm)",
          padding: "var(--space-md)",
          borderRadius: "var(--radius-card)",
          background: "var(--color-surface)",
          boxShadow: "var(--elev-overlay)",
          animation: `${rise} 250ms cubic-bezier(0.2, 0.8, 0.2, 1) both`,
          "@media (prefers-reduced-motion: reduce)": { animation: "none" },
        }}
      >
        <Box
          sx={{ display: "flex", alignItems: "center", gap: "var(--space-sm)" }}
        >
          <ResultBadge outcome={end.result} size={44} />
          <Box sx={{ minWidth: 0 }}>
            <Box
              component="p"
              role="status"
              sx={{
                margin: 0,
                fontFamily: "var(--font-display)",
                fontSize: "var(--text-lg)",
                lineHeight: 1.2,
                fontWeight: "var(--display-weight)",
                letterSpacing: "var(--tracking-head)",
                color: "var(--color-ink)",
              }}
            >
              {endHeadline(end, session.opponentName)}
            </Box>
            {delta !== undefined && outcome?.ratingAfter !== undefined && (
              <Box
                sx={{
                  fontSize: "var(--text-sm)",
                  color: "var(--color-ink-2)",
                  fontVariantNumeric: "tabular-nums",
                }}
              >
                Rating {Math.round(outcome.ratingAfter)} ({signed(delta)})
              </Box>
            )}
          </Box>
        </Box>
        <Box sx={{ display: "grid", gap: "var(--space-xs)" }}>
          <EndButtons session={session} size="large" />
          <Button variant="text" onClick={onDismiss}>
            View the board
          </Button>
        </Box>
      </Box>
    </Box>
  );
}
