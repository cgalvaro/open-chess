import { Box, Tooltip } from "@mui/material";
import { styled } from "@mui/material/styles";
import { useAtomValue } from "jotai";
import {
  Card,
  Illustration,
  ProgressBar,
  Sparkline,
  UiIcon,
} from "@/components/ui";
import { DAILY_PUZZLE_GOAL, isProvisionalPuzzleRating } from "@/lib/puzzles";
import type { PuzzleProgress } from "./hooks";
import { puzzleSessionAtom } from "./states";

const Label = styled("div")({
  fontFamily: "var(--font-display)",
  fontSize: "var(--text-lg)",
  fontWeight: "var(--title-weight)",
  letterSpacing: "var(--tracking-display)",
  color: "var(--color-ink)",
});

const Figure = styled("div")({
  marginTop: "var(--space-xs)",
  display: "flex",
  alignItems: "baseline",
  flexWrap: "wrap",
  gap: "var(--space-xs) var(--space-sm)",
  fontFamily: "var(--font-display)",
  fontSize: "var(--text-3xl, 36px)",
  fontWeight: "var(--figure-weight)",
  lineHeight: 1.05,
  letterSpacing: "var(--tracking-display)",
  fontVariantNumeric: "tabular-nums lining-nums",
  color: "var(--color-ink)",
});

const Small = styled("div")({
  marginTop: "var(--space-2xs)",
  fontSize: "var(--text-sm)",
  lineHeight: 1.45,
  color: "var(--color-muted)",
});

const Delta = styled("span", {
  shouldForwardProp: (p) => p !== "sign",
})<{ sign: number }>(({ sign }) => ({
  display: "inline-flex",
  alignItems: "center",
  gap: 4,
  padding: "2px 10px",
  borderRadius: "var(--radius-sm)",
  fontSize: "var(--text-md)",
  fontWeight: 700,
  letterSpacing: 0,
  background: sign > 0 ? "var(--color-accent-soft)" : "var(--color-error-soft)",
  color:
    sign > 0 ? "var(--color-accent-soft-ink)" : "var(--color-error-soft-ink)",
}));

const Facts = styled("div")({
  display: "grid",
  gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
  gap: "var(--space-md)",
  marginTop: "var(--space-lg)",
  "& > div": { minWidth: 0 },
  "& span": {
    display: "block",
    fontSize: "var(--text-xs)",
    fontWeight: 600,
    color: "var(--color-muted)",
  },
  "& b": {
    display: "block",
    marginTop: 2,
    fontSize: "var(--text-xl)",
    fontWeight: "var(--figure-weight)",
    lineHeight: 1.15,
    color: "var(--color-ink)",
    fontVariantNumeric: "tabular-nums",
    whiteSpace: "nowrap",
  },
  "& small": {
    fontSize: "var(--text-xs)",
    fontWeight: 600,
    color: "var(--color-muted)",
  },
});

export interface RatingPanelProps {
  progress: PuzzleProgress;
  /** Change from the puzzle just finished, shown next to the figure. */
  lastDelta?: number;
  /** Phones: the illustration shrinks. */
  compact?: boolean;
}

