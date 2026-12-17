import { Box, IconButton, Tooltip } from "@mui/material";
import { useAtomValue } from "jotai";
import { useState } from "react";
import LineEvaluation from "./lineEvaluation";
import {
  boardAtom,
  currentPositionAtom,
  engineDepthAtom,
  engineMultiPvAtom,
  engineNameAtom,
  evaluationProgressAtom,
} from "../../../states";
import type { LineEval } from "@/types/eval";
import { ENGINE_LABELS, normalizeEngineName } from "@/constants";
import { Meta, Panel, UiIcon } from "@/components/ui";
import EngineSettingsDialog from "@/sections/engineSettings/engineSettingsDialog";
import { BlockHeader, BlockNote } from "../../../ui";

/**
 * Engine block, a soft panel: the engine and its depth quietly above, the
 * state in words (no pulsing dot), the settings, then each suggested line as
 * its own spaced row (evaluation chip, figurine moves).
 */
export default function EngineLines() {
  const board = useAtomValue(boardAtom);
  const multiPv = useAtomValue(engineMultiPvAtom);
  const targetDepth = useAtomValue(engineDepthAtom);
  const engineName = useAtomValue(engineNameAtom);
  const position = useAtomValue(currentPositionAtom);
  const evaluationProgress = useAtomValue(evaluationProgressAtom);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const placeholders: LineEval[] = Array.from({ length: multiPv }, (_, i) => ({
    pv: [""],
    depth: 0,
    multiPv: i + 1,
  }));
  const shown = position?.eval?.lines;
  const lines = shown && shown.length > 0 ? shown : placeholders;
  const depth = position?.eval?.lines?.[0]?.depth ?? 0;
  const gameOver = board.isCheckmate() || board.isStalemate();
  const running = !gameOver && depth < targetDepth;

  const status = evaluationProgress
    ? "Reviewing"
    : running
      ? "Thinking"
      : undefined;

  const engineLabel = ENGINE_LABELS[normalizeEngineName(engineName)];

  return (
    <Panel as="section" padding="md" aria-label="Engine">
      <BlockHeader style={{ paddingLeft: "var(--space-sm)" }}>
        <Box
          component="span"
          aria-hidden
          sx={{ display: "inline-flex", color: "var(--color-muted)" }}
        >
          <UiIcon name="cpu" size={17} />
        </Box>
        {/* The name gives way first; the depth always stays whole. */}
        <BlockNote
          title={engineLabel.full}
          sx={{ fontSize: "var(--text-sm)", color: "var(--color-ink-2)" }}
        >
          {engineLabel.small}
        </BlockNote>
        <Box
          component="span"
          title={gameOver ? undefined : `Depth ${depth || 0} of ${targetDepth}`}
          sx={{
            flex: "none",
            fontSize: "var(--text-sm)",
            color: "var(--color-muted)",
            whiteSpace: "nowrap",
          }}
        >
          {gameOver ? "game over" : `depth ${depth || 0}`}
        </Box>
        <Box
          role="status"
          sx={{
            marginLeft: "auto",
            fontSize: "var(--text-xs)",
            color: "var(--color-muted)",
            whiteSpace: "nowrap",
          }}
        >
          {status}
        </Box>
        <Tooltip title="Engine settings">
          <IconButton
            size="small"
            aria-label="Engine settings"
            onClick={() => setSettingsOpen(true)}
            sx={{
              width: 44,
              height: 44,
              marginRight: "calc(-1 * var(--space-xs))",
            }}
          >
            <UiIcon name="settings" size={18} />
          </IconButton>
        </Tooltip>
      </BlockHeader>

      {board.isCheckmate() ? (
        <Meta style={{ padding: "var(--space-xs) var(--space-sm)" }}>
          Checkmate. There is nothing left to calculate.
        </Meta>
      ) : (
        <Box
          component="ul"
          aria-label="Engine lines"
          sx={{
            listStyle: "none",
            margin: 0,
            padding: 0,
            display: "grid",
            gap: "2px",
            // Every clickable move is a 44 px target; the box is taller than
            // the text and the negative margins keep the layout as it was.
            "& li button": {
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              minWidth: 44,
              minHeight: 44,
              margin: "-12px -9px",
              verticalAlign: "middle",
            },
            "& li > span:last-of-type": {
              paddingBlock: "12px",
              marginBlock: "-12px",
            },
          }}
        >
          {lines.map((line, i) => (
            <LineEvaluation key={line.multiPv} line={line} top={i === 0} />
          ))}
        </Box>
      )}

      <EngineSettingsDialog
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
      />
    </Panel>
  );
}
