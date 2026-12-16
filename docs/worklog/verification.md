# Final verification

Date: 2026-12-16. Commit: `784c3df` (out/ built at 04:14 UTC from the same source; the only later commits touch docs).

Method: `out/` served by a small static Node server on port 3300 (no COOP or COEP headers, `.html` fallback like GitHub Pages). Playwright Chromium 158, a fresh profile per run, every console error, page error and request to another origin recorded. Scripts and screenshots: `/tmp/claude-0/s/044862408170/scratchpad/verify` (outside the repo, gone with the container). Only invented names were used (`daro-tester-ab12`, `alpha-tester-x`), and the PGN fixtures in `src/lib/tree/fixtures`.

## Checks

| # | Check | Result | Evidence |
|---|---|---|---|
| 0 | Lint, tests | Pass at HEAD | `eslint src/` clean; vitest 85 files, 884 tests pass. `tsc --noEmit` only fails on 3 errors in the untracked `parity/` folder (in-progress Phase A work in the working tree, not in HEAD). |
| 1 | Every route loads without console errors | Pass | `/`, `/play`, `/play/game`, `/puzzles`, `/learn`, `/learn/lesson?id=opening-principles.centre`, `/analysis`, `/explorer`, `/games`, `/settings`: 0 console errors, 0 page errors, 0 foreign requests. |
| 2 | Puzzle solved and missed | Pass | Solved one (rating 1000 to 1155, `puzzleAttempts` solved:true), missed the next with a wrong move ("Missed, rating −132, it comes back tomorrow"); `puzzleAttempts` solved:false, `ratingEvents` ×2, `srsCards` card due next day. Survives reload. |
| 3 | Lesson through its recall quiz | Pass | `opening-principles.centre`: both lines played, takeaways, "Start the quiz", both lines from memory, "You remembered all 2 lines". `lessonProgress` records of kind `lesson` and `recall`. |
| 4 | Ladder game played, resumed, finished, recorded once | Pass | Pip: 3 moves, reload restored the same position and move list, one more move, resigned. One `ladderGames` (loss, resignation), one play `ratingEvents` (plus the seed), one saved game; counts identical after a reload and after visiting /play and Home. Play rating 548 (−252) on /play and Home. |
| 5 | Pasted game reviewed, varied, saved, reopened | Pass | `lichess-export.pgn` pasted, review done in 9 s (accuracy and error counts). Played 2.d4 at ply 2: "2. d4, variation". Saved to Games; PGN in IndexedDB contains the variation; `/games` lists it as Reviewed; `/analysis?gameId=1` reopens with the 2.d4 variation. |
| 6 | Explorer walks a line | Pass | 1.e4 c5 2.Nf3 d6 3.d4 by clicking rows: 259,382 to 122,559 to 50,005 to 43,508 to 20,230 to 14,176 games, opening names follow. |
| 7 | Export, wipe, import restore Home | Pass | Chess.com username set, export (20 KB, contains the username), Erase, Home back to empty; import into the erased profile and into a brand-new profile both give Home text identical to before (puzzle rating 1072, plan, recent game, streak) and the username field restored. |
| 8 | No request leaves the origin without user action or opt-in | Pass | All runs with default settings, including a pasted game with a chess.com `Site` header: 0 foreign requests. The only foreign request seen was `api.chess.com/pub/player/<name>/games/archives`, only after a username was entered (stated in Settings). |
| 9 | Offline after one online visit | Pass | SW controlling after the first load; 287 precached plus 357 warmed in 12 s. Offline: all 10 routes load with 0 errors, a puzzle and a lesson board render, the explorer clicks 1.e4 (122,559 games). Pip, Mara and Theo (unlocked with an imported backup of four wins) each answered 1.h4 and 2.a4 offline. |
| 10a | WS-2 | Pass | `/analysis?moves=<30 plies>&ply=0`, SW active, Stockfish 18 Lite: 30 ArrowRight presses 400 ms apart and again 80 ms apart, plus a 10 back and 10 forward burst at 60 ms: 0 page errors, 0 console errors; final position shows depth 14 with legal lines (16.Nbd4, 16.fxe6). |
| 10b | PF-1 | Pass | With the SW controlling, Pip replied online (d6, Nc6) and offline (all three Daro bots). No "Missing worker bootstrap config". |
| 10c | DS-1 | Pass | After finishing "Castle early" the Home plan row reads "Lesson done today / Next: Take the centre / Done"; /learn says "1 of 77 lessons done, Next: Take the centre". |
| 10d | TR-2 | Pass | Imported an orphaned due `mine-` card: Home leads with the first lesson, not a retry; `/puzzles?mode=review` says "Nothing to review right now". |
| 11 | Visual, light and dark, 1440x900 and 390x844 | Pass with low defects | No horizontal scroll, no console errors in any of the 16 shots. Defects below. |

