# Coach

`/coach` reads the owner's reviewed games and says which errors repeat. Pure logic is in `src/lib/insights` (tested), background review in `src/lib/autoReview`, the interface in `src/sections/coach`. Nothing leaves the device and nothing is stored: the profile is computed from the saved games and their reviews each time, with the facts of each game cached in memory.

## From a game to a sentence

1. `buildGameFacts` (`facts.ts`) walks one reviewed game. For every move of the owner it knows the phase, the share of the clock left (from `[%clk]` comments) and, for moves the review marked as an error, the winning chances lost.
2. `explainMistake` (`reason.ts`) says why the move was an error, from the position and the engine's two lines: what the opponent's reply wins, what the best move would have won, a mate, a fork, a pin, a free piece. Material is followed for eight plies and only counted where no capture is under way. When no reason can be proved it says so ("No piece is lost by force"), it never guesses. The same sentence appears under the verdict in the game review.
3. `buildProfile` (`profile.ts`) adds the games up: reasons fold into habits (`HABIT_OF`), habits are ranked by the winning chances they cost, and a habit is only named from `MIN_ERRORS` (3) cases. It also gives the phase, the clock, the squares, the openings played at least twice, the trend of accuracy, and the games that slipped from winning chances of `WINNING` (85%) or more.

The page uses the last fifty reviewed games. Every example links to `/analysis?gameId=&ply=`.

## Reviewing in the background

Games need a review before the coach can use them. `reviewer` (`src/sections/coach/backgroundReview.ts`) works through the games without one: depth 12, two lines, one or two workers. It starts from a button on the page, or on its own when the owner turns on "Review new games on their own" (`auto-review`, off by default). It pauses while the owner is on the analysis board or in a game, and a lock (`navigator.locks`) keeps it to one tab. After three failures in a row it stops and says so.

## Where else it shows

- Home has a Coach region with the most expensive habit and its latest example.
- `gamesToReview` in `src/sections/coach/data.ts` decides which games are the owner's: by the usernames in Settings, or games played here.
