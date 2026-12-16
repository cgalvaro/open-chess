# Play: the ladder and games against bots

The screens on top of `src/lib/bots` (see `docs/BOTS.md`).

## Routes

- `/play` is the ladder (`src/sections/ladder/LadderPage.tsx`): the next opponent in a soft panel with your record against them, the colour of the next game and the one action, the play rating with its sparkline, the climb ahead and the beaten opponents. `?custom=open` opens the custom game dialog.
- `/play/game` is the game (`src/sections/play`). It reads what to start from the query, stores the session, then replaces the URL with `/play/game`, so a reload resumes:
  - `?bot=<id>` starts a ladder game (current bot) or a friendly game (beaten bot). A locked bot is refused.
  - `?custom=1&opponent=<botId|stockfish>&elo=<n>&color=white|black|random&fen=<fen>` starts a custom game.
  - No query resumes the stored game, or shows its result if it has ended.

## Kinds of game

- Ladder: a standalone game against the current bot. A win beats the bot and unlocks the next; a draw or a loss does not, and you play the same bot again. Counts for the record and the rating. No take back.
- Friendly: a beaten bot again. Recorded through `recordLadderGame`, so it counts for the rating and the record (wins, draws, losses) against that bot; the bot stays beaten.
- Custom: any reached bot, or Stockfish from 1020 (chess.com-like, UCI_Elo 1320), any colour and start position. Not rated, take back allowed, saved to Games.

Resign asks for confirmation. Draws by agreement are not offered; stalemate, insufficient material, threefold repetition and the fifty-move rule are detected.

## Storage

All through `src/lib/storage`:

- `playSession`, one mutable record with id `current`: the game in progress (`PlaySession` in `session.ts`), written after every move. A closed tab or a reload resumes it; the ladder offers "Resume" instead of a new game. Asking for another game while one is unfinished (and the owner has moved) shows a choice: resume, or resign it and start.
- At the end, `finalizeSession` (idempotent, the session uid is the key): the game goes to the games store with the session uid as its uid and full headers (`Event` "Open Chess ladder, Pip", `Round` the game number against that bot, for example "2" (games from the best-of-three era keep their old "Pip match 1" and "1.2"), names, ratings, result, termination); ladder and friendly games go through `recordLadderGame` with `id` and `gameUid` set to that uid; the day's `activity` record gets the kind `"play"` (same id scheme as puzzles and lessons, the local date).
- Rating seed (`src/sections/ladder/seed.ts`): with no play rating event, one `ratingEvents` record with the fixed id `play-seed` and source `"seed"` moves Glicko's 1500 to the start: the chess.com rating when the owner chooses it on the ladder (only then is chess.com asked), otherwise 800 at the first rated game. Deviation 250 (chess.com) or 300 (default), so the first games move it quickly. The seed is counted by `foldRatings` like any event, so `rating.games` includes it; use `ratedGameCount` for the number of games.

## Engines

`usePlayController.ts` creates the bot with `createOpponent` (the ladder bot, or a stand-in engine), loads it, and asks for a move on the bot's turn with the UCI history, the start FEN, `opponentElo` (the owner's rating) and a seed from the session uid and ply, so a reload replays the same choice. Moves are played through the board handle, so they animate. The thinking delay comes from the bot library. A Maia bot downloads its model once with progress; the owner can cancel and play Daro, or Stockfish from 1020, at the same Elo instead.

## Hooks for other screens

From `src/sections/ladder/hooks.ts`:

- `useNextLadderGame()`: `{ next: { bot, gameNumber, record, color, href, resume? }, complete, loading, error }`. `href` resumes the game in progress when there is one.
- `useLadderOverview()`: `{ beaten, total, complete, current: { bot, recordText, record }, rungs, loading, error }`.
- `useGameInProgress()`, `ladderGameHref(botId)`.

## Tests

`npx vitest run src/sections/play src/sections/ladder`: session replay, end detection, PGN headers, seeds, session builders, start positions, ladder labels, records and favourite openings.
