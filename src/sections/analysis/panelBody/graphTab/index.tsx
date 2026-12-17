import { Box } from "@mui/material";
import { useAtomValue } from "jotai";
import {
  Area,
  AreaChart,
  ReferenceDot,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useChessActions } from "@/hooks/useChessActions";
import { MoveClassification } from "@/types/enums";
import { formatEval } from "../../reviewText";
import {
  boardAtom,
  currentPositionAtom,
  gameAtom,
  gameEvalAtom,
} from "../../states";
import { CLAMP, graphName, pawnsOf, toChartData } from "./graphData";
import CustomTooltip from "./tooltip";

const PAD = 0.35;
const LIMIT = CLAMP + PAD;

/** Classifications that get a dot, with the token that colours it. */
const DOT_FILL: Partial<Record<MoveClassification, string>> = {
  [MoveClassification.Inaccuracy]: "var(--q-inaccuracy)",
  [MoveClassification.Mistake]: "var(--q-mistake)",
  [MoveClassification.Blunder]: "var(--q-blunder)",
  [MoveClassification.Splendid]: "var(--q-brilliant)",
};

interface Props {
  height?: number;
  label?: boolean;
}

/**
 * The evaluation over the game as White's share of the board. Nothing is
 * drawn until a review exists. A click on a point goes to that move.
 */
export default function GraphTab({ height = 72, label = true }: Props) {
  const gameEval = useAtomValue(gameEvalAtom);
  const position = useAtomValue(currentPositionAtom);
  const game = useAtomValue(gameAtom);
  const { goToMove } = useChessActions(boardAtom);

  const positions = gameEval?.positions ?? [];
  if (positions.length === 0) return null;

  const data = toChartData(positions);
  const last = Math.max(1, data.length - 1);
  const ply = position.currentMoveIdx;
  const current = ply === undefined ? undefined : data[ply];
  const currentText =
    ply === undefined ? undefined : formatEval(positions[ply]?.lines?.[0]);

  const onClick = (state: unknown) => {
    const payload = (
      state as { activePayload?: { payload?: { moveNb?: number } }[] } | null
    )?.activePayload;
    const index = payload?.[0]?.payload?.moveNb;
    if (typeof index === "number") goToMove(index, game);
  };

  return (
    <Box component="section" aria-label="Evaluation graph">
      {label && (
        <Box
          sx={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "baseline",
            marginBottom: "var(--space-2xs)",
            fontSize: "var(--text-sm)",
            color: "var(--color-ink-2)",
          }}
        >
          <span>Evaluation</span>
          <Box
            component="span"
            sx={{
              fontFamily: "var(--font-outlier)",
              fontVariantNumeric: "tabular-nums",
              color: "var(--color-ink)",
            }}
          >
            {currentText}
          </Box>
        </Box>
      )}
      <Box
        role="img"
        aria-label={graphName(positions)}
        sx={{
          position: "relative",
          height,
          borderRadius: "var(--radius-control)",
          overflow: "hidden",
          background: "var(--color-eval-black)",
          cursor: "pointer",
          // A tap leaves the hover tooltip stuck on touch; hide it there.
          "@media (hover: none)": {
            "& .recharts-tooltip-wrapper": { display: "none" },
          },
          "&::after": {
            content: '""',
            position: "absolute",
            inset: 0,
            borderRadius: "inherit",
            boxShadow: "inset 0 0 0 1px var(--color-rule)",
            pointerEvents: "none",
          },
        }}
      >
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart
            data={data}
            margin={{ top: 0, right: 0, bottom: 0, left: 0 }}
            onClick={onClick}
          >
            <XAxis dataKey="moveNb" type="number" domain={[0, last]} hide />
            <YAxis domain={[-LIMIT, LIMIT]} hide />
            <Area
              type="linear"
              dataKey="value"
              baseValue={-LIMIT}
              fill="var(--color-eval-white)"
              fillOpacity={1}
              stroke="none"
              isAnimationActive={false}
              activeDot={false}
            />
            <ReferenceLine
              y={0}
              stroke="var(--color-muted)"
              strokeOpacity={0.6}
              strokeWidth={1}
            />
            {current && (
              <ReferenceLine
                x={current.moveNb}
                stroke="var(--color-accent)"
                strokeWidth={2}
              />
            )}
            {current && (
              <ReferenceDot
                x={current.moveNb}
                y={pawnsOf(positions[current.moveNb])}
                r={4.5}
                fill="var(--color-accent)"
                stroke="var(--color-paper)"
                strokeWidth={2}
                ifOverflow="visible"
              />
            )}
            {data.map((point) => {
              const fill =
                point.moveClassification && DOT_FILL[point.moveClassification];
              if (!fill) return null;
              return (
                <ReferenceDot
                  key={point.moveNb}
                  x={point.moveNb}
                  y={point.value}
                  r={3.5}
                  fill={fill}
                  stroke="var(--color-paper)"
                  strokeWidth={1.5}
                  ifOverflow="visible"
                />
              );
            })}
            <Tooltip
              content={<CustomTooltip />}
              cursor={{ stroke: "var(--color-muted)", strokeWidth: 1 }}
              isAnimationActive={false}
            />
          </AreaChart>
        </ResponsiveContainer>
      </Box>
    </Box>
  );
}
