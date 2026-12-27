import { Box, IconButton } from "@mui/material";
import { keyframes } from "@mui/material/styles";
import { CountUp, ProgressBar, ResultBadge, UiIcon } from "@/components/ui";
import { LADDER } from "@/lib/bots";
import { useLadderOverview } from "@/sections/ladder/hooks";
import { signed } from "@/sections/ladder/labels";
import { endHeadline, recapActions } from "./endActions";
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
  const ladder = useLadderOverview();
  if (!end) return null;
  const onLadder = session.mode === "ladder" && !!session.botId;
  const { nextBot } = recapActions(session);
  const ladderLine = !onLadder
    ? undefined
    : end.result === "win"
      ? nextBot
        ? `${session.opponentName} beaten. ${nextBot.name} unlocked.`
        : `${session.opponentName} beaten. The whole ladder is yours.`
      : "Not beaten yet, win to move up";
  const total = ladder.total || LADDER.length;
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
          padding: "var(--space-sm) var(--space-md) var(--space-md)",
          borderRadius: "var(--radius-card)",
          background: "var(--color-surface)",
          boxShadow: "var(--elev-overlay)",
          animation: `${rise} var(--dur-page) var(--ease-glide) both`,
          "@media (prefers-reduced-motion: reduce)": { animation: "none" },
        }}
      >
        <Box
          sx={{ display: "flex", alignItems: "center", gap: "var(--space-sm)" }}
        >
          <ResultBadge className="oc-pop" outcome={end.result} size={40} />
          <Box sx={{ minWidth: 0, flex: 1 }}>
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
                Rating{" "}
                <CountUp
                  value={Math.round(outcome.ratingAfter)}
                  from={Math.round(outcome.ratingAfter - delta)}
                />{" "}
                ({signed(delta)})
              </Box>
            )}
          </Box>
          <IconButton
            aria-label="View the board"
            title="View the board"
            onClick={onDismiss}
            sx={{ alignSelf: "flex-start", flex: "none", marginRight: "-8px" }}
          >
            <UiIcon name="close" size={18} />
          </IconButton>
        </Box>
        {ladderLine && (
          <Box sx={{ display: "grid", gap: "6px" }}>
            <Box
              sx={{
                fontSize: "var(--text-sm)",
                fontWeight: 600,
                color: "var(--color-ink)",
              }}
            >
              {ladderLine}
            </Box>
            {!ladder.loading && (
              <>
                <ProgressBar
                  value={(ladder.beaten / total) * 100}
                  height={6}
                  label={`${ladder.beaten} of ${total} bots beaten`}
                />
                <Box
                  sx={{
                    fontSize: "var(--text-xs)",
                    color: "var(--color-ink-2)",
                    fontVariantNumeric: "tabular-nums",
                  }}
                >
                  Bots beaten {ladder.beaten} of {total}
                </Box>
              </>
            )}
          </Box>
        )}
        <Box sx={{ display: "grid", gap: "var(--space-xs)" }}>
          <EndButtons session={session} size="large" />
        </Box>
      </Box>
    </Box>
  );
}
