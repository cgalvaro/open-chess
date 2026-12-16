import { Tab, Tabs } from "@mui/material";
import { styled } from "@mui/material/styles";
import { useState } from "react";
import { plyOfFen } from "@/lib/explorer";
import { findOpening } from "@/lib/openings";
import { PositionMoves, Source } from "./PositionMoves";

const Root = styled("section")({
  minWidth: 0,
  "& .opening": {
    margin: "var(--space-xs) 0 var(--space-sm)",
    fontSize: "var(--text-sm)",
    lineHeight: 1.45,
    color: "var(--color-ink-2)",
  },
  "& .opening code": {
    marginRight: "var(--space-xs)",
    fontFamily: "var(--font-outlier)",
    fontSize: "var(--text-xs)",
    color: "var(--color-muted)",
  },
  "& .MuiTabs-root": { minHeight: 40 },
  "& .MuiTab-root": {
    minHeight: 40,
    minWidth: 0,
    paddingInline: 0,
    marginRight: 20,
  },
});

const Quiet = styled("p")({
  margin: 0,
  padding: "var(--space-sm) 0",
  fontSize: "var(--text-sm)",
  lineHeight: 1.55,
  color: "var(--color-ink-2)",
  "& strong": { color: "var(--color-ink)", fontWeight: 600 },
});

export interface ExplorerPanelProps {
  /** The position to show moves for. */
  fen: string;
  /**
   * Called when the owner picks a move row. Gets the move in SAN and in UCI
   * (for example "Nf3" and "g1f3"); the move is legal in `fen`.
   */
  onPlayMove?: (san: string, uci: string) => void;
  /** First tab. Default "masters". */
  defaultSource?: Source;
  /** Called with the UCI of the row under the pointer or focus, to draw an arrow. */
  onHoverMove?: (uci: string | undefined) => void;
  /** Accessible name of the region. Default "Opening explorer". */
  "aria-label"?: string;
}

/**
 * The compact explorer for a side panel: the opening name, a Masters and My
 * games toggle and the moves of the given position as rows. It owns no board:
 * the host passes the FEN and plays the move it gets back. It loads data
 * itself and draws loading, error, empty and out of book states.
 */
export function ExplorerPanel({
  fen,
  onPlayMove,
  defaultSource = "masters",
  onHoverMove,
  "aria-label": ariaLabel = "Opening explorer",
}: ExplorerPanelProps) {
  const [source, setSource] = useState<Source>(defaultSource);
  const opening = findOpening(fen);

  return (
    <Root aria-label={ariaLabel}>
      <Tabs
        value={source}
        onChange={(_, value: Source) => setSource(value)}
        aria-label="Source of games"
      >
        <Tab value="masters" label="Masters" />
        <Tab value="mine" label="My games" />
      </Tabs>
      {opening && (
        <p className="opening">
          <code>{opening.eco}</code>
          {opening.name}
        </p>
      )}
      <div style={{ marginTop: opening ? 0 : "var(--space-sm)" }}>
        <PositionMoves
          source={source}
          fen={fen}
          ply={plyOfFen(fen)}
          variant="panel"
          onPlay={(san, uci) => onPlayMove?.(san, uci)}
          onHover={onHoverMove}
          outOfBook={
            <Quiet>
              <strong>Out of the book.</strong> Fewer than five master games
              reached this position, so there is nothing to compare here.
            </Quiet>
          }
        />
      </div>
    </Root>
  );
}
