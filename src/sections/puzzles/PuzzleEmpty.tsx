import { Button } from "@mui/material";
import Link from "next/link";
import { EmptyState, Illustration, MiniBoard } from "@/components/ui";
import { dueLabel, type PuzzleQuery } from "@/lib/puzzles";
import type { MistakeSource } from "./hooks";
import { triedAllText, type ReviewQueue } from "./queue";

// A back rank mate: the classic first pattern to learn.
const BACK_RANK = "6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1";
const FORK = "r3k3/8/8/3N4/8/8/8/4K3 w - - 0 1";

const waitingText = (n: number) =>
  n === 1 ? "1 missed puzzle is waiting." : `${n} missed puzzles are waiting.`;

export interface PuzzleEmptyProps {
  query: PuzzleQuery;
  /** The playable retry queue (see ./queue). */
  progress: ReviewQueue;
  mistakes: MistakeSource;
  onMode: (mode: PuzzleQuery["mode"]) => void;
  onClearFilters: () => void;
  compact?: boolean;
}

/** What to show when the chosen mode has nothing to solve. */
export function PuzzleEmpty({
  query,
  progress,
  mistakes,
  onMode,
  onClearFilters,
  compact,
}: PuzzleEmptyProps) {
  const size = compact ? "card" : "page";
  const board = (
    fen: string,
    from: string,
    to: string,
    label: string,
    art: "learn" | "allDone" = "learn"
  ) =>
    compact ? (
      <Illustration name={art} size={120} />
    ) : (
      <MiniBoard
        fen={fen}
        size={240}
        arrows={[{ from, to }]}
        coordinates={false}
        label={label}
      />
    );

  if (query.mode === "review") {
    const next = progress.nextDue;
    return (
      <EmptyState
        size={size}
        visualAbove={compact}
        illustration={board(BACK_RANK, "d1", "d8", "A back rank mate: Rd8")}
        title="Nothing to review right now"
        description={
          progress.cards.length === 0
            ? "Puzzles you miss come back here on a schedule: the next day, then after 3, 7 and 16 days, until they stick."
            : next
              ? `${waitingText(progress.cards.filter((c) => !c.retired).length)} The next one is due ${dueLabel(next, new Date())}.`
              : "Every puzzle you missed has stuck. Nicely done."
        }
        actions={
          <Button variant="contained" onClick={() => onMode("mixed")}>
            Solve new puzzles
          </Button>
        }
      />
    );
  }

  if (query.mode === "mine") {
    if (mistakes.reviewedGames === 0) {
      return (
        <EmptyState
          size={size}
          visualAbove={compact}
          illustration={board(FORK, "d5", "c7", "A knight fork on c7")}
          title="No reviewed games yet"
          description="Review a saved game in Analysis and every mistake or blunder you made there becomes a puzzle here, with the engine's better move as the answer."
          items={[
            "Add a game from chess.com, Lichess or a PGN on the Games page.",
            "Open it in Analysis and run the review.",
            "Come back: your mistakes wait here as puzzles.",
          ]}
          actions={
            <Button variant="contained" component={Link} href="/games">
              Go to your games
            </Button>
          }
        />
      );
    }
    if (mistakes.ownedReviewedGames === 0) {
      return (
        <EmptyState
          size={size}
          title="Which side were you?"
          description={`${mistakes.reviewedGames} reviewed ${
            mistakes.reviewedGames === 1 ? "game" : "games"
          }, but none shows your name. Add your chess.com or Lichess username in Settings, or play against the bots here, so your own moves can be found.`}
          actions={
            <Button variant="contained" component={Link} href="/settings">
              Open settings
            </Button>
          }
        />
      );
    }
    const total = mistakes.puzzles.length;
    return (
      <EmptyState
        size={size}
        visualAbove={compact}
        illustration={board(
          BACK_RANK,
          "d1",
          "d8",
          "A back rank mate: Rd8",
          "allDone"
        )}
        title={total === 0 ? "No mistakes found" : "All caught up"}
        description={
          total === 0
            ? `None of your ${mistakes.ownedReviewedGames} reviewed games has a mistake or blunder with a clearly better move. Review more games to find some.`
            : triedAllText(total)
        }
        actions={
          <Button
            variant="contained"
            onClick={() => onMode(total === 0 ? "mixed" : "review")}
          >
            {total === 0 ? "Solve new puzzles" : "Go to review"}
          </Button>
        }
      />
    );
  }

  return (
    <EmptyState
      size={size}
      title="No puzzle matches these filters"
      description="Every puzzle with this theme and opening near your level has been tried, or the pair is too rare. Try another theme or clear the filters."
      actions={
        <Button variant="contained" onClick={onClearFilters}>
          Clear filters
        </Button>
      }
    />
  );
}
