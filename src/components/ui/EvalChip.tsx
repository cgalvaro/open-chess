import { styled } from "@mui/material/styles";

export interface Evaluation {
  /** Centipawns from White's point of view. */
  cp?: number;
  /** Moves to mate, positive when White mates. */
  mate?: number;
}

/** "+1.73", "−0.40", "0.00", "M3", "−M2". Mono figures, a real minus sign. */
export const formatEvaluation = ({ cp, mate }: Evaluation): string => {
  if (mate !== undefined && mate !== null) {
    return mate === 0 ? "M0" : `${mate < 0 ? "−" : ""}M${Math.abs(mate)}`;
  }
  if (cp === undefined || cp === null) return "?";
  const v = cp / 100;
  if (Math.abs(v) < 0.005) return "0.00";
  return `${v > 0 ? "+" : "−"}${Math.abs(v).toFixed(2)}`;
};

/** Which side the evaluation favours, for the chip's tone. */
export const evaluationSide = ({
  cp,
  mate,
}: Evaluation): "w" | "b" | "even" => {
  if (mate !== undefined && mate !== null && mate !== 0)
    return mate > 0 ? "w" : "b";
  if (cp === undefined || cp === null || Math.abs(cp) < 0.5) return "even";
  return cp > 0 ? "w" : "b";
};

const Chip = styled("span", {
  shouldForwardProp: (p) => p !== "side" && p !== "size",
})<{ side: "w" | "b" | "even"; size: "sm" | "md" }>(({ side, size }) => ({
  display: "inline-grid",
  placeItems: "center",
  flex: "none",
  minWidth: size === "sm" ? 50 : 58,
  height: size === "sm" ? 22 : 26,
  padding: "0 7px",
  borderRadius: "var(--radius-sm)",
  fontFamily: "var(--font-outlier)",
  fontSize: size === "sm" ? "var(--text-xs)" : "0.875rem",
  fontWeight: 500,
  fontVariantNumeric: "tabular-nums",
  lineHeight: 1,
  whiteSpace: "nowrap",
  // White's advantage: a light chip; Black's: a dark chip. The sign says it too.
  ...(side === "w" && {
    background: "var(--color-eval-white)",
    color: "var(--color-eval-black)",
    boxShadow: "inset 0 0 0 1px var(--color-rule)",
  }),
  ...(side === "b" && {
    background: "var(--color-eval-black)",
    color: "var(--color-eval-white)",
  }),
  ...(side === "even" && {
    background: "var(--color-paper-3)",
    color: "var(--color-ink-2)",
  }),
}));

export interface EvalChipProps extends Evaluation {
  size?: "sm" | "md";
  /** Label for assistive tech; defaults to the figure and the side it favours. */
  "aria-label"?: string;
}

/** An engine evaluation as a small chip: light for White, dark for Black, grey when level. */
export function EvalChip({ cp, mate, size = "md", ...rest }: EvalChipProps) {
  const text = formatEvaluation({ cp, mate });
  const side = evaluationSide({ cp, mate });
  const label =
    rest["aria-label"] ??
    `Evaluation ${text}${side === "w" ? ", White is better" : side === "b" ? ", Black is better" : ""}`;
  return (
    <Chip side={side} size={size} role="img" aria-label={label} title={label}>
      {text}
    </Chip>
  );
}
