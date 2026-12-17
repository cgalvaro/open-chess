import { styled } from "@mui/material/styles";
import { VisuallyHidden } from "@/components/ui";

/*
 * A three part bar. Each part carries its figure as text when it is wide
 * enough, and the full split is always in the text for assistive tech and in
 * the hover title, so colour is never the only carrier.
 */

export interface BarPart {
  key: string;
  /** Share of the bar, 0 to 100. */
  pct: number;
  /** Text inside the part, drawn only when the part is wide enough. */
  label: string;
  /** A longer text with a word, drawn when the part is wide (large bars). */
  longLabel?: string;
  /** Words for the accessible description. */
  words: string;
}

const Track = styled("span", {
  shouldForwardProp: (p) => p !== "size",
})<{ size: "sm" | "md" }>(({ size }) => ({
  display: "flex",
  width: "100%",
  height: size === "md" ? 28 : 24,
  borderRadius: "var(--radius-sm)",
  overflow: "hidden",
  background: "var(--color-inset)",
  fontSize: "var(--text-xs)",
  fontWeight: 500,
  fontVariantNumeric: "tabular-nums",
  lineHeight: 1,
  "& .part": {
    display: "grid",
    placeItems: "center",
    minWidth: 0,
    overflow: "hidden",
    whiteSpace: "nowrap",
  },
  "& .part + .part": { boxShadow: "-1px 0 0 var(--color-surface)" },
  "& .white": {
    background: "var(--color-eval-white)",
    color: "var(--color-eval-black)",
    boxShadow:
      "inset 0 0 0 1px color-mix(in oklch, var(--color-ink) 55%, transparent)",
  },
  "& .black": {
    background: "var(--color-eval-black)",
    color: "var(--color-eval-white)",
    boxShadow:
      "inset 0 0 0 1px color-mix(in oklch, var(--color-ink) 55%, transparent)",
  },
  "& .draw": {
    background:
      "color-mix(in oklch, var(--color-ink) 16%, var(--color-surface))",
    color: "var(--color-ink)",
  },
  "& .win": {
    background: "var(--color-accent-soft)",
    color: "var(--color-accent-soft-ink)",
  },
  "& .loss": {
    background: "var(--color-error-soft)",
    color: "var(--color-error-soft-ink)",
  },
}));

/** Smallest share that still has room for its figure, and for figure plus word. */
const LABEL_MIN_PCT = 13;
const LABEL_MIN_PCT_SMALL = 17;
const LONG_LABEL_MIN_PCT = 24;

/** True when a part is too small to carry its own figure. */
export const hasTinyPart = (pcts: number[]) =>
  pcts.some((p) => p > 0 && p < LABEL_MIN_PCT);

const minPct = (size: "sm" | "md") =>
  size === "md" ? LABEL_MIN_PCT : LABEL_MIN_PCT_SMALL;

const Stack = styled("span")({
  display: "grid",
  gap: 2,
  width: "100%",
  minWidth: 0,
});

/** The figures of the parts too small to carry their own, in words under the bar. */
const TinyNote = styled("span")({
  display: "flex",
  flexWrap: "wrap",
  gap: "0 var(--space-sm)",
  fontSize: "var(--text-xs)",
  lineHeight: 1.3,
  color: "var(--color-muted)",
  fontVariantNumeric: "tabular-nums",
});

/** The parts that are drawn but too small for a figure inside. */
export const tinyParts = <T extends { pct: number }>(
  parts: T[],
  size: "sm" | "md"
) => parts.filter((p) => p.pct > 0 && p.pct < minPct(size));

export function ResultBar({
  parts,
  size = "sm",
  label,
  tinyNote = true,
}: {
  parts: (BarPart & { tone: "white" | "draw" | "black" | "win" | "loss" })[];
  size?: "sm" | "md";
  /** What the bar measures, for the accessible description. */
  label: string;
  /** Write the figure of a part too small for one under the bar. Default true. */
  tinyNote?: boolean;
}) {
  const tiny = tinyNote ? tinyParts(parts, size) : [];
  const description = `${label}: ${parts.map((p) => p.words).join(", ")}`;
  const bar = (
    <Track size={size} title={description}>
      <VisuallyHidden>{description}</VisuallyHidden>
      {parts.map((part) =>
        part.pct > 0 ? (
          <span
            key={part.key}
            className={`part ${part.tone}`}
            style={{ flex: `${part.pct} 1 0` }}
            aria-hidden
          >
            {part.pct >= minPct(size)
              ? size === "md" &&
                part.longLabel &&
                part.pct >= LONG_LABEL_MIN_PCT
                ? part.longLabel
                : part.label
              : ""}
          </span>
        ) : null
      )}
    </Track>
  );
  if (tiny.length === 0) return bar;
  return (
    <Stack>
      {bar}
      <TinyNote aria-hidden>
        {tiny.map((p) => (
          <span key={p.key}>{p.longLabel ?? p.label}</span>
        ))}
      </TinyNote>
    </Stack>
  );
}

/** Master games: White wins, draws, Black wins. */
export function MastersBar({
  result,
  size,
  tinyNote,
}: {
  result: { white: number; draws: number; black: number };
  size?: "sm" | "md";
  tinyNote?: boolean;
}) {
  return (
    <ResultBar
      size={size}
      tinyNote={tinyNote}
      label="Results"
      parts={[
        {
          key: "w",
          tone: "white",
          pct: result.white,
          label: `${result.white}%`,
          longLabel: `${result.white}% White`,
          words: `White wins ${result.white}%`,
        },
        {
          key: "d",
          tone: "draw",
          pct: result.draws,
          label: `${result.draws}%`,
          longLabel: `${result.draws}% draws`,
          words: `draws ${result.draws}%`,
        },
        {
          key: "b",
          tone: "black",
          pct: result.black,
          label: `${result.black}%`,
          longLabel: `${result.black}% Black`,
          words: `Black wins ${result.black}%`,
        },
      ]}
    />
  );
}

/** The owner's games: wins, draws and losses from the owner's side. */
export function UserBar({
  result,
  counts,
  size,
  tinyNote,
}: {
  result: { wins: number; draws: number; losses: number };
  counts: { wins: number; draws: number; losses: number };
  size?: "sm" | "md";
  tinyNote?: boolean;
}) {
  return (
    <ResultBar
      size={size}
      tinyNote={tinyNote}
      label="Your results"
      parts={[
        {
          key: "w",
          tone: "win",
          pct: result.wins,
          label: `W ${counts.wins}`,
          longLabel: `${counts.wins} won`,
          words: `${counts.wins} won`,
        },
        {
          key: "d",
          tone: "draw",
          pct: result.draws,
          label: `D ${counts.draws}`,
          longLabel: `${counts.draws} drawn`,
          words: `${counts.draws} drawn`,
        },
        {
          key: "l",
          tone: "loss",
          pct: result.losses,
          label: `L ${counts.losses}`,
          longLabel: `${counts.losses} lost`,
          words: `${counts.losses} lost`,
        },
      ]}
    />
  );
}
