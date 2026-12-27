import { styled } from "@mui/material/styles";

const Track = styled("div", {
  shouldForwardProp: (p) => p !== "height",
})<{ height: number }>(({ height }) => ({
  position: "relative",
  height,
  minWidth: 24,
  background: "var(--color-paper-3)",
  borderRadius: height / 2,
  overflow: "hidden",
}));

/* The fill scales from the left: transform only, never width. */
const Fill = styled("div")({
  // It fills from empty the first time it is drawn (see motion.css).
  position: "absolute",
  inset: 0,
  borderRadius: "inherit",
  transformOrigin: "left center",
  transition: "transform var(--dur-page) var(--ease-glide)",
});

export interface ProgressBarProps {
  /** 0 to 100. */
  value: number;
  /** CSS colour, default the accent. Use var(--q-mistake) and friends for quality. */
  color?: string;
  /** Bar height in px. Default 4. */
  height?: number;
  /** Accessible name, e.g. "Accuracy". */
  label?: string;
  className?: string;
}

/** A determinate bar in a recessed track, the fill in the accent. */
export function ProgressBar({
  value,
  color = "var(--color-accent)",
  height = 6,
  label,
  className,
}: ProgressBarProps) {
  const clamped = Math.max(0, Math.min(100, value));
  return (
    <Track
      height={height}
      className={className}
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(clamped)}
    >
      <Fill
        className="oc-fill"
        style={{ transform: `scaleX(${clamped / 100})`, background: color }}
      />
    </Track>
  );
}

const SegRow = styled("div", {
  shouldForwardProp: (p) => p !== "variant",
})<{ variant: "bar" | "dots" }>(({ variant }) => ({
  display: "flex",
  gap: 3,
  alignItems: "center",
  flex: variant === "bar" ? 1 : "none",
  minWidth: 0,
}));

const Seg = styled("i", {
  shouldForwardProp: (p) => p !== "state" && p !== "variant",
})<{ state: "done" | "current" | "todo" | "review"; variant: "bar" | "dots" }>(
  ({ state, variant }) => ({
    display: "block",
    flex: variant === "bar" ? 1 : "none",
    width: variant === "dots" ? 10 : undefined,
    height: 4,
    borderRadius: 2,
    boxSizing: "border-box",
    background:
      state === "done"
        ? "var(--color-accent)"
        : state === "review"
          ? "var(--color-muted)"
          : state === "current"
            ? "transparent"
            : "var(--color-paper-3)",
    boxShadow:
      state === "current" ? "inset 0 0 0 1px var(--color-accent)" : "none",
  })
);

export interface SegmentedProgressProps {
  /** Number of segments. */
  total: number;
  /** Segments completed. */
  done: number;
  /** Index of the current step, drawn as an outlined segment. Defaults to `done` when `showCurrent`. */
  current?: number;
  showCurrent?: boolean;
  /**
   * "bar" fills the width (lesson steps). "dots" draws fixed 12px marks
   * (spaced repetition queue), where `review` marks items seen before.
   */
  variant?: "bar" | "dots";
  /** For the dots variant: how many of the remaining items are reviews. */
  review?: number;
  label?: string;
}

/** Stepped progress for lessons, and a dot queue for spaced repetition. */
export function SegmentedProgress({
  total,
  done,
  current,
  showCurrent = true,
  variant = "bar",
  review = 0,
  label,
}: SegmentedProgressProps) {
  const cur = showCurrent ? (current ?? done) : -1;
  return (
    <SegRow
      variant={variant}
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={total}
      aria-valuenow={done}
    >
      {Array.from({ length: total }, (_, i) => {
        const state =
          i < done
            ? "done"
            : i === cur
              ? "current"
              : variant === "dots" && i < done + review
                ? "review"
                : "todo";
        return <Seg key={i} state={state} variant={variant} />;
      })}
    </SegRow>
  );
}

const AccRoot = styled("span")({
  display: "inline-grid",
  gridTemplateColumns: "2.4ch minmax(32px, 1fr)",
  alignItems: "center",
  columnGap: "var(--space-xs)",
  width: "100%",
  maxWidth: 120,
  fontVariantNumeric: "tabular-nums",
  fontSize: "var(--text-sm)",
  color: "var(--color-ink)",
  "& .v": { textAlign: "right", fontWeight: 500 },
});

export interface AccuracyBarProps {
  /** Accuracy, 0 to 100. */
  value: number;
  /** Accessible name. Default "Accuracy". */
  label?: string;
}

/** An accuracy figure with a short bar beside it: the number first, the bar to compare rows at a glance. */
export function AccuracyBar({ value, label = "Accuracy" }: AccuracyBarProps) {
  const v = Math.round(Math.max(0, Math.min(100, value)));
  return (
    <AccRoot title={`${label} ${v}`}>
      <span className="v">{v}</span>
      <ProgressBar
        value={v}
        height={5}
        color="var(--color-accent)"
        label={`${label} ${v} out of 100`}
      />
    </AccRoot>
  );
}
