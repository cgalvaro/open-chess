import { Box, Button } from "@mui/material";
import { useAtomValue } from "jotai";
import { useMemo } from "react";
import { Card, QualityBadge } from "@/components/ui";
import { usePlayersData } from "@/hooks/usePlayersData";
import { Color, MoveClassification } from "@/types/enums";
import { gameAtom, gameEvalAtom } from "../states";
import { moveCounts, playedLikeText } from "./playedLike";
import { isErrorClassification } from "../reviewText";
import { useJumpToClassification } from "./useJumpToClassification";

const ERRORS = [
  MoveClassification.Inaccuracy,
  MoveClassification.Mistake,
  MoveClassification.Blunder,
];

const QUALITIES = [
  ["inaccuracy", "inaccuracy", "inaccuracies"],
  ["mistake", "mistake", "mistakes"],
  ["blunder", "blunder", "blunders"],
] as const;

/**
 * Phones, right after a review: both players' accuracy, the rating they
 * played like, the count of each error as glyph badges, and the way into the
 * first mistake. It stands in for the verdict until the user steps to a move.
 */
export default function ReviewDoneCard() {
  const gameEval = useAtomValue(gameEvalAtom);
  const { white, black } = usePlayersData(gameAtom);
  const { jump, goToIndex, findNext } = useJumpToClassification();

  const counts = useMemo(() => {
    const empty = { inaccuracy: 0, mistake: 0, blunder: 0 };
    const result = { [Color.White]: { ...empty }, [Color.Black]: { ...empty } };
    gameEval?.positions.forEach((p, idx) => {
      if (idx === 0 || !isErrorClassification(p.moveClassification)) return;
      const side = idx % 2 === 1 ? Color.White : Color.Black;
      result[side][
        p.moveClassification as "inaccuracy" | "mistake" | "blunder"
      ] += 1;
    });
    return result;
  }, [gameEval]);

  if (!gameEval) return null;
  const hasError = findNext(ERRORS) > 0;

  const mc = moveCounts(gameEval.positions.length);
  const rows = [
    {
      color: Color.White,
      name: white.name,
      acc: gameEval.accuracy.white,
      elo: gameEval.estimatedElo?.white,
      moves: mc.white,
    },
    {
      color: Color.Black,
      name: black.name,
      acc: gameEval.accuracy.black,
      elo: gameEval.estimatedElo?.black,
      moves: mc.black,
    },
  ];

  return (
    <Box component="section" aria-label="Review done" sx={{ minWidth: 0 }}>
      <Card padding="none" style={{ padding: "2px var(--space-md)" }}>
        <Box component="ul" sx={{ listStyle: "none", margin: 0, padding: 0 }}>
          {rows.map(({ color, name, acc, elo, moves }, i) => (
            <Box
              component="li"
              key={color}
              sx={{
                display: "grid",
                gridTemplateColumns: "minmax(0, 1fr) auto",
                alignItems: "center",
                columnGap: "var(--space-md)",
                minHeight: 52,
                ...(i > 0 && { borderTop: "1px solid var(--color-rule-2)" }),
              }}
            >
              <Box sx={{ minWidth: 0, lineHeight: 1.3 }}>
                <Box
                  sx={{
                    fontSize: "var(--text-sm)",
                    fontWeight: 600,
                    color: "var(--color-ink)",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    whiteSpace: "nowrap",
                  }}
                >
                  {name}
                </Box>
                <Box
                  sx={{
                    fontSize: "var(--text-xs)",
                    color: "var(--color-muted)",
                    fontVariantNumeric: "tabular-nums",
                  }}
                >
                  {playedLikeText(moves, elo)}
                </Box>
                <Box
                  sx={{
                    display: "flex",
                    gap: "var(--space-sm)",
                    marginTop: "2px",
                  }}
                >
                  {QUALITIES.map(([q, one, many]) => {
                    const n = counts[color][q];
                    return (
                      <Box
                        key={q}
                        role="img"
                        aria-label={`${n} ${n === 1 ? one : many}`}
                        sx={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "4px",
                          fontSize: "var(--text-sm)",
                          fontWeight: n ? 700 : 500,
                          fontVariantNumeric: "tabular-nums",
                          color: n
                            ? `var(--q-text-${q})`
                            : "var(--color-muted)",
                          opacity: n ? 1 : 0.6,
                        }}
                      >
                        <QualityBadge quality={q} size={16} />
                        <span aria-hidden>{n}</span>
                      </Box>
                    );
                  })}
                </Box>
              </Box>
              <Box sx={{ textAlign: "end", lineHeight: 1.1 }}>
                <Box
                  aria-label={`${name} accuracy ${Math.round(acc)} out of 100`}
                  role="img"
                  sx={{
                    fontFamily: "var(--font-display)",
                    fontWeight: "var(--figure-weight)",
                    fontSize: "var(--text-xl)",
                    letterSpacing: "var(--tracking-display)",
                    fontVariantNumeric: "tabular-nums lining-nums",
                    color: "var(--color-ink)",
                  }}
                >
                  {Math.round(acc)}
                </Box>
                <Box
                  aria-hidden
                  sx={{
                    fontSize: "var(--text-xs)",
                    color: "var(--color-muted)",
                  }}
                >
                  accuracy
                </Box>
              </Box>
            </Box>
          ))}
        </Box>
      </Card>
      <Button
        variant="contained"
        fullWidth
        onClick={() => (hasError ? jump(ERRORS) : goToIndex(1))}
        aria-keyshortcuts={hasError ? "N" : undefined}
        sx={{ marginTop: "var(--space-sm)", minHeight: 44 }}
      >
        {hasError ? "Go to first mistake" : "Step through the game"}
      </Button>
    </Box>
  );
}
