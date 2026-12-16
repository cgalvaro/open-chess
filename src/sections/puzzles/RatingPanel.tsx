import { Box, Tooltip } from "@mui/material";
import { styled } from "@mui/material/styles";
import { useAtomValue } from "jotai";
import { Panel, Sparkline } from "@/components/ui";
import { isProvisionalPuzzleRating } from "@/lib/puzzles";
import type { PuzzleProgress } from "./hooks";
import { puzzleSessionAtom } from "./states";

const Figure = styled("div")({
  fontFamily: "var(--font-display)",
  fontSize: "var(--text-2xl)",
  fontWeight: 600,
  lineHeight: 1,
  letterSpacing: "var(--tracking-display)",
  fontVariantNumeric: "tabular-nums lining-nums",
  color: "var(--color-ink)",
});

const Small = styled("div")({
  marginTop: "var(--space-2xs)",
  fontSize: "var(--text-sm)",
  lineHeight: 1.4,
  color: "var(--color-muted)",
});

const Fact = styled("div")({
  display: "flex",
  flexDirection: "column",
  gap: "var(--space-3xs)",
  minWidth: 0,
  "& > span": {
    fontSize: "var(--text-xs)",
    color: "var(--color-muted)",
  },
  "& b": {
    fontSize: "var(--text-lg)",
    fontWeight: 600,
    lineHeight: 1.2,
    color: "var(--color-ink)",
    fontVariantNumeric: "tabular-nums",
  },
  "& small": {
    fontSize: "var(--text-sm)",
    fontWeight: 500,
    color: "var(--color-muted)",
  },
});

const Delta = styled("span", {
  shouldForwardProp: (p) => p !== "sign",
})<{ sign: number }>(({ sign }) => ({
  marginLeft: "var(--space-xs)",
  fontSize: "var(--text-md)",
  fontWeight: 600,
  letterSpacing: 0,
  color:
    sign > 0
      ? "var(--color-accent)"
      : sign < 0
        ? "var(--color-error)"
        : "var(--color-muted)",
}));

export interface RatingPanelProps {
  progress: PuzzleProgress;
  /** Change from the puzzle just finished, shown next to the figure. */
  lastDelta?: number;
}

/** The puzzle rating with its trend, and the figures of this sitting. */
export function RatingPanel({ progress, lastDelta }: RatingPanelProps) {
  const session = useAtomValue(puzzleSessionAtom);
  const { rating, history, today, loading } = progress;
  const value = Math.round(rating.rating);
  const provisional = isProvisionalPuzzleRating(rating);
  const recent = history.slice(-30).map((r) => Math.round(r));
  const trend =
    recent.length >= 2 ? recent[recent.length - 1] - recent[0] : undefined;
  const rounded = lastDelta !== undefined ? Math.round(lastDelta) : undefined;

  return (
    <Panel
      as="section"
      role="region"
      padding="md"
      aria-label="Puzzle rating"
      aria-busy={loading}
    >
      <Box
        sx={{
          display: "flex",
          alignItems: "flex-end",
          justifyContent: "space-between",
          gap: "var(--space-md)",
        }}
      >
        <Box sx={{ minWidth: 0 }}>
          <Small sx={{ marginTop: 0, marginBottom: "var(--space-xs)" }}>
            Puzzle rating
          </Small>
          <Figure aria-live="polite">
            {loading ? (
              "–"
            ) : provisional ? (
              <Tooltip
                title="Provisional: the rating is still settling and may move a lot. The ? goes away after a few more puzzles."
                enterTouchDelay={0}
                leaveTouchDelay={4000}
                arrow
              >
                <span
                  tabIndex={0}
                  role="note"
                  aria-label={`${value}, provisional rating, still settling`}
                  style={{ cursor: "help" }}
                >
                  {value}?
                </span>
              </Tooltip>
            ) : (
              value
            )}
            {rounded !== undefined && rounded !== 0 && (
              <Delta sign={rounded}>
                {rounded > 0 ? `+${rounded}` : `−${Math.abs(rounded)}`}
              </Delta>
            )}
          </Figure>
          <Small>
            {loading
              ? "Loading"
              : rating.games === 0
                ? "Starting point, set by your first puzzles"
                : provisional
                  ? `Provisional, ${rating.games} rated so far`
                  : `${rating.games} rated puzzles`}
          </Small>
        </Box>
        {recent.length >= 2 && (
          <Box sx={{ textAlign: "right", flex: "none" }}>
            <Sparkline
              data={recent}
              width={112}
              height={36}
              label={`Rating over the last ${recent.length - 1} rated puzzles, ${
                trend !== undefined && trend >= 0 ? "up" : "down"
              } ${Math.abs(trend ?? 0)}`}
            />
            <Small>
              {trend !== undefined && trend !== 0
                ? `${trend > 0 ? "+" : "\u2212"}${Math.abs(trend)} over ${
                    recent.length - 1
                  } ${recent.length === 2 ? "puzzle" : "puzzles"}`
                : `Level over ${recent.length - 1} puzzles`}
            </Small>
          </Box>
        )}
      </Box>
      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
          gap: "var(--space-md)",
          marginTop: "var(--space-lg)",
        }}
      >
        <Fact>
          <span>This session</span>
          <b>
            {session.solved}
            {session.done > 0 && <small> of {session.done} solved</small>}
          </b>
        </Fact>
        <Fact>
          <span>Streak</span>
          <b>
            {session.streak}
            {session.best > session.streak && (
              <small> best {session.best}</small>
            )}
          </b>
        </Fact>
        <Fact>
          <span>Solved today</span>
          <b>{loading ? "\u2013" : today.solved}</b>
        </Fact>
      </Box>
    </Panel>
  );
}
