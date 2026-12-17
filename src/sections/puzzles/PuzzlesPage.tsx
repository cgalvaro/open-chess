import { Box, Button, CircularProgress, useMediaQuery } from "@mui/material";
import { styled } from "@mui/material/styles";
import { useRouter } from "next/router";
import { useCallback, useEffect, useMemo, useState } from "react";
import Board from "@/components/board";
import { Card, EmptyState, VisuallyHidden } from "@/components/ui";
import { stageHeight, WIDE_QUERY } from "@/sections/analysis/workspace";
import { Color } from "@/types/enums";
import {
  openingFamily,
  parsePuzzleQuery,
  puzzleLoader,
  puzzleQueryToParams,
  themeName,
  type PuzzleMode,
  type PuzzleQuery,
} from "@/lib/puzzles";
import { useMistakePuzzles, usePuzzleProgress } from "./hooks";
import { reviewQueue } from "./queue";
import { MistakeList } from "./MistakeList";
import { PuzzleEmpty } from "./PuzzleEmpty";
import { ReviewList } from "./ReviewList";
import { PuzzleActions, PuzzlePanel } from "./PuzzlePanel";
import { RatingChip, RatingPanel } from "./RatingPanel";
import { Filters, ModeTabs } from "./TrainingControls";
import { puzzleGameAtom } from "./states";
import { usePuzzlePlayer, type PuzzlePlayer } from "./usePuzzlePlayer";
import { usePuzzleKeys } from "./usePuzzleKeys";

const RegionTitle = styled("h2")({
  margin: "0 0 var(--space-md)",
  fontFamily: "var(--font-display)",
  fontSize: "var(--text-lg)",
  fontWeight: "var(--title-weight)",
  letterSpacing: "var(--tracking-head)",
  color: "var(--color-ink)",
});

const Note = styled("p")({
  margin: 0,
  fontSize: "var(--text-sm)",
  lineHeight: 1.55,
  color: "var(--color-ink-2)",
  maxWidth: "48ch",
});

