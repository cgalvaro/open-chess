import { Box } from "@mui/material";
import { atom, useAtomValue, type PrimitiveAtom } from "jotai";
import { useEffect, useState } from "react";
import { getEvaluationBarValue } from "@/lib/chess";
import { Color } from "@/types/enums";
import type { CurrentPosition } from "@/types/eval";

interface Props {
  /** Height in px: the board's edge, or the thickness when horizontal. */
  height: number;
  /** Default 24. Under 20 px the figure is left to the accessible name. */
  width?: number;
  /**
   * "horizontal" lays the bar along the top of a phone board, as wide as its
   * container: the side at the top of the board on the left, the side at
   * the bottom on the right, like the players' names beside it.
   */
  direction?: "vertical" | "horizontal";
  /** The side at the bottom of the board. Default White. */
  boardOrientation?: Color;
  currentPositionAtom?: PrimitiveAtom<CurrentPosition>;
}
const fallbackAtom = atom<CurrentPosition>({});

const NEUTRAL = { whiteBarPercentage: 50, label: "0.0" };
/** How long the bar keeps its last value while the next position has no figure yet. */
const HOLD_MS = 600;

/**
 * Vertical evaluation bar, one series (data-viz): White's share in
 * --color-eval-white against --color-eval-black, a solid hairline at equality,
 * and the figure in mono on the leading side. It grows with a transform, so
 * nothing animates height; it flips with the board.
 */
export default function EvaluationBar({
  height,
  width = 24,
  direction = "vertical",
  boardOrientation = Color.White,
  currentPositionAtom = fallbackAtom,
}: Props) {
  const [evalBar, setEvalBar] = useState(NEUTRAL);
  const position = useAtomValue(currentPositionAtom);
  const mateBy = position.lastMove?.san.endsWith("#")
    ? position.lastMove.color
    : undefined;

  const hasMove = !!position.lastMove;

  useEffect(() => {
    // A mate on the board has no engine line: the bar shows the result.
    if (mateBy) {
      setEvalBar({
        whiteBarPercentage: mateBy === "w" ? 100 : 0,
        label: mateBy === "w" ? "1-0" : "0-1",
      });
      return;
    }
    const best = position.eval?.lines[0];
    if (position.eval && best && best.depth >= 6) {
      setEvalBar(getEvaluationBarValue(position.eval));
      return;
    }
    // No figure yet. A position reached by a move keeps the last value for a
    // moment, so stepping through a game does not flicker while the engine
    // catches up; a start position, a loaded position or a new game resets.
    if (!hasMove) {
      setEvalBar(NEUTRAL);
      return;
    }
    const timer = window.setTimeout(() => setEvalBar(NEUTRAL), HOLD_MS);
    return () => window.clearTimeout(timer);
  }, [position.eval, mateBy, hasMove]);
  const whiteAtBottom = boardOrientation === Color.White;
  const whiteBetter = evalBar.whiteBarPercentage >= 50;
  // The figure sits inside the leading side's segment, at the board edge.
  const labelAtBottom = whiteBetter === whiteAtBottom;
  const isResult = evalBar.label === "1-0" || evalBar.label === "0-1";
  const sign =
    evalBar.label.startsWith("M") || isResult ? "" : whiteBetter ? "+" : "−";
  const labelText = evalBar.label === "0.0" ? "0.0" : `${sign}${evalBar.label}`;
  const horizontal = direction === "horizontal";
  const showFigure = !horizontal && width >= 20;
  // Horizontal: the bottom side's share grows from the right edge.
  const whiteOrigin = horizontal
    ? whiteAtBottom
      ? "right"
      : "left"
    : whiteAtBottom
      ? "bottom"
      : "top";

  return (
    <Box
      role="img"
      aria-label={
        isResult
          ? `Checkmate, ${whiteBetter ? "White" : "Black"} wins`
          : `Evaluation ${labelText}, ${
              evalBar.label === "0.0"
                ? "equal"
                : `${whiteBetter ? "White" : "Black"} is better`
            }`
      }
      sx={{
        position: "relative",
        flex: horizontal ? "1 1 auto" : "none",
        width: horizontal ? "auto" : width,
        minWidth: horizontal ? 48 : undefined,
        height,
        borderRadius: horizontal ? 999 : "var(--radius-sm)",
        overflow: "hidden",
        background: "var(--color-eval-black)",
      }}
    >
      <Box
        aria-hidden
        sx={{
          position: "absolute",
          inset: 0,
          background: "var(--color-eval-white)",
          transformOrigin: whiteOrigin,
          transform: `${horizontal ? "scaleX" : "scaleY"}(${evalBar.whiteBarPercentage / 100})`,
          transition: "transform var(--dur-eval-bar) var(--ease-glide)",
        }}
      />
      <Box
        aria-hidden
        sx={{
          position: "absolute",
          ...(horizontal
            ? { top: 0, bottom: 0, left: "calc(50% - 0.5px)", width: "1px" }
            : { left: 0, right: 0, top: "calc(50% - 0.5px)", height: "1px" }),
          background: "var(--color-muted)",
          opacity: 0.6,
        }}
      />
      {showFigure && (
        <Box
          component="span"
          aria-hidden
          sx={{
            position: "absolute",
            left: 0,
            right: 0,
            [labelAtBottom ? "bottom" : "top"]: 6,
            textAlign: "center",
            fontFamily: "var(--font-outlier)",
            fontVariantNumeric: "tabular-nums",
            fontSize: 11,
            lineHeight: 1,
            letterSpacing: "-0.04em",
            color: whiteBetter
              ? "var(--color-eval-black)"
              : "var(--color-eval-white)",
          }}
        >
          {evalBar.label}
        </Box>
      )}
      <Box
        aria-hidden
        sx={{
          position: "absolute",
          inset: 0,
          borderRadius: "inherit",
          boxShadow: "inset 0 0 0 1px var(--color-rule)",
          // Dark: the black segment would melt into the page, so the track
          // gets a visible 1 px outline in the ink colour.
          '[data-theme="dark"] &': {
            boxShadow:
              "inset 0 0 0 1px color-mix(in oklch, var(--color-ink) 45%, transparent)",
          },
          "@media (prefers-color-scheme: dark)": {
            ":root:not([data-theme]) &": {
              boxShadow:
                "inset 0 0 0 1px color-mix(in oklch, var(--color-ink) 45%, transparent)",
            },
          },
          pointerEvents: "none",
          zIndex: 1,
        }}
      />
    </Box>
  );
}
