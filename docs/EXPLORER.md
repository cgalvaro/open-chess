# Explorer

The moves database at `/explorer`. It answers two questions for any position: what did strong players play here, and what did I play here.

## Sources

- Masters: `public/explorer`, read through `src/lib/explorer` (`explorer.lookup(fen)`). 259,401 games between players rated 2200 to 2900, Lichess broadcasts 2020 to 2026, first 30 plies, positions reached by at least 5 games. Positions are keyed by transposition, so a count can be higher than the count of the move that led there.
- My games: built in the browser from the games store with `loadUserExplorer`, rebuilt when games change. Results are from the owner's side. A game counts only when the owner's side and the result are known (names "You" and "Me", plus the saved chess.com and Lichess usernames).
- Opening names: `findOpening` and `findLastOpening` from `src/lib/openings`. The searchable list loads `public/openings/lines.json` on first use of the search field.

## The page

- The path of moves is the state. It lives in the address bar as `?moves=e4,e5,Nf3` (bare SAN, comma separated). Move numbers, spaces and check marks are accepted when reading, so `?moves=1.e4 e5 2.Nf3` also works. An illegal move cuts the line before it and says so.
- Link to a line from anywhere with `explorerHref(sans)` from `@/lib/explorer`.
- Keys: left arrow goes back, right arrow plays the most common move of the tab on screen. Both are ignored in text fields and dialogs.
- Out of the book: the page says so, counts how many moves back the last known position was, offers to go back there, and offers the analysis board. Analyze hands the path to the analysis atoms (`src/sections/analysis/states`) and navigates.

## ExplorerPanel

```tsx
import { ExplorerPanel } from "@/sections/explorer";

<ExplorerPanel
  fen={fen}
  onPlayMove={(san, uci) => play(san)}
  onHoverMove={(uci) => setArrow(uci)} // optional
/>
```

It is self-contained: it loads its own data, has a Masters and My games toggle, and draws loading, error, empty and out of book states. The moves list is a size container, so in a side panel under about 520 px it keeps move, games and results; with room it adds average rating and last played. It owns no board.

## Files

- `src/lib/explorer/path.ts`: pure path helpers (`parseMovesParam`, `formatMovesParam`, `explorerHref`, `replayPath`, `pgnFromPath`, `plyOfFen`, `movesBackToKnown`).
- `src/lib/openings/search.ts`: `searchOpenings`, ranked and deduplicated.
- `src/sections/explorer`: `ExplorerPage`, `ExplorerPanel`, `PositionMoves` (one source, all states), `MovesList` (rows), `ResultBar`, `OpeningSearch`, `hooks`.
- `UserExplorerMove.userGames` counts the games where the owner played the move; the "You play this" tag goes to the move with the most.

## Limits

- Master data stops at ply 30, so most lines leave the book by move 12 to 15.
- A result bar part under 13 percent (17 percent in rows) has no figure inside it; the full split is in the hover text, the accessible name and, for the position summary, written out under the bar.