/** The puzzle rating, big, with what "?" means, today's goal and the sitting. */
export function RatingPanel({
  progress,
  lastDelta,
  compact,
}: RatingPanelProps) {
  const session = useAtomValue(puzzleSessionAtom);
  const { rating, history, today, loading } = progress;
  const value = Math.round(rating.rating);
  const provisional = isProvisionalPuzzleRating(rating);
  const recent = history.slice(-30).map((r) => Math.round(r));
  const trend =
    recent.length >= 2 ? recent[recent.length - 1] - recent[0] : undefined;
  const rounded = lastDelta !== undefined ? Math.round(lastDelta) : undefined;
  const goalDone = today.solved >= DAILY_PUZZLE_GOAL;

  return (
    <Card
      as="section"
      role="region"
      aria-label="Puzzle rating"
      aria-busy={loading}
      illustration={<Illustration name="puzzles" size={compact ? 84 : 104} />}
    >
      <Label>Puzzle rating</Label>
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
            {rounded > 0 ? `+${rounded}` : `\u2212${Math.abs(rounded)}`}
          </Delta>
        )}
      </Figure>
      <Small>
        {loading
          ? "Loading"
          : rating.games === 0
            ? "Starting point, set by your first puzzles."
            : provisional
              ? "Your rating is an estimate while it settles. The ? goes away after a few more puzzles."
              : `${rating.games} rated puzzles`}
      </Small>

      {recent.length >= 2 && (
        <Box sx={{ marginTop: "var(--space-md)" }}>
          <Sparkline
            data={recent}
            width={132}
            height={32}
            label={`Rating over the last ${recent.length - 1} rated puzzles, ${
              trend !== undefined && trend >= 0 ? "up" : "down"
            } ${Math.abs(trend ?? 0)}`}
          />
        </Box>
      )}

      <Box sx={{ marginTop: "var(--space-lg)" }}>
        <Box
          sx={{
            display: "flex",
            justifyContent: "space-between",
            gap: "var(--space-sm)",
            marginBottom: "var(--space-xs)",
            fontSize: "var(--text-sm)",
            fontWeight: 600,
            color: "var(--color-ink-2)",
            fontVariantNumeric: "tabular-nums",
          }}
        >
          <span>
            {loading
              ? "Today"
              : goalDone
                ? "Daily goal reached"
                : `${today.solved} of ${DAILY_PUZZLE_GOAL} solved today`}
          </span>
          {session.streak > 1 && (
            <Box
              component="span"
              sx={{ display: "inline-flex", alignItems: "center", gap: "4px" }}
            >
              <UiIcon name="flame" size={16} />
              {session.streak} in a row
            </Box>
          )}
        </Box>
        <ProgressBar
          value={Math.min(100, (today.solved / DAILY_PUZZLE_GOAL) * 100)}
          height={10}
          label={`${today.solved} of ${DAILY_PUZZLE_GOAL} puzzles solved today`}
        />
      </Box>
      {session.done > 0 && (
        <Facts>
          <div>
            <span>This session</span>
            <b>
              {session.solved}
              <small> of {session.done} solved</small>
            </b>
          </div>
          <div>
            <span>Streak</span>
            <b>
              {session.streak}
              {session.best > session.streak && (
                <small> best {session.best}</small>
              )}
            </b>
          </div>
        </Facts>
      )}
    </Card>
  );
}

/** Phones: the rating and today's count in one line above the board. */
export function RatingChip({
  progress,
  lastDelta,
  missPending = false,
}: {
  progress: PuzzleProgress;
  lastDelta?: number;
  /** A miss is already counted but the puzzle is not finished. */
  missPending?: boolean;
}) {
  const { rating, today, loading } = progress;
  if (loading) return null;
  const value = Math.round(rating.rating);
  const rounded = lastDelta !== undefined ? Math.round(lastDelta) : undefined;
  return (
    <Box
      role="status"
      aria-label="Puzzle rating and today's progress"
      sx={{
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        gap: "var(--space-sm)",
        padding: "var(--space-2xs) var(--space-sm)",
        borderRadius: "var(--radius-control)",
        background: "var(--color-inset)",
        fontSize: "var(--text-sm)",
        fontWeight: 600,
        color: "var(--color-ink-2)",
        fontVariantNumeric: "tabular-nums",
      }}
    >
      <span>
        Rating{" "}
        <b style={{ color: "var(--color-ink)", fontWeight: 700 }}>
          {value}
          {isProvisionalPuzzleRating(rating) ? "?" : ""}
        </b>
        {rounded !== undefined && rounded !== 0 && (
          <b
            style={{
              marginLeft: 6,
              color:
                rounded > 0 ? "var(--color-success)" : "var(--color-error)",
            }}
          >
            {rounded > 0 ? `+${rounded}` : `\u2212${Math.abs(rounded)}`}
            {missPending && rounded < 0 ? " for this miss" : ""}
          </b>
        )}
        {missPending && (rounded === undefined || rounded === 0) && (
          <b style={{ marginLeft: 6, color: "var(--color-error)" }}>
            counts as a miss
          </b>
        )}
      </span>
      <span>
        {Math.min(today.solved, DAILY_PUZZLE_GOAL)} of {DAILY_PUZZLE_GOAL} today
      </span>
    </Box>
  );
}
