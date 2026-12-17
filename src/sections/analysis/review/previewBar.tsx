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
  const other = preview.played?.side === "w" ? "Black" : "White";
  return (
    <Box
      sx={{
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        gap: "var(--space-sm)",
        flexWrap: compact ? "nowrap" : "wrap",
        boxSizing: "border-box",
        height: compact ? "100%" : undefined,
        minHeight: compact ? 0 : 64,
        padding: compact
          ? "0 var(--space-xs) 0 var(--space-sm)"
          : "var(--space-xs) var(--space-sm)",
        borderRadius: "var(--radius-md)",
        background: "var(--color-paper-2)",
      }}
    >
      <Box sx={{ minWidth: 0, lineHeight: 1.25 }}>
        <Box
          sx={{
            fontWeight: 600,
            fontSize: compact ? "var(--text-sm)" : undefined,
            color: "var(--color-ink)",
            whiteSpace: compact ? "nowrap" : undefined,
            overflow: "hidden",
            textOverflow: "ellipsis",
          }}
        >
          {preview.mode === "best" ? (
            "Preview: best move"
          ) : preview.mode === "why" && preview.played ? (
            <>
              After{" "}
              <MoveText san={preview.played.san} side={preview.played.side} />
              {preview.played.glyph}
              {preview.line.sans[1] ? (
                <>
                  , {other} plays{" "}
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
        <Box
          sx={{
            fontSize: compact ? "var(--text-xs)" : "var(--text-sm)",
            color: "var(--color-ink-2)",
          }}
        >
          {preview.mode !== "best" ? (
            <span role="status" aria-live="polite">
              Move {preview.step} of {preview.line.ucis.length}
              {compact ? "" : ". "}
            </span>
          ) : null}
          {compact
            ? preview.mode === "best"
              ? "Your game is unchanged"
              : ""
            : "Your game is unchanged."}
        </Box>
      </Box>
      <Button
        variant="contained"
        onClick={() => setPreview(undefined)}
        aria-label="Back to game"
        sx={{ minHeight: 44, flex: "none" }}
      >
        {compact ? "Back" : "Back to game"}
        {!compact && <KeyHint keys={["Esc"]} tone="onAccent" />}
      </Button>
    </Box>
  );
}
