import { Box, Button } from "@mui/material";
import { useAtom } from "jotai";
import { useLayoutEffect, useRef } from "react";
import { KeyHint, MoveText } from "@/components/ui";
import { bestLinePreviewAtom } from "./previewState";

/**
 * Under the board while a best line is previewed: says in words that the
 * board is not the game, where in the line it is, and the way back.
 */
export default function PreviewBar({ compact = false }: { compact?: boolean }) {
  const [preview, setPreview] = useAtom(bestLinePreviewAtom);
  const ref = useRef<HTMLDivElement>(null);
  const shown = !!preview;
  // On phones the bar spans the page gutters (16 px each side), wider than the
  // board: measure where it sits and shift it, whatever the parent's layout.
  useLayoutEffect(() => {
    const el = ref.current;
    if (!compact || !el) return;
    const fit = () => {
      el.style.transform = "none";
      const width = document.documentElement.clientWidth - 32;
      el.style.width = `${width}px`;
      const left = el.getBoundingClientRect().left;
      el.style.transform = `translateX(${16 - left}px)`;
    };
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, [compact, shown]);
  if (!preview) return null;
  return (
    <Box
      ref={ref}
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
        ...(compact && { boxSizing: "border-box", maxWidth: "none" }),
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
