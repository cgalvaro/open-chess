import { Box } from "@mui/material";
import {
  Card,
  MoveText,
  RowItem,
  RowList,
  StatusChip,
  UiIcon,
} from "@/components/ui";
import {
  dueLabel,
  isDue,
  PUZZLE_SRS_INTERVALS_DAYS,
  type MistakePuzzle,
  type PuzzleCard,
} from "@/lib/puzzles";

const SHOWN = 6;

export interface ReviewListProps {
  cards: PuzzleCard[];
  mistakes: MistakePuzzle[];
  currentId?: string;
}

const Leading = ({ mine }: { mine: boolean }) => (
  <Box
    aria-hidden
    sx={{
      display: "grid",
      placeItems: "center",
      width: 32,
      height: 32,
      borderRadius: "var(--radius-control)",
      background: "var(--color-paper-2)",
      color: "var(--color-ink-2)",
    }}
  >
    <UiIcon name={mine ? "games" : "puzzle"} size={16} />
  </Box>
);

/** Missed puzzles waiting in the retry queue, the soonest first. */
export function ReviewList({ cards, mistakes, currentId }: ReviewListProps) {
  const now = new Date();
  const waiting = cards
    .filter((c) => !c.retired)
    .sort((a, b) => a.due.localeCompare(b.due));
  if (!waiting.length) return null;
  const steps = PUZZLE_SRS_INTERVALS_DAYS.length;

  return (
    <section aria-labelledby="puzzle-queue-title">
      <Box
        component="h2"
        id="puzzle-queue-title"
        sx={{
          margin: "0 0 var(--space-sm)",
          fontFamily: "var(--font-display)",
          fontSize: "var(--text-lg)",
          fontWeight: "var(--title-weight)",
          letterSpacing: "var(--tracking-head)",
          color: "var(--color-ink)",
        }}
      >
        In the queue
      </Box>
      <Card padding="sm">
        <RowList>
          {waiting.slice(0, SHOWN).map((card) => {
            const mine = mistakes.find((m) => m.id === card.puzzleId);
            const due = isDue(card, now);
            return (
              <RowItem
                key={card.puzzleId}
                current={card.puzzleId === currentId}
                leading={<Leading mine={card.source === "mine"} />}
                title={
                  mine ? (
                    <>
                      Your{" "}
                      <MoveText san={mine.playedSan} side={mine.ownerSide} />{" "}
                      against {mine.opponent}
                    </>
                  ) : card.rating && card.rating > 0 ? (
                    `Puzzle rated ${card.rating}`
                  ) : (
                    "Puzzle"
                  )
                }
                meta={`Missed ${card.lapses} ${
                  card.lapses === 1 ? "time" : "times"
                }, step ${card.box} of ${steps}`}
                trailing={
                  <StatusChip
                    label={
                      due
                        ? "Due now"
                        : `Due ${dueLabel(new Date(card.due), now)}`
                    }
                    variant={due ? "accent" : "neutral"}
                    size="sm"
                  />
                }
              />
            );
          })}
        </RowList>
      </Card>
      {waiting.length > SHOWN && (
        <Box
          component="p"
          sx={{
            margin: "var(--space-xs) 0 0",
            fontSize: "var(--text-sm)",
            color: "var(--color-muted)",
          }}
        >
          And {waiting.length - SHOWN} more.
        </Box>
      )}
    </section>
  );
}
