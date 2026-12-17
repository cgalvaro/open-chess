import { Box } from "@mui/material";
import { useAtomValue } from "jotai";
import { useEffect, useMemo, useRef } from "react";
import { Meta, MoveText } from "@/components/ui";
import { BlockHeader, BlockNote, BlockTitle } from "@/sections/analysis/ui";
import { gameAtom } from "./states";

/** The moves of the game as airy figurine rows, the newest in the green tint and in view. */
export default function PlayMoves({
  maxHeight = 340,
}: {
  maxHeight?: number | string;
}) {
  const game = useAtomValue(gameAtom);
  const history = game.history();
  const ref = useRef<HTMLDivElement>(null);
  // A game set up from a FEN may start with Black to move.
  const firstPly = useMemo(() => {
    const fen = game.getHeaders().FEN;
    if (!fen) return 0;
    const [, turn, , , , moveNumber] = fen.split(" ");
    return (Number(moveNumber || 1) - 1) * 2 + (turn === "b" ? 1 : 0);
  }, [game]);

  useEffect(() => {
    const el = ref.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [history.length]);

  const offset = firstPly % 2;
  const padded: (string | null)[] = [...Array(offset).fill(null), ...history];
  const rows = Array.from({ length: Math.ceil(padded.length / 2) }, (_, i) =>
    padded.slice(i * 2, i * 2 + 2)
  );
  const firstMoveNumber = Math.floor(firstPly / 2) + 1;
  const fullMoves = Math.ceil((history.length + offset) / 2);

  return (
    <Box component="section" aria-label="Moves" sx={{ minWidth: 0 }}>
      <BlockHeader>
        <BlockTitle>Moves</BlockTitle>
        {history.length > 0 && (
          <BlockNote>
            {fullMoves} {fullMoves === 1 ? "move" : "moves"}
          </BlockNote>
        )}
      </BlockHeader>
      {history.length > 0 ? (
        <Box
          ref={ref}
          role="table"
          aria-label="Moves"
          sx={{
            maxHeight,
            overflowY: "auto",
            scrollbarWidth: "thin",
            marginX: "calc(-1 * var(--space-2xs))",
            paddingX: "var(--space-2xs)",
          }}
        >
          {rows.map((row, i) => (
            <Box
              role="row"
              key={i}
              sx={{
                display: "grid",
                gridTemplateColumns: "2.25rem minmax(0, 1fr) minmax(0, 1fr)",
                columnGap: "var(--space-2xs)",
                alignItems: "center",
                minHeight: 34,
                fontSize: "var(--text-sm)",
              }}
            >
              <Box
                role="rowheader"
                component="span"
                sx={{
                  paddingRight: "var(--space-2xs)",
                  textAlign: "right",
                  fontSize: "var(--text-xs)",
                  fontVariantNumeric: "tabular-nums",
                  color: "var(--color-muted)",
                }}
              >
                {firstMoveNumber + i}
              </Box>
              {row.map((san, j) => {
                const index = i * 2 + j - offset;
                const isLast = index === history.length - 1;
                return (
                  <Box role="cell" key={j} sx={{ minWidth: 0 }}>
                    {san && (
                      <Box
                        component="span"
                        aria-current={isLast ? "step" : undefined}
                        sx={{
                          display: "flex",
                          alignItems: "center",
                          height: 32,
                          padding: "0 var(--space-sm)",
                          borderRadius: "var(--radius-sm)",
                          fontWeight: 500,
                          color: "var(--color-ink)",
                          ...(isLast && {
                            background: "var(--color-accent-soft)",
                            color: "var(--color-accent-soft-ink)",
                            fontWeight: 600,
                          }),
                        }}
                      >
                        <MoveText san={san} side={j === 0 ? "w" : "b"} />
                      </Box>
                    )}
                  </Box>
                );
              })}
              {row.length === 1 && <span role="cell" />}
            </Box>
          ))}
        </Box>
      ) : (
        <Meta style={{ paddingTop: "var(--space-2xs)", margin: 0 }}>
          No moves yet.
        </Meta>
      )}
    </Box>
  );
}

/**
 * The moves as one horizontal line, for phones: it sits right under the
 * board and keeps the newest move in view.
 */
export function PlayMovesStrip() {
  const game = useAtomValue(gameAtom);
  const history = game.history();
  const ref = useRef<HTMLDivElement>(null);
  const firstPly = useMemo(() => {
    const fen = game.getHeaders().FEN;
    if (!fen) return 0;
    const [, turn, , , , moveNumber] = fen.split(" ");
    return (Number(moveNumber || 1) - 1) * 2 + (turn === "b" ? 1 : 0);
  }, [game]);

  useEffect(() => {
    const el = ref.current;
    if (el) el.scrollLeft = el.scrollWidth;
  }, [history.length]);

  return (
    <Box
      ref={ref}
      component="section"
      aria-label="Moves"
      tabIndex={history.length > 0 ? 0 : undefined}
      sx={{
        display: "flex",
        alignItems: "center",
        gap: "var(--space-2xs)",
        minHeight: 44,
        overflowX: "auto",
        scrollbarWidth: "none",
        "&::-webkit-scrollbar": { display: "none" },
        whiteSpace: "nowrap",
        fontSize: "var(--text-sm)",
        "&:focus-visible": {
          outline: "2px solid var(--color-focus)",
          outlineOffset: 2,
          borderRadius: "var(--radius-sm)",
        },
      }}
    >
      {history.length === 0 ? (
        <Meta style={{ margin: 0 }}>No moves yet.</Meta>
      ) : (
        history.map((san, i) => {
          const ply = firstPly + i;
          const white = ply % 2 === 0;
          const isLast = i === history.length - 1;
          return (
            <Box
              component="span"
              key={i}
              aria-current={isLast ? "step" : undefined}
              sx={{
                display: "inline-flex",
                alignItems: "center",
                gap: "4px",
                flex: "none",
                padding: "4px var(--space-xs)",
                borderRadius: "var(--radius-sm)",
                fontWeight: isLast ? 600 : 500,
                color: isLast
                  ? "var(--color-accent-soft-ink)"
                  : "var(--color-ink)",
                background: isLast ? "var(--color-accent-soft)" : "none",
              }}
            >
              {(white || i === 0) && (
                <Box
                  component="span"
                  sx={{
                    color: "var(--color-muted)",
                    fontSize: "var(--text-xs)",
                    fontVariantNumeric: "tabular-nums",
                  }}
                >
                  {Math.floor(ply / 2) + 1}
                  {white ? "." : "…"}
                </Box>
              )}
              <MoveText san={san} side={white ? "w" : "b"} />
            </Box>
          );
        })
      )}
    </Box>
  );
}
