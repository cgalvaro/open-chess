import { Box } from "@mui/material";
import type { TooltipProps } from "recharts";
import { formatEval } from "../../reviewText";
import { pointLabel } from "./graphData";
import type { ChartItemData } from "./types";

/** Tooltip of the evaluation graph: the move label, then the evaluation. */
export default function CustomTooltip({
  active,
  payload,
}: TooltipProps<number, number>) {
  if (!active || !payload?.length) return null;
  const point = payload[0]?.payload as ChartItemData | undefined;
  if (!point) return null;
  const evaluation = formatEval({ cp: point.cp, mate: point.mate });
  return (
    <Box
      sx={{
        display: "flex",
        gap: "var(--space-xs)",
        padding: "6px 10px",
        borderRadius: "var(--radius-control)",
        background: "var(--color-paper)",
        boxShadow: "var(--shadow-card)",
        fontFamily: "var(--font-outlier)",
        fontSize: "0.75rem",
        fontVariantNumeric: "tabular-nums",
        color: "var(--color-ink)",
      }}
    >
      <Box component="span" sx={{ color: "var(--color-muted)" }}>
        {pointLabel(point.moveNb)}
      </Box>
      <span>{evaluation ?? "?"}</span>
    </Box>
  );
}
