import { Box, Button } from "@mui/material";
import { useAtom } from "jotai";
import { KeyHint, MoveText } from "@/components/ui";
import { bestLinePreviewAtom } from "./previewState";

/**
 * Under the board while a best line is previewed: says in words that the
 * board is not the game, where in the line it is, and the way back.
 */
export default function PreviewBar({ compact = false }: { compact?: boolean }) {
  const [preview, setPreview] = useAtom(bestLinePreviewAtom);
  if (!preview) return null;
  return (
    <Box
      sx={{
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        gap: "var(--space-sm)",
        flexWrap: compact ? "nowrap" : "wrap",
        minHeight: compact ? 56 : 64,
        padding: "var(--space-xs) var(--space-sm)",
        borderRadius: "var(--radius-md)",
        background: "var(--color-paper-2)",
        // On phones the bar spans the card gutters, wider than the board.
        ...(compact && {
          width: "calc(100vw - 32px)",
          marginInline: "calc(50% - 50vw + 16px)",
        }),
      }}
    >
      <Box sx={{ minWidth: 0 }}>
        <Box sx={{ fontWeight: 600, color: "var(--color-ink)" }}>
          {preview.mode === "best" ? (
            "Preview: best move"
          ) : preview.mode === "why" && preview.played ? (
            <>
              After{" "}
              <MoveText san={preview.played.san} side={preview.played.side} />
              {preview.played.glyph || "?"}
              {preview.line.sans[1] ? (
                <>
                  , {preview.played.side === "w" ? "Black" : "White"} plays{" "}
                  <MoveText
                    san={preview.line.sans[1]}
                    side={preview.played.side === "w" ? "b" : "w"}
                  />
                </>
              ) : null}
            </>
          ) : (
            "Best line"
          )}
        </Box>
        <Box sx={{ fontSize: "var(--text-sm)", color: "var(--color-ink-2)" }}>
          {preview.mode !== "best" ? (
            <span role="status" aria-live="polite">
              Move {preview.step} of {preview.line.ucis.length}
              {compact ? "" : ". "}
            </span>
          ) : null}
          {compact ? "" : "Your game is unchanged."}
        </Box>
      </Box>
      <Button
        variant="contained"
        onClick={() => setPreview(undefined)}
        sx={{ minHeight: 44, flex: "none" }}
      >
        Back to game
        <KeyHint keys={["Esc"]} tone="onAccent" />
      </Button>
    </Box>
  );
}