## Defects found

Medium
- V-1 Starting a locked bot while a game is pending costs a game. With a Pip game in progress, `/play/game?bot=mara` (Mara locked) shows "You have a game in progress ... Resign it and start the new one"; choosing it records a resignation loss against Pip and then shows "The new game could not start". The locked check should run before the interstitial is offered. Files: `src/sections/play/usePlayController.ts` (lock check near line 104), `src/sections/play/workspace.tsx`, `src/sections/play/session.ts`. Fixed: lock check runs before the conflict offer (requirePlayableBot, tested).

Low
- V-2 A locked bot route logs `console.error("Mara is still locked ...")` (from `usePlayController.ts`), so that route is not console-clean although the page handles it. Fixed: BotUnavailableError is not logged.
- V-3 Conflicting quality marks in the analysis move list when a PGN has its own NAGs: "Nb3?? ?!", "Nfd2? ?!" next to the comment "Blunder." (the PGN glyph and the engine glyph are both drawn). Files: `src/sections/analysis/moveTree/`. Fixed: with a review, the PGN's !/? glyphs are hidden on main-line moves; engine badge only.
- V-4 Games without player names read "? vs ?" (analysis header and player strips) and "? against ?" (Home recent games). Fall back to "White" and "Black". Files: analysis header in `src/sections/analysis`, `src/sections/home`. Fixed: names "?" fall back to White/Black in summaries and player strips.
- V-5 Home "Key moment" says "No reviewed game yet" while "Recent games" shows a game tagged Reviewed (it is not the owner's game). The empty-state copy should say no reviewed game of yours. File: `src/sections/home`. Fixed: copy now "No reviewed game of yours yet".
- V-6 Play player strip still shows "You 800" after the game ended at 548; the new rating only appears in the next game. File: `src/sections/play/workspace.tsx`. Fixed: strip shows outcome.ratingAfter after the game.
- V-7 With a chess.com username saved, the archive request is repeated on every Home or Settings load (7 times in one short session when it failed). Consider a cooldown. File: chess.com import hook under `src/lib` / `src/sections/settings/accounts.tsx`. Fixed: start/reconnect imports wait 3 h after a good run; attempt time and failures persist across reloads; manual sync stays immediate (tested).
- V-8 At 390 px the Home bot-ladder strip wraps its last icon (the king) onto a second line. File: `src/sections/home`. Fixed: ladder marks 26 px, no wrap.
- V-9 Erase local data keeps the usernames, so chess.com auto-import restarts right after an erase. Settings says usernames stay in the browser, so this may be intended; the erase dialog could say so.

## Not checked, and why

- `npm run build` was not rerun: out/ already matched HEAD's source.
- WS-2 with the full Stockfish 18 (108 MB) and Maia bots offline were not exercised; the task asked for SF18 Lite and the three Daro bots.
- Real chess.com and Lichess imports and GitHub sync were not run: they would send data to third parties; foreign requests were blocked in those runs.
- The visual check is by eye on 16 screenshots (Home, analysis with a reviewed game, a game in progress, puzzles); other screens and the 960 to 1199 px rail layout were not screenshotted.