const useThemeCounts = () => {
  const [counts, setCounts] = useState<Map<string, number>>();
  useEffect(() => {
    let active = true;
    puzzleLoader
      .loadIndex()
      .then((index) => {
        if (active)
          setCounts(new Map(index.themes.map((t) => [t.key, t.count])));
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);
  return counts;
};

function PuzzleBoard({
  player,
  compact,
}: {
  player: PuzzlePlayer;
  compact?: boolean;
}) {
  const color = player.userColor === "w" ? Color.White : Color.Black;
  return (
    <Board
      id="PuzzleBoard"
      ref={player.boardRef}
      gameAtom={puzzleGameAtom}
      canPlay={color}
      interactive={player.phase === "solving"}
      onMoveAttempt={player.onMoveAttempt}
      boardOrientation={color}
      arrows={player.arrows}
      squareMarks={player.squareMarks}
      hidePlayers
      fit={compact ? "width" : "contain"}
      compact={compact}
      ariaLabel={`Puzzle board, you play ${player.userColor === "w" ? "White" : "Black"}`}
    />
  );
}

function Loading({ label }: { label: string }) {
  return (
    <Box
      role="status"
      sx={{
        display: "flex",
        alignItems: "center",
        gap: "var(--space-sm)",
        color: "var(--color-muted)",
        fontSize: "var(--text-sm)",
        minHeight: 112,
      }}
    >
      <CircularProgress size={18} />
      {label}
    </Box>
  );
}

const modeNote = (
  query: PuzzleQuery,
  due: number,
  mistakes: number,
  games: number
) => {
  if (query.mode === "review")
    return due
      ? `${due} missed ${due === 1 ? "puzzle is" : "puzzles are"} due. Each comes back after 1, 3, 7 and 16 days while you keep solving it.`
      : "Missed puzzles come back here after 1, 3, 7 and 16 days.";
  return games
    ? `${mistakes} ${mistakes === 1 ? "position" : "positions"} from ${games} reviewed ${
        games === 1 ? "game" : "games"
      }, where you made a mistake or a blunder. They are not rated.`
    : "Mistakes from your reviewed games become puzzles here.";
};

/** /puzzles: the board, the status and the choice of what to train. */
export default function PuzzlesWorkspace() {
  const router = useRouter();
  const wide = useMediaQuery(WIDE_QUERY, { noSsr: true });
  const query = useMemo(
    () => parsePuzzleQuery(router.isReady ? router.query : {}),
    [router.isReady, router.query]
  );
  const progress = usePuzzleProgress();
  const mistakes = useMistakePuzzles();
  const themeCounts = useThemeCounts();
  // Only cards that resolve to a puzzle count (a mine card whose game is gone
  // or whose side is unknown cannot be shown).
  const queue = useMemo(
    () => reviewQueue(progress.cards, mistakes.puzzles, new Date()),
    // progress changes every minute with its clock, so this follows it.
    [progress, mistakes.puzzles]
  );

  const player = usePuzzlePlayer({
    query,
    rating: Math.round(progress.rating.rating),
    ratingReady: router.isReady && !progress.loading,
    mistakes: mistakes.puzzles,
    mistakesReady: !mistakes.loading,
  });
  usePuzzleKeys(player);

  const setQuery = useCallback(
    (next: Partial<PuzzleQuery>) => {
      const merged = { ...query, ...next };
      void router.replace(
        { pathname: router.pathname, query: puzzleQueryToParams(merged) },
        undefined,
        { shallow: true, scroll: false }
      );
    },
    [query, router]
  );
  const setMode = (mode: PuzzleMode) => setQuery({ mode });
  const clearFilters = () =>
    setQuery({ theme: undefined, opening: undefined, level: "normal" });

  const newMistakes = mistakes.puzzles.filter(
    (m) => !progress.attempted.has(m.id)
  ).length;
  // The change is known as soon as a miss is recorded, so the chip shows it
  // then instead of changing the number without a word.
  const lastDelta = player.outcome?.recorded?.delta;
  const missPending =
    player.phase !== "done" && !!player.outcome && !player.outcome.solved;

  const filtered = !!(query.theme || query.opening || query.level !== "normal");
  const filterSummary = [
    query.theme && themeName(query.theme),
    openingFamily(query.opening)?.name,
  ]
    .filter(Boolean)
    .join(" in the ");

  const tabs = (
    <ModeTabs
      mode={query.mode}
      due={progress.loading || mistakes.loading ? undefined : queue.due.length}
      mine={mistakes.loading ? undefined : newMistakes}
      onChange={setMode}
    />
  );

  const empty = (
    <PuzzleEmpty
      query={query}
      progress={queue}
      mistakes={mistakes}
      onMode={setMode}
      onClearFilters={clearFilters}
      compact={!wide}
    />
  );

  const error = (
    <EmptyState
      title="Puzzles could not load"
      description={`${player.error ?? "The puzzle files did not arrive."} Check the connection the first time; after that puzzles work offline.`}
      actions={
        <Button variant="contained" onClick={player.retry}>
          Try again
        </Button>
      }
    />
  );

  const status =
    player.status === "ready" ? (
      <PuzzlePanel player={player} compact={!wide} />
    ) : player.status === "loading" ? (
      <Loading
        label={
          query.mode === "mine" ? "Finding your mistakes" : "Choosing a puzzle"
        }
      />
    ) : null;

  const training =
    query.mode === "mixed" ? (
      <Card as="section" aria-labelledby="puzzle-train-title" padding="md">
        <Box
          sx={{
            display: "flex",
            alignItems: "baseline",
            justifyContent: "space-between",
            gap: "var(--space-md)",
          }}
        >
          <RegionTitle id="puzzle-train-title">What to train</RegionTitle>
          {filtered && (
            <Button variant="text" size="small" onClick={clearFilters}>
              Clear
            </Button>
          )}
        </Box>
        <Note sx={{ marginBottom: "var(--space-md)" }}>
          {filterSummary
            ? `${filterSummary} puzzles near your rating.`
            : "A mix of themes near your rating. Pick a theme or an opening to focus."}
        </Note>
        <Filters query={query} onChange={setQuery} themeCounts={themeCounts} />
      </Card>
    ) : (
      <Box sx={{ display: "grid", gap: "var(--space-lg)" }}>
        <section aria-label="About this queue">
          <Note>
            {modeNote(
              query,
              queue.due.length,
              mistakes.puzzles.length,
              mistakes.ownedReviewedGames
            )}
          </Note>
        </section>
        {query.mode === "review" && (
          <ReviewList
            cards={queue.cards}
            mistakes={mistakes.puzzles}
            currentId={player.puzzle?.id}
          />
        )}
        {query.mode === "mine" && (
          <MistakeList
            puzzles={mistakes.puzzles}
            attempts={progress.attempts}
            currentId={player.puzzle?.id}
            onPlay={(p) => player.play(p)}
          />
        )}
      </Box>
    );

  const showBoard =
    player.status === "ready" ||
    (player.status === "loading" && !!player.puzzle);

  if (!wide) {
    return (
      <Box
        sx={{
          display: "grid",
          gap: "var(--space-md)",
          paddingBottom: "var(--space-xl)",
        }}
      >
        <VisuallyHidden as="h1">Puzzles</VisuallyHidden>
        {tabs}
        {player.status !== "empty" && player.status !== "error" && (
          <RatingChip
            progress={progress}
            lastDelta={lastDelta}
            missPending={missPending}
          />
        )}
        {player.status === "empty" ? (
          empty
        ) : player.status === "error" ? (
          error
        ) : (
          <Box
            sx={{
              // Full width and the same size in every state: the result
              // card is made smaller instead (see PuzzlePanel).
              width: "100%",
              // A tablet in portrait: the board stops at 560 px so the
              // result card and the dock fit under it.
              maxWidth: 560,
              marginX: "auto",
            }}
          >
            <PuzzleBoard player={player} compact />
          </Box>
        )}
        {status}
        <RatingPanel progress={progress} lastDelta={lastDelta} compact />
        {training}
        {player.status === "ready" && (
          <PuzzleActions player={player} showKeys={false} docked />
        )}
      </Box>
    );
  }

  return (
    <Box
      sx={{
        display: "grid",
        // The board stops at 720 px so the panel gets the rest of the room.
        gridTemplateColumns: "minmax(0, 720px) minmax(340px, 480px)",
        justifyContent: "center",
        columnGap: { md: "var(--space-xl)", lg: "var(--space-2xl)" },
        ...stageHeight,
        minHeight: 560,
      }}
    >
      <Box
        sx={{
          minWidth: 0,
          minHeight: 0,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        {player.status === "empty" ? (
          empty
        ) : player.status === "error" ? (
          error
        ) : (
          <Box
            sx={{ width: "100%", height: "100%", opacity: showBoard ? 1 : 0.6 }}
          >
            <PuzzleBoard player={player} />
          </Box>
        )}
      </Box>
      <Box
        component="aside"
        aria-label="Puzzle panel"
        sx={{
          minWidth: 0,
          minHeight: 0,
          overflowY: "auto",
          scrollbarWidth: "thin",
          display: "flex",
          flexDirection: "column",
          gap: "var(--space-xl)",
          paddingRight: "var(--space-3xs)",
        }}
      >
        <VisuallyHidden as="h1">Puzzles</VisuallyHidden>
        {tabs}
        <Box sx={{ display: "grid", gap: "var(--space-md)" }}>
          {status}
          {player.status === "ready" && <PuzzleActions player={player} />}
        </Box>
        {/* Filters first while choosing, so the key controls fit a
            laptop screen; the queue lists stay under the rating. */}
        {query.mode === "mixed" && training}
        <RatingPanel progress={progress} lastDelta={lastDelta} />
        {query.mode !== "mixed" && training}
      </Box>
    </Box>
  );
}
