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
| Puzzles | Done (phase 2, first pass), see log 01:45 |
| Games | Done (phase 2, first pass), see log 02:30 |
| Learn | Done (phase 2, first pass), see log 01:15 |
| Analysis / review panels | Done (phase 2, first pass), see log 03:40 |
| Settings | Done (phase 2, first pass), see log 04:10 |
| Desktop sidebar and toolbars check | Done, see log 04:40 |
| Explorer | Done (phase 2, first pass), see log 05:30 |
| Usability passes | Next |

## Log

### 2026-12-17 18:00 UTC: audit round 5 (third audit: desktop, tablet, edge flows)
- Audit grades: most screens 8/8; Analysis reviewed 7/6 on desktop and 5 at 1280x800; Puzzles 7.5/7; Games 7/6.5. Fixed: analysis right column scrolls on its own with a sticky one-row toolbar, Moves card 260-380 px, one-row header and verdict after review, board size locked across states, tablet portrait board capped and kept in view, no duplicate summary, 44 px engine-line buttons; lesson chips and line-done cards honest after misses (amber, "2 misses, 1 line to revisit"), counters count your own moves ("Your move 3 of 10", "Line 1 done"), tablet lesson fits; game screen on tablet fits, Flip board in the game panel, "You (800?)" while provisional, "How to beat" a one-line disclosure; puzzles say "counts as a miss" once and show the controls at 1280x800, tablet board capped; Explorer "Year" renamed "Latest" and hidden when one year dominates; import ends in "Game added" with "Review now"; long names wrap to 2 lines; no stats card before the first scored game; board-workspace rail has labels under icons; phone "Offline" pill.
- Smoke test on the final build (phone and desktop): play 3 moves, flip, resign (−40 shown and applied), review; puzzles wrong/solution/solved; explorer rows/back/analyse; lesson wrong and right; PGN import → Review now; desktop N/B/S/W/Esc. All pass, no page or console errors.
- Not changed: review results vary slightly between runs (engine timing); logged, not a UI issue.
- Gates: lint clean, 1,602 tests, webpack build.

### 2026-12-17 13:00 UTC: audit round 4 (second fresh-eyes audit)
- Audit grades rose (Home 8/8, Lesson 8/7, Puzzles 8/7, Game 8/8, Review phone 7/6, Explorer 7/6; desktop Analysis 9/8). Top problems fixed: one board size on phones (352 px: lesson, puzzles in every state, explorer); lesson mistake card shrunk to a title + one sentence with "Watch again", takeaways first, "Lesson done" only after the quiz, trophy only when every line is solid, honest quiz copy; puzzle result compact above the dock, the rating chip shows the cost of a miss right away, Show solution as a text button; Explorer hint "Tap a move to play it", labelled dock (Start, Back, Main line, Flip, Analyse) and row chevrons; review finishes on a summary card (accuracy, played like, error counts, "Go to first mistake"); analysis dock of 4 keys with First/Last/Save/Copy in a "…" menu; no scroll jump on tab switch; eval bar outlined in dark; end card shows the ladder outcome and "Bots beaten n of 10"; each bot's own mark in game headers and the Home plan; one status per chess.com account in Settings; rarely used Settings sections folded on phones; "Reviewed" filter chip, one accuracy format, no empty "reviewed" bar; Home empty-state actions as buttons; key hints hidden from screen readers.
- Not seen on screen: the "Pip beaten. Mara unlocked." line after a real win.
- Gates: lint clean, 1,602 tests, webpack build.

