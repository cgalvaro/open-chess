# Puzzles

The tactics trainer at `/puzzles`. Pure logic lives in `src/lib/puzzles` (tested with vitest), the screen in `src/sections/puzzles`, the route in `src/pages/puzzles.tsx`.

## Data

- 50,000 Lichess puzzles in `public/puzzles`, 18 rating bands of 100 points from 600 to 2399, plus `index.json` with theme and opening counts. Loaded through `assetPath()`.
- A new puzzle loads only the band of the target rating and one band on each side (about 900 KB). Rare filters widen the search one band at a time.
- Puzzles already tried never come back as new puzzles; missed ones come back through the retry queue.

## Modes and the URL

- `/puzzles`: new puzzles near the owner's rating.
- `/puzzles?mode=review`: missed puzzles that are due.
- `/puzzles?mode=mine`: positions from the owner's reviewed games.
- Filters for new puzzles: `theme` (a Lichess theme key, such as `fork` or `mateIn2`), `opening` (a family key from `catalog.ts`, such as `italian`), `level` (`easier` is 200 below the rating, `harder` 200 above). Defaults are left out, so `/puzzles?theme=fork&level=easier` can be bookmarked.

## Playing a puzzle

- The board shows the position before the opponent's move, animates that move, then waits for the owner.
- A wrong move is rejected (the piece goes back), marked on the board and counted as a miss; the owner can keep trying or show the solution.
- Right moves are followed by the opponent's reply. Any move that mates on the last move is accepted. For puzzles from the owner's games, engine lines that keep about the same winning chances are accepted too.
- Keys: H hint (first the piece, then the move), S solution, Enter or Space next puzzle, left and right arrows step through the solution afterwards.
- A hint or a shown solution counts as a miss, like Lichess.

## Rating

- Glicko-2 from `src/lib/rating`, starting at 1000 with deviation 350, so early results move it a lot (often 100 to 200 points) and then settle.
- Only the first attempt at a Lichess puzzle is rated, against the puzzle's rating with deviation 80. Reviews and puzzles from the owner's games are not rated.
- Always read the puzzle rating through the replay (`puzzleRating()`, `replayPuzzleRating()`, `usePuzzleProgress()`) and write events with `puzzleRatingEvent()`, never `foldRatings(events, "puzzle")`; see docs/STORAGE.md, Puzzle rating.

## Storage

All through `src/lib/storage`, so export, import and sync work:

- `puzzleAttempts`: one immutable record per attempt, written when the result is known (clean solve, or first wrong move, hint or shown solution). Data `PuzzleAttempt`.
- `ratingEvents`: one record per rated attempt, kind `"puzzle"`, source `"puzzles"`, ref the puzzle id.
- `srsCards`: one card per missed puzzle, id `puzzle:<puzzleId>`, latest wins. Kind `"puzzle"` keeps it apart from lesson cards in the same collection.
- `activity`: the day record, id `YYYY-MM-DD`. A write keeps every field it finds and adds `"puzzles"` to `kinds`; counts are recomputed from `puzzleAttempts`.

## Retry queue

- A miss creates or resets a card due the next day at local midnight.
- Each clean solve of a due card moves it to the next interval: 1, 3, 7, then 16 days. After the 16-day step it retires.
- A miss on a review sends the card back to the first step.

## My mistakes

`extractMistakePuzzles()` in `src/lib/puzzles/mistakes.ts` turns reviewed saved games into puzzles:

- The owner's side comes from the player names ("You", or the chess.com and Lichess usernames saved in Settings).
- A position qualifies when the owner's move is classified as a mistake or blunder, the engine's best move differs, and the best move keeps at least 10 more points of winning chances (out of 100).
- The puzzle starts one move earlier so the opponent's move is animated. The solution is the engine's best move; its stored continuation (up to 6 plies) is shown in the solution line.
- The id comes from the position and the best move, so the same position from two games is one puzzle.

## For Home

From `@/sections/puzzles`:

- `usePuzzleDueCount()`: missed puzzles due now.
- `usePuzzlesToday()`: `{ attempted, solved }` today.
- `usePuzzleRatingSummary()`: rating, provisional flag, rated count, history for a sparkline, change over 30 days.
- `useRecommendedPuzzleSession()`: `{ label, detail, count, href, kind }`: due reviews first, then new positions from the owner's games, then new puzzles up to a daily goal of 10.

Each returns `{ status: "loading" }`, `{ status: "error", error }` or `{ status: "ready", data }`.

## Not done yet

- Open in analysis works for puzzles from the owner's games (`/analysis?gameId=`). Analysis has no way to open a bare position, so Lichess puzzles offer Copy position (FEN) instead. A `?fen=` (and `orientation`) query parameter on `/analysis` would let them open there.
