import { styled } from "@mui/material/styles";
import { MoveClassification } from "@/types/enums";
import { MoveQuality, moveQuality } from "@/theme/tokens";

const INK = "var(--q-glyph-ink)";

/** Glyph content for a quality: text marks, or small filled shapes. */
function Glyph({ quality }: { quality: MoveQuality }) {
  switch (quality) {
    case "best":
      return (
        <svg viewBox="0 0 24 24" width="62%" height="62%" aria-hidden>
          <path
            d="M12 2.8l2.75 5.9 6.45.75-4.8 4.4 1.3 6.35L12 17l-5.7 3.2 1.3-6.35-4.8-4.4 6.45-.75z"
            fill={INK}
          />
        </svg>
      );
    case "good":
      return (
        <svg viewBox="0 0 24 24" width="60%" height="60%" aria-hidden>
          <path
            d="M5 12.5l4.5 4.5L19 7.5"
            fill="none"
            stroke={INK}
            strokeWidth={3.4}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case "book":
      return (
        <svg viewBox="0 0 24 24" width="62%" height="62%" aria-hidden>
          <path
            d="M4 5.5c3-1 5.5-.6 8 1.2 2.5-1.8 5-2.2 8-1.2V19c-3-1-5.5-.6-8 1.2-2.5-1.8-5-2.2-8-1.2z"
            fill={INK}
          />
        </svg>
      );
    case "brilliant":
      return <>!!</>;
    case "excellent":
      return <>!</>;
    case "inaccuracy":
      return <>?!</>;
    case "mistake":
      return <>?</>;
    case "blunder":
      return <>??</>;
  }
}

const Dot = styled("span", {
  shouldForwardProp: (p) => p !== "quality" && p !== "size" && p !== "ring",
})<{ quality: MoveQuality; size: number; ring: boolean }>(
  ({ quality, size, ring }) => ({
    display: "inline-grid",
    placeItems: "center",
    flex: "none",
    width: size,
    height: size,
    borderRadius: "50%",
    background: `var(--q-${quality})`,
    color: INK,
    fontFamily: "var(--font-body)",
    fontWeight: 700,
    fontSize: Math.round(size * 0.58),
    letterSpacing: "-0.04em",
    lineHeight: 1,
    boxShadow: ring ? "var(--badge-ring)" : "none",
    userSelect: "none",
  })
);

const Labelled = styled("span", {
  shouldForwardProp: (p) => p !== "quality",
})<{ quality: MoveQuality }>(({ quality }) => ({
  display: "inline-flex",
  alignItems: "center",
  gap: 6,
  fontSize: "var(--text-sm)",
  fontWeight: 600,
  whiteSpace: "nowrap",
  color:
    quality === "inaccuracy" || quality === "mistake" || quality === "blunder"
      ? `var(--q-text-${quality})`
      : "var(--color-ink-2)",
}));

export interface QualityBadgeProps {
  quality: MoveQuality;
  /** Diameter in px. Default 17 (move lists). Board badges use 38% of a square. */
  size?: number;
  /** Show the quality name next to the glyph. */
  withLabel?: boolean;
  /** Custom label text, e.g. "1 mistake". */
  label?: string;
  /** Thin dark ring, for badges placed on the board. No shadow. */
  ring?: boolean;
}

/** Move-quality glyph badge: colour plus a glyph, never colour alone. */
export function QualityBadge({
  quality,
  size = 17,
  withLabel = false,
  label,
  ring = false,
}: QualityBadgeProps) {
  const name = moveQuality.labels[quality];
  const dot = (
    <Dot
      quality={quality}
      size={size}
      ring={ring}
      role={withLabel ? undefined : "img"}
      aria-label={withLabel ? undefined : name}
      aria-hidden={withLabel ? true : undefined}
      title={withLabel ? undefined : name}
    >
      <Glyph quality={quality} />
    </Dot>
  );
  if (!withLabel && !label) return dot;
  return (
    <Labelled quality={quality}>
      {dot}
      {label ?? name}
    </Labelled>
  );
}

/** Maps the engine's classification to the design's eight qualities. */
export const qualityFromClassification = (
  c: MoveClassification
): MoveQuality => {
  switch (c) {
    case MoveClassification.Splendid:
      return "brilliant";
    case MoveClassification.Perfect:
      return "excellent";
    case MoveClassification.Best:
      return "best";
    case MoveClassification.Excellent:
      return "excellent";
    case MoveClassification.Okay:
    case MoveClassification.Forced:
      return "good";
    case MoveClassification.Opening:
      return "book";
    case MoveClassification.Inaccuracy:
      return "inaccuracy";
    case MoveClassification.Mistake:
      return "mistake";
    case MoveClassification.Blunder:
      return "blunder";
  }
};