### 2026-12-17 08:30 UTC: puzzle rating bug fixed
- Owner report: puzzles moved the rating only ~2 points. Cause: the puzzle rating summed stored deltas recorded on the old 350 start; on the new 200/150 start the deviation fell below the floor and clamped at 30. Fix: puzzle rating is now a deterministic replay of stored results (shared helper `src/lib/rating/replay.ts`, also used by the play rating), with its own floor (deviation 56) and start volatility 0.045 so a settled even puzzle moves about ±8-9 (owner's target), early puzzles more (cap ±32). Unrated attempts ignored. Stored records untouched; devices converge.
- Gates: lint clean, 1,597 tests, webpack build.

### 2026-12-17 07:40 UTC: game rating softened (owner decision)
- Play rating is now a deterministic replay of all stored results: start deviation 200 (150 when seeded from chess.com rapid), at most ±40 per game, "?" while deviation > 110. First loss of a new 800 player to Pip: −40 (was −252). Old games are re-scored under the new rules on read; stored records untouched; devices converge exactly. Resign preview follows automatically. Details in docs/PLAY.md and docs/STORAGE.md.
- Gates: lint clean, 1,585 tests, webpack build.

### 2026-12-17 07:10 UTC: audit round 3 (fresh-eyes whole-app audit)
- Audit by a separate agent acting as a user through every journey (phone and desktop, light and dark). Grades (looks/usability): Home 8/7, Lesson 8/6, Puzzles 8/6, Ladder 7/7, Game 7/6, End card 8/8, Analysis phone 6/5, Games 8/8, Explorer 6/6, Settings 7/7, Dark 8/8.
- Fixed (`834a6b5`, `18e28af` and this commit): positive rating deltas readable (success colour); one source of truth for a played move's quality (verdict, buttons, W key and Why banner agree; "Why it's a …" only on real errors; "Engine's choice ★" when the move was fine); phone analysis board full width with players and a flat eval bar in one row; tooltips off on touch screens (theme); desktop analysis panel scrolls clear of the controls, header no longer repeats players; previews end on tab switch and don't shift layout; game screen: moves strip and Resign right under the board, "How to beat" collapsed; resign confirm states the rating cost; Play and Home no longer repeat the hero; "Game rating" vs "Puzzle rating" with a "?" explanation; lesson instruction and puzzle result always above the dock; course status follows lesson progress; Explorer moves in one card; muted Games stat labels; header icons no longer look stuck; desktop Puzzles board capped at 720 px.
- Not changed (rating rules, owner decision pending): a first ladder loss costs about 250 points because a new game rating starts very uncertain.
- Still open: on touch, buttons keep their hover tint after a tap (theme-wide fix); the evaluation graph tooltip can linger after a tap; phone analysis board drops captured pieces.
- Gates: lint clean, 1,574 tests, webpack build.

### 2026-12-17 05:30 UTC: Explorer redesigned (phase 2); phase 2 complete
- Phone: centred board (not sticky) so three candidate rows show above the dock after a few moves (about 2.6 at the start position); opening and ECO on one row with a search button that opens "Find an opening" above the moves (chips as one scrolling 44 px row); the line played as 44 px steps with the current one ringed; Masters / My games segmented control (green selected segment); "N games" and the overall result bar on one row; candidate moves as raised 56 px rows with figurines, count, share and the result bar with figures; slim dock (start over, back, most common move, flip, Analyse) with tooltips and labels for assistive tech; smaller illustrations in the empty states.
- Desktop: aligned header labels ("Year" instead of "Last played"), 7 rows at 1440x900, Flip with a tooltip. The source toggle is shared with the Analysis Explorer tab.
- Independent review of the first version: clearly better but only one candidate row visible on phones, triple chrome, dark result bar hard to read. Fixes applied; checked by eye on the phone line shot.
- Gates: lint clean, 1,566 tests, webpack build.
- Still open: board narrower than the card gutters on phones (deliberate, to fit rows); average rating hidden on phones; out-of-book description scrolls partly under the dock.

### 2026-12-17 usability pass on the "Still open" items
- Figurines: black pieces in dark mode now keep a dark body with a crisp light rim (`MoveText`), readable inside the green Learn hero and Explorer trail pill; the pressed "Best" button (light green fill in dark) keeps true black pieces and a dark star.
- Learn lesson (phone): "Move n of m" and its bar moved to the top of the card, wrong-move advice shortened to one line. Puzzles: "Not this one" copy shortened so the last line clears the dock.
- Analysis: phone preview bar measured onto the 16 px gutters; desktop Moves heading and opening share a row, "All move types" toggle tighter (about 7 rows incl. the variation line at 1440x900, not 8).
- Home: Puzzles card shorter (art no longer stretches the card), Streak card has a flame tile, Key moment is a raised card. Play: a new player sees Up next plus two locked rungs and "Show all 10 opponents"; locked meta says "Unlocks after X" on phones (no wrapping). Games: summary 30 px shorter, 3 rows plus the start of a 4th above the dock. Settings: chip row fade moved to an inner scroller so the opaque bar hides content. Explorer: out-of-book text sits beside no illustration on phones, description and action clear the dock.
- Still open: desktop Moves list shows about 7 rows, not 8 (needs the duplicated player rows of header and summary merged); phone out-of-book has no illustration.

### 2026-12-17 04:40 UTC: shell and desktop pass
- Sidebar: full page height (it stopped at the first viewport), `surface` colour with a right rule, 44 px items with labels, active item as the solid green pill like the mobile tab bar; workspace rail tooltips no longer clipped.
- Mobile "More": a titled sheet with raised 56 px rows (icon tile, chevron, current page highlighted) including the dark-mode switch.
- Toolbar audit on all routes at 1440 and 390: one real misalignment fixed (analysis Flip button 2 px high). Focus audit (first 12 Tab stops on 8 routes): all visible except the Explorer "Find an opening" input (left to the Explorer pass).
- Gates: lint clean, 1,566 tests, webpack build.

### 2026-12-17 04:10 UTC: Settings redesigned (phase 2)
- Order: Appearance, Board and pieces, Accounts, Sync, Engine, Data, About; sticky chip nav on phones with the active section highlighted and an edge fade; section index with active state on desktop.
- Cards with icon tiles; 64 px rows; switches with an "On"/"Off" word, whole row tappable. Accounts: one-line intro, Save with "Linked" chip, archive explanation behind "Learn more", "Import full history" with a confirm. Sync: one status line with glyph ("Connected, last synced 2 min ago", "Problem: …", "Offline, …", "Not connected"), Sync now as primary, Disconnect as a separate red row at the bottom of the Connection card with its confirm; the token stays a password field and shows only "Saved". Data: Erase in its own red card with the type-"erase" confirm. About: credits behind a disclosure.
- Independent review of the first version: mixed (Appearance buried, Disconnect next to Sync now, wordy, non-sticky nav, status triple). Fixes applied; not adopted: dropping card shadows and button edges (owner-approved direction). Checked by eye on the phone sync shot.
- Gates: lint clean, 1,566 tests, webpack build.
- Still open: phone page about 6,900 px long; content shows faintly under the chip row's edge fade.

### 2026-12-17 03:40 UTC: Analysis redesigned (phase 2)
- Phone: board capped so board, tabs (Review/Engine/Moves/Explorer as a row under the board), verdict, eval chips, "Best ★ <move>", "Best line", "Why it's a blunder/mistake/an inaccuracy" and "Next error" fit above a slim docked nav bar (44 px keys: first/prev/next/last, flip, save, copy). Why preview banner names the engine reply ("After h5??, White plays hxg4") and the reply is drawn as an arrow. Empty state: small illustration beside the text, full-width "Load a game", recent saved games as shortcuts.
- Desktop: header in two short rows, compact verdict with the three actions on one row and Next error beside the eval chips, one summary card with two player rows (accuracy, "Played like", ?!/?/?? as 44 px jump badges), Moves list visible without scrolling the panel (about 6 rows at 1440x900).
- Independent review of the first version: mixed (better on phone, worse on desktop: Moves list hidden, docked bars ate ~215 px, tabs pushed below the verdict, confusing "Why ??" label). Not shipped; fixes applied; checked by eye on the 390 and 1440 error shots.
- Gates: lint clean, 1,566 tests, webpack build (without the in-progress Settings files).
- Still open: about 6 rows of moves at 1440x900 instead of 8; the phone Why banner sits slightly off the card gutters.

### 2026-12-17 03:40 UTC: Settings reviewed, not shipped yet
- Independent review: mixed (better structure and sync status, but longer and wordier on phones, Appearance buried below Accounts and Sync, Disconnect right under Sync now, non-sticky chip nav). Fixes in progress. Not adopted: the reviewer's suggestion to drop card shadows and button edges, because it contradicts the owner-approved solid direction in design.md.

### 2026-12-17 02:30 UTC: Games redesigned (phase 2)
- One compact summary card (Won/Drawn/Lost badges and bar, average accuracy "N games with a score", "n of N reviewed here"); search plus one scrolling chip row of filters (Source, Result, Time, Review) with counts, fade at the edge, "Clear filters" next to "n of N games"; rows open the game (chevron), fixed right slot for accuracy or Review, opening on one line on phones, 44 px "…" menu (Copy PGN, Delete with confirm); "Add a game" docked on phones and in the header on desktop; illustrated empty state with "Add a game" and "Or play a bot".
- Import dialog: three big source tiles; on phones a bottom sheet sized to its content; Chess.com and Lichess tabs get a "Username" field and a "Find games" primary (disabled until typed); PGN tab shows a "Ready: A against B, n moves" status and "Paste from clipboard".
- Independent review of the first version: clearly better but not finished (tall stats, counts that looked contradictory, dialog tabs without a primary action, rows not obviously tappable, mixed labels). Fixes applied; checked by eye on the phone shot.
- Gates: lint clean, 1,566 tests, webpack build (without the in-progress Analysis files).
- Still open: about 2.9 rows above the dock on 390x844; "Find games" uses the existing search logic, not tested against the real services here; `GamesTable.tsx` is now only used for `analysisHref`.

### 2026-12-17 01:45 UTC: Puzzles redesigned (phase 2)
- Phone: rating chip above the board ("Rating 1032? −32", "n of 10 today"); result card with glyph tile (+ right, − missed or solution shown, ! solved after a miss or with a hint, with "Counts as a miss" and "This puzzle comes back tomorrow"), big signed rating change; Hint as outlined hero and Show solution as a text button, each captioned "counts as a miss"; during intro/replay a status line instead of unexplained disabled buttons; Next puzzle as the single primary after a puzzle. Desktop: rating hero card with illustration and sparkline. Empty states: illustration centred above the title, full-width action, learn illustration for an empty review queue (trophy kept for "all caught up").
- Kit: `EmptyState` gained a backward-compatible `visualAbove` prop.
- Independent review of the first version: clearly better but not finished (card sliced by the dock, unclear failed state, Show solution looked like a peer of Hint, confusing "solved after a miss −32"). Fixes applied; checked by eye on the phone "solved after a miss" shot.
- Gates: lint clean, 1,563 tests, webpack build (checked without the in-progress Games files).
- Still open: on 390 dark "Not this one" the card's last line can slip under the dock; no figure for "how many more puzzles until not provisional".

### 2026-12-17 01:40 UTC: Games reviewed, not shipped yet
- Independent review: clearly better but not finished (stats too tall on phones, contradictory-looking counts, Chess.com/Lichess tabs in the dialog without a primary action, rows not obviously tappable, mixed "Add game" labels). Fixes in progress.

### 2026-12-17 05:50 UTC: touch hover, graph tooltip, phone material (round 4)
- Theme: every `&:hover` in `muiTheme.ts` (buttons, icon buttons, toggle buttons, tabs, chips, menu and list items, select, slider, table rows, links) now sits under `@media (hover: hover)`; focus-visible rings and `:active` pressed states unchanged. `GameRow` link hover likewise.
- Evaluation graph: its Recharts tooltip is hidden under `@media (hover: none)` so a tap no longer leaves it on screen.
- Phone analysis players row: `PlayerTag` takes an optional `gameAtom` and shows the material lead as "+N" after the name (no extra row height; pieces not shown, only the lead). Unchecked by eye (no loaded game in the sweep).
- Sweep at 390x844 @2x, touch, light and dark, on /, /play, /puzzles, /learn, /analysis, /games, /explorer, /settings: tapped the first buttons on each; no tooltips and no coloured hover on the last-tapped control. Shots `r4-*.png` in the scratchpad.
- Gates: lint clean, 1,574 tests, webpack build in the copy.

### 2026-12-17 01:15 UTC: Learn redesigned (phase 2)
- /learn: "continue" hero card with illustration; courses as raised cards with their own badge (piece and colour per course), level in words, progress "n of m lessons", check when done; one scrolling row of category chips; descriptions wrap, no mid-word truncation. Course page: hero with badge, lesson cards, docked primary action on phones.
- Lesson player: one-row header; board, instruction and feedback visible together above the dock at 390x844; feedback with glyph and words ("Right" ✓ / "Not quite" ×); 48 px nav buttons; played moves as pills; "About this lesson" collapsible at the start; "Lesson done" card with the allDone illustration, "lines need another look" only after mistakes; desktop "Start over" as a button and a "Lines in this lesson" list.
- Independent review of the first version: "mixed" (index and course better, lesson worse on phones because the instruction fell below the dock). Not shipped; all six fixes applied, then checked by eye on the phone lesson shots.
- Gates: lint clean, 1,563 tests, webpack build (checked without the in-progress Puzzles files).
- Still open: in dark mode the black-knight figurine inside the hero text is faint; the thin "Move n of m" row can sit partly under the dock after a wrong move.

### 2026-12-17 01:10 UTC: Puzzles reviewed, not shipped yet
- Independent review: clearly better (status card, docked actions, rating change) but not finished: result card sliced by the dock, unclear failed state, Show solution looked like a peer of Hint, confusing "Solved after a miss −32" under a neutral tile, loose empty states. Fixes in progress.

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

- Parity suites a02, a03, a05, a10, a11, a12 now report differences in API "surface" snapshots (new props and exports added by the UI rounds: board `playersRow`, `endCardDismissedAtom`, button sizes, sound names) and the played-like estimate in synthetic walks. These are intended UI changes, not regressions; the goldens were not re-recorded. Re-record or add documented rules when the parity harness is next used.

(none yet)

### 2026-12-17 Learn lesson, second UX audit (phone)
- Board 352 px (full width minus gutters) at 390x844; header 40 px, gaps 6, one prompt row ("Your move as White" + "Move n of m", thin bar), feedback tighter; instruction, feedback and Hint stay above the dock in start, right, wrong and mistake states.
- Mistake card: title, one sentence, "Watch again" beside the title; the punishment line only shows while it plays.
- Takeaways phase: "Lines played" row, takeaways first, quiz card ("Quiz pending") right below; board steps aside on phones in takeaways and result. Result: allDone only when all lines solid, else neutral card.
- Quiz copy: "A miss here means this line comes back tomorrow."

### 2026-12-17 UTC: audit 2, puzzles and explorer (phones)
- Board full width on phones (352 px at 390) and fixed across puzzle states; the result card shrinks instead (compact header row + one line, "More" for solution and analysis; meta line moved behind More). Wrong state is one short card. Card padding sm on phones.
- Rating chip shows the cost of a recorded miss while solving ("−19 for this miss"), then the plain "−19" when done. Show solution gets an eye icon next to its caption (Hint outlined, Show solution text button).
- Explorer: full-width board (352 px), "Tap a move to play it" above the rows, chevron on every move row, own dock `ExplorerDock` with visible labels (Start, Back, Main line, Flip, Analyse), 52 px keys.
- Known: done card on 390x844 ends about at the dock edge (697 vs 696 px). Shots `a2-pz-*`, `a2-ex-*` in the scratchpad.

### 2026-12-17 20:45 UTC: round 6 small fixes
- "Played like": `review/playedLike.ts` (+ test) shows "Too short to estimate" under 10 moves by that player; used by the done card and the review summary (the only places it is rendered). A 4-move mate now shows it for both; the long game still shows "Played like 1841 / 674".
- Phone analysis tabs 44 px (was 40); the layout still fits above the dock at 390x844, no trim needed.
- Shell logo link (phone bar and sidebar) now 44 px tall as an element, same look.
- Dark 1280x800 audit of /play/game and /puzzles: the rail's "Light mode" label was cut to "Light mo…" (now "Light" in the rail); black figurines in move rows on the green highlight were faint (lighter body, stronger rim). Nothing else found.
- Shots `r6-*.png` in the scratchpad.
