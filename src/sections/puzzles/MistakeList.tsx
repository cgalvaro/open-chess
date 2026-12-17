import { Box, Button } from "@mui/material";
import { useMemo, useState } from "react";
import {
  Card,
  MoveText,
  QualityBadge,
  RowItem,
  RowList,
  StatusChip,
} from "@/components/ui";
import type { MistakePuzzle, PuzzleAttempt } from "@/lib/puzzles";
import { formatGameDate, parsePgnDate } from "@/sections/games/gameSummary";

const SHOWN = 6;

export interface MistakeListProps {
  puzzles: MistakePuzzle[];
  attempts: PuzzleAttempt[];
  currentId?: string;
  onPlay: (puzzle: MistakePuzzle) => void;
}

/** The positions from the owner's games, newest game first. */
export function MistakeList({
  puzzles,
  attempts,
  currentId,
  onPlay,
}: MistakeListProps) {
  const [all, setAll] = useState(false);
  const last = useMemo(() => {
    const map = new Map<string, PuzzleAttempt>();
    for (const a of attempts) {
      const prev = map.get(a.puzzleId);
      if (!prev || prev.at < a.at) map.set(a.puzzleId, a);
    }
    return map;
  }, [attempts]);

  if (!puzzles.length) return null;
  const today = new Date();
  const shown = all ? puzzles : puzzles.slice(0, SHOWN);

  return (
    <section aria-labelledby="puzzle-mistakes-title">
      <Box
        component="h2"
        id="puzzle-mistakes-title"
        sx={{
          margin: "0 0 var(--space-sm)",
          fontFamily: "var(--font-display)",
          fontSize: "var(--text-lg)",
          fontWeight: "var(--title-weight)",
          letterSpacing: "var(--tracking-head)",
          color: "var(--color-ink)",
        }}
      >
        From your games
      </Box>
      <Card padding="sm">
        <RowList>
          {shown.map((p) => {
            const attempt = last.get(p.id);
            const moveNo = Math.floor(p.ply / 2) + 1;
            return (
              <RowItem
                key={p.id}
                current={p.id === currentId}
                onClick={() => onPlay(p)}
                aria-label={`Move ${moveNo} against ${p.opponent}, you played ${p.playedSan}`}
                leading={<QualityBadge quality={p.classification} size={22} />}
                title={
                  <>
                    Move {moveNo}, you played{" "}
                    <MoveText san={p.playedSan} side={p.ownerSide} />
                  </>
                }
                meta={`Against ${p.opponent}, ${formatGameDate(
                  parsePgnDate(p.date),
                  today
                )}`}
                trailing={
                  !attempt ? (
                    <StatusChip label="New" variant="accent" size="sm" />
                  ) : attempt.solved ? (
                    <StatusChip label="Solved" variant="ok" size="sm" />
                  ) : (
                    <StatusChip label="Missed" variant="danger" size="sm" />
                  )
                }
              />
            );
          })}
        </RowList>
      </Card>
      {puzzles.length > SHOWN && (
        <Button
          variant="text"
          size="small"
          onClick={() => setAll((v) => !v)}
          sx={{ marginTop: "var(--space-xs)" }}
        >
          {all ? "Show fewer" : `Show all ${puzzles.length}`}
        </Button>
      )}
    </section>
  );
}
