import { styled } from "@mui/material/styles";
import { ReactNode } from "react";

const Root = styled("figure")({
  margin: 0,
  minWidth: 0,
});

const Caption = styled("figcaption")({
  fontSize: "var(--text-sm)",
  lineHeight: 1.4,
  color: "var(--color-muted)",
});

const Row = styled("div")({
  display: "flex",
  alignItems: "flex-end",
  justifyContent: "space-between",
  gap: "var(--space-md)",
  marginTop: "var(--space-xs)",
});

const Value = styled("div", {
  shouldForwardProp: (p) => p !== "size" && p !== "empty",
})<{ size: "lg" | "md"; empty: boolean }>(({ size, empty }) => ({
  fontFamily: "var(--font-display)",
  fontSize: empty
    ? "var(--text-md)"
    : size === "lg"
      ? "var(--text-2xl)"
      : "var(--text-xl)",
  lineHeight: empty ? 1.4 : 1,
  fontWeight: empty ? 500 : "var(--figure-weight)",
  letterSpacing: empty ? 0 : "var(--tracking-display)",
  fontVariantNumeric: "tabular-nums lining-nums",
  color: empty ? "var(--color-ink-2)" : "var(--color-ink)",
  whiteSpace: "nowrap",
}));

const Sub = styled("div")({
  marginTop: "var(--space-2xs)",
  fontSize: "var(--text-sm)",
  lineHeight: 1.45,
  color: "var(--color-muted)",
  fontVariantNumeric: "tabular-nums",
});

const Delta = styled("span")({
  fontWeight: 600,
  color: "var(--color-ink-2)",
});

export interface StatTileProps {
  label: ReactNode;
  /** The figure. Leave undefined to show `emptyValue`. */
  value?: ReactNode;
  /** Shown instead of a figure when there is no data yet. Default "No data yet". */
  emptyValue?: ReactNode;
  /** Signed change, e.g. 38 renders "+38". */
  delta?: number;
  /** Text after the delta or on its own, e.g. "in 30 days". */
  sub?: ReactNode;
  /** Right-aligned slot, typically a <Sparkline />. */
  sparkline?: ReactNode;
  size?: "lg" | "md";
}

/** A figure: its label, the number in tabular numerals, and one line of context. */
export function StatTile({
  label,
  value,
  emptyValue = "No data yet",
  delta,
  sub,
  sparkline,
  size = "lg",
}: StatTileProps) {
  const empty = value === undefined || value === null;
  return (
    <Root>
      <Caption>{label}</Caption>
      <Row>
        <Value size={size} empty={empty}>
          {empty ? emptyValue : value}
        </Value>
        {!empty && sparkline}
      </Row>
      {(delta !== undefined || sub) && (
        <Sub>
          {delta !== undefined && (
            <Delta>
              {delta > 0 ? "+" : delta < 0 ? "−" : "±"}
              {Math.abs(delta)}
            </Delta>
          )}
          {delta !== undefined && sub ? " " : null}
          {sub}
        </Sub>
      )}
    </Root>
  );
}

export interface SparklineProps {
  /** Values in chronological order. Fewer than two values draws nothing. */
  data: number[];
  width?: number;
  height?: number;
  /** CSS colour, default the accent (a single series). */
  color?: string;
  /** Accessible summary, e.g. "Rating over 30 days, up 38". */
  label?: string;
}

/** A 2px line, no axes, no grid, no markers. Rides inside a StatTile. */
export function Sparkline({
  data,
  width = 120,
  height = 32,
  color = "var(--color-accent)",
  label,
}: SparklineProps) {
  if (data.length < 2) return null;
  const pad = 2;
  const min = Math.min(...data);
  const max = Math.max(...data);
  const points = data.map((v, i) => [
    pad + (i * (width - 2 * pad)) / (data.length - 1),
    height - pad - ((v - min) / (max - min || 1)) * (height - 2 * pad),
  ]);
  const d = points
    .map((p, i) => `${i ? "L" : "M"}${p[0].toFixed(1)} ${p[1].toFixed(1)}`)
    .join(" ");

  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className="sparkline"
      style={{ flex: "none", overflow: "visible" }}
    >
      <path
        d={d}
        pathLength={1}
        className="oc-draw"
        fill="none"
        stroke={color}
        strokeWidth={2}
        strokeLinejoin="round"
        strokeLinecap="round"
      />
    </svg>
  );
}
