# UI polish log

Running log of the interface work on Open Chess: what changed, why, who reviewed it, what was rejected. Newest first. The scheduled continuation (every 5 hours, 01:35/06:35/11:35/16:35/21:35 Madrid) reads this file before each run and appends to it.

## How each change is judged

1. Screenshots before the change: 390x844 (2x) and 1440x900, light and dark, with realistic seeded data and with an empty new-user state.
2. The change, then the same screenshots after.
3. An independent reviewer (a separate agent that sees only the screenshots, `design.md` and the goal) says whether it is clearer, more usable and better looking, and lists what is broken, cramped, truncated, low contrast, misaligned or confusing.
4. Ship only if it is clearly better and nothing regressed; otherwise revert and note why here. The main flow of each changed screen is checked in the browser, not only its looks.
5. UI only in these runs: no changes to data, storage, sync, ratings, engines or rules. Bugs found elsewhere go to "Bugs found".

## Status

| Area | State |
|---|---|
| Design system (phase 1) | Done, `8bfb87b` |
| Home | Done (phase 2, first pass), see log 00:30 |
| Play / ladder, in-game panel, end card | Done (phase 2, first pass), see log 00:30 |
| Puzzles | To do |
| Games | To do |
| Learn | To do |
| Analysis / review panels | To do |
| Settings | To do |
| Desktop sidebar and toolbars check | To do |
| Usability passes | To do |

## Log

### 2026-12-17 00:30 UTC: Home and Play redesigned (phase 2)
- Home: hero card with illustration for the next step (one primary action per phone screen; the docked Play bar shows only when the hero has no action), Puzzles card (rating with "?" while provisional and an explanation, today's progress, streak), rating tiles in a 2-column grid (chess.com Rapid only when linked), Today's plan with chevrons and clear status, recent games with result badges and accuracy (opening wraps, no ellipsis), ladder and streak cards; key moment hidden when empty. Phone order: hero, plan, puzzles, ratings, games, ladder, streak. Desktop: balanced two columns.
- Play: next-opponent hero with illustration, record badges and colour on one line, opening on a chip, "How to beat" collapsible on phones; Play/Custom docked on phones; rating, opponents beaten and ladder-games tiles in a 2-column grid; ladder weakest first with the current row highlighted, quiet "Play friendly" on locked rows. In game: no duplicate opponent header; Resign is a red outlined button. End: the centred card is the only result while open (recap after "View the board"); on a resign Play again is primary; copy says whether the game counts for rating and ladder.
- Independent reviews (separate agents, screenshots only): Home "clearly better (~85%)", Play "clearly better". All their top fixes applied; viewport checks at 390x844 top/middle/bottom, light and dark, seeded and new user: nothing hidden behind the docked bars, no horizontal scroll, targets 44 px+.
- Kit: `GameRow` meta wraps instead of truncating (affects every screen using it).
- Gates: lint clean, 1,563 tests, webpack build.
- Still open (next pass): streak and key-moment cards are plain; the phone Puzzles card is tall; a new user sees nine locked ladder rows; locked-row meta wraps on 390 px; dark "To do" chips could be stronger.

### 2026-12-16 23:30 UTC: phase 2 started
- Started Home and Play/ladder in parallel (separate agents, disjoint files). Each takes before/after screenshots and checks the flows; an independent review follows before anything ships.

### 2026-12-16 23:21 UTC: phase 1, design system (`8bfb87b`)
- Owner feedback: the UI felt basic and fragile on a phone compared with the big chess apps, and lacked drawings.
- New direction (owner liked it: "pinta bastante mejor"): three surface levels (page, raised card, inset); pressable things stand on a solid darker edge and drop when pressed; chunkier buttons (hero size 56-60 px); heavier type; 64 px rows; taller bottom nav with a clear active tab.
- New kit: `Card` (with `illustration`), `Tile`/`TileRow`, `ResultBadge` (+ = −), `GameRow`, `StickyActionBar`, 9 original flat SVG illustrations (puzzles, play, learn, review, games, explorer, emptyGames, offline, allDone). All in `/dev/ui`.
- `design.md` rewritten for the new direction; the matching line in `CLAUDE.md` updated.
- Gates: lint clean, 1,563 tests, build. Phone checked on Home, Analysis and Puzzles; desktop not yet.
- Open: feature screens still use the old pieces (phase 2); desktop sidebar tone and tight toolbars to check.

### Earlier the same day (feature work, for context)
- `ff7c42a` checkmate card and mate marker, premoves, smoother board, friendly games against any bot.
- `5eb059c` review: Best ★, Show best and Why lines.
- `be61293` section headings wrap on phones (the broken "Beaten" heading).
- `d956cf7` ladder single games with a record per bot; calmer puzzle rating seeded from chess.com tactics.

## Bugs found

(none yet)
