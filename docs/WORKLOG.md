# Work log

The running record of where the project stands, so that any session can pick the work up. Read it first, keep it current, and commit it with every checkpoint. Newest entries go at the top of "Log".

## How to continue

1. Read this file, then `CLAUDE.md`, `design.md` and `docs/AUDIT.md`.
2. Run `git log --oneline | head -20` and `git status` on branch `claude/magical-bohr-qi5iqf` (the only branch to push to; no pull request unless the owner asks).
3. Take the first unfinished item in "Queue" and work on it. Use subagents with disjoint file ownership; subagents never run git, the orchestrating session commits. Model policy, chosen by the owner to make each usage window go further: Sonnet by default for anything mechanical (specifications from observed behaviour, straightforward rewrites, tests, docs, data scripts, checks); Opus only where a mistake is costly or the problem is hard (engine and search code, review maths, storage merge and sync, architecture decisions, final verification).
4. After each meaningful step: update "State" and add a dated line to "Log", then commit and push.
5. If the session runs out of usage mid-step, the next session resumes from this file. Never leave a half-done step undescribed.
6. When every item in "Queue" is done, say so at the top of "State" and stop the scheduled continuation (scheduled task "Chess.daro: continue the work queue (Opus)", id `trig_01AcSo3de2XTk3bgNrRGs219`, which wakes the coordinator session).

## Who coordinates

The owner's usage limit is the bottleneck, so coordination runs on Opus, never on a costlier model, and workers follow the model policy above. Keep turns lean: read only what the step needs, do not re-read large files, prefer one well-briefed subagent over several overlapping ones.

- The coordinator is the cloud session titled "Chess.daro coordinator (Opus)". The scheduled task wakes it at 00:25, 05:25, 10:25, 15:25 and 20:25 Europe/Madrid.
- The original session only finishes the final review (its fix and verify phases run in that session's own container), pushes the result, and then sets the handover line below to DONE. After that it does nothing more.

**Review handover: DONE (taken over by the coordinator on 2026-12-16 03:55 UTC: the original session failed at 22:29 UTC and pushed nothing after `29a514b`; the owner said to continue). The restrictions below no longer apply.** Former text: While this line says NOT DONE, another container is still editing `src/`, `scripts/`, `public/` and this file and will push to this branch. Until it says DONE the coordinator must:
- work only on queue items 2 and 3, touching only `docs/CAISSA.md`, `docs/RUST_MIGRATION.md`, `docs/worklog/coordinator-notes.md` and a scratch folder outside the repo;
- not edit this file (keep its own notes in `docs/worklog/coordinator-notes.md`);
- run `git pull --no-rebase origin claude/magical-bohr-qi5iqf` before every commit and push.
If the line still says NOT DONE more than 12 hours after the last entry in "Log", assume the original session died: take over item 1 from the findings list, and set the line to DONE yourself with a note.

## Queue

1. **Make everything work.** Finish the final review: fix the findings below, then get a clean `npm run lint`, `npm test`, `npm run build`, a smoke pass on the served static build (every route, the main flows, offline) and a visual check in light and dark at 1440 and 390. Done means the checks in "Definition of working" pass.
2. **Caissa feasibility test.** In a scratch folder, not in the app: compile Caissa (MIT, C++; networks MIT, from the `Witek902/Caissa-Nets` releases) to WebAssembly, run it in the browser over UCI on one thread, and measure against the current Stockfish 18 Lite build: nodes per second, a short match, verdict agreement when reviewing several games, download size of engine plus network. Write the numbers to `docs/CAISSA.md` with a recommendation.
3. **Migration plan in two phases.** Write `docs/RUST_MIGRATION.md`, executable by subagents. See "Migration brief" below. The owner chose to separate the two goals so the licence benefit comes early:
   - Phase A, licence-free with the least change: rewrite clean-room only what derives from Chesskit, in TypeScript; swap the engines (Caissa for Stockfish if the test passes, Maia-2 for Maia-3); check every other licence. No change of language.
   - Phase B, Rust: module by module, starting with the own engine, only where Rust pays off.
4. **Execute Phase A**, each rewritten piece behind a parity gate against the current app. The owner has approved starting this once the plan exists.
5. **Execute Phase B without waiting for the owner**, in priority order: the modules where Rust gives the most for the least work first (the own engine Daro, then the rest of the computing core as the plan ranks it), interface last or not at all if the plan finds it does not pay off. Each module behind its parity gate; the app keeps working at every commit. At the end of Phase A and after each Phase B module, write the numbers at the top of "State" (what changed, what licences remain, what is next and its estimated size) so the owner can redirect at any time.
6. When the plan's last module is done and verified, say so at the top of "State" and disable the scheduled continuation.

## Definition of working

- `npm run lint`, `npm test` and `npm run build` are clean.
- On the served `out/` build, with a fresh profile: every route loads without console errors; a puzzle can be solved and missed; a lesson can be completed through its recall quiz; a ladder game can be played, resumed after reload and finished, with the result and rating recorded once; a pasted game can be reviewed, edited with variations, saved and reopened; the explorer walks a line; export, wipe and import restore the same numbers on Home.
- No request leaves the origin without a user action or an opt-in setting.
- After one online visit, every route and the three bots' first game work offline once their data was used.
- No high or medium finding from the final review is left open without a written reason.

## State

Last updated: 2026-12-16, 14:12 UTC.

**The plan is done and verified: Phase A (A0 to A18) and Phase B, which ends with B1 by decision D2. The scheduled continuation is disabled.** Numbers for the owner:
- Daro runs only in Rust/WebAssembly: identical moves to the old TypeScript engine (3,000 of 3,000 searches, 22,500 of 22,500 level moves), 2.6 to 2.8x faster in Chromium, calibration against native Stockfish 17 within the old error bars (600 identical, 1200 -53 +-113, 2000 +185 +-90; the 2000 level plays above its label as before).
- B2 (review maths in Rust) and B3 (data pipelines in Rust) not run: review maths takes about 4 ms per 78-ply game and the explorer rebuild about 5 minutes, far under the plan's thresholds. The interface stays TypeScript.
- Maia-2 ladder recalibrated (A15d) with 200 games per request against native Stockfish 17: Maia-2 reaches only about 1275 to 1635 on the app's scale (+-50). Bruno, Lucia and Viktor stay on Maia-2 within 35 of their labels; Ines (1150) and Nadia (1800) moved to Daro (ids unchanged). Raw games in `parity/a15d/`.
- Checks at the A15d commit: lint 0 errors, 1,482 tests.
- Left open (owner's call): the Rust environment setup script (needs an approval prompt), `cargo deny`, the grey L-3 icons, the known issues listed below.


**Phase A is done (A0 to A18, verified in `docs/worklog/phase-a-verification.md`).** Numbers for the owner:
- What changed: every file that derived from Chesskit (59 derived and 30 derived-but-rewritten at the start) was deleted or replaced by a clean-room rewrite from a signed-off behaviour spec, written by a different session in a copy without the old code or history (specs and logs in `docs/cleanroom`). 12 parity goldens pass with the new code (review maths bit-identical); the live review in the browser equals the recording; every UI scenario is equal in the DOM at `/` and `/sub`. Intended changes: PGNs with evaluation glyphs load, daily chess.com games show their time control, annotated variations save, a failed review resets, the engine shuts down on unmount, two engine lifecycle bugs fixed. Visible side effects: the board is a few pixels larger and the load button lost its icon.
- Engines and models: Caissa and Altair tested and rejected (`docs/CAISSA.md`); Stockfish 18 Lite stays as a separate GPL-3.0 program (only build left, 7 MB). Maia-3 (AGPL) replaced by Maia-2 (MIT), verified against the MIT reference (36 of 36 top moves); bots now open from the book or the explorer for 10 plies. Ladder recalibration for Maia-2 is pending (needs a native Stockfish).
- Licences left: application code MIT (`LICENCE`, `COPYING.md`); Stockfish 18 Lite GPL-3.0 (separate component); assets permissive (`THIRD_PARTY_NOTICES.md`: chessnut is the new default piece set, synthesised sounds); `npm run licences` clean on 203 production packages. Older commits in this repository stay AGPL-3.0: if it is ever made public, start a fresh repository from the current tree. Not legal advice.
- Checks at `51167bf`: lint 0 errors, 1,484 tests, parity 12/12, both builds, the whole "Definition of working" including offline with a Maia bot.
- Next: Phase B, starting with B0 (Rust toolchain, `daro-wasm` skeleton behind a setting, benchmark; 1 to 2 sessions), then B1 Daro in Rust (about 7 to 10 sessions), switched in only if it is at least twice as fast and gives identical moves. Running in parallel: a small cleanup of the A18 low defects and log gaps.

Earlier milestones:
- **Queue item 1 is done.** All 34 review findings and the 8 verification defects are fixed (`faf6a49`); the final verification passed all 11 checks of "Definition of working". Not checked in a browser after the last fixes: V-3, V-4, V-6, V-8 (unit tests and code only). Exception to the storage rule, accepted: the chess.com import throttle keeps its last attempt in the device-local `chessdaro-chesscom-sync` localStorage entry, which never syncs.

- Queue items 2 and 3 are done. `docs/CAISSA.md`: Caissa and Altair both rejected (Caissa 54.8 MB brotli and 55.5 % review grade agreement; Altair about 200 Elo weaker and 60 %); Stockfish 18 Lite stays as a separate GPL component (decision D1 = B-2 in `docs/RUST_MIGRATION.md`). `docs/RUST_MIGRATION.md`: 69 derived and 31 derived-but-rewritten files against 403 new; Phase A has 19 items (A0 to A18, about 30 to 38 agent-sessions); Phase B starts with Daro to WebAssembly; the interface stays TypeScript.
- Item 1: all 34 review findings have fixes on the branch (commits `4be4ee6` training, `e37e52c` platform, `aaca233` workspace). DS-6 Home needed no change (47 px hit area already). Not done: the "update ready" prompt for a new service worker; finishing a review still writes no `activity` record (known issue). At `aaca233`: lint clean, 884 tests pass, build passes (287 files precached, 7.2 MB; 357 fetched after the first visit, 22.4 MB).
- Final verification on `784c3df`: all 11 checks in "Definition of working" pass (`docs/worklog/verification.md`). One medium defect (V-1: a locked bot's URL offers to resign the running game and then fails to start) and seven low ones are being fixed; V-9 (erase keeps the usernames) is intended: usernames are settings, not progress.

### If the review workflow was lost

The review runs as a background workflow of this session (run id `wf_12914c8f-f5a`). Its script and journal live outside the repo and disappear with the container. If they are gone, redo the remaining phases by hand from this file: fix the findings by ownership area (workspace, training, platform as tagged in the JSON), then run the verification in "Definition of working".

### Things that live outside the repo and may need rebuilding

- A native Stockfish binary for `npm run verify:lessons` (set `STOCKFISH_PATH`): download a Linux build from the official Stockfish GitHub releases.
- Lichess source data for `scripts/build-puzzles.ts`, `build-openings.ts` and `build-explorer.ts`: see `docs/DATA_SOURCES.md`. The built files in `public/` are committed, so this is only needed to rebuild them.
- The cloud environment allows `database.lichess.org` and `api.chess.com` besides the default package hosts.

## Final review findings

Full text in `docs/worklog/final-review-findings.json`. Owner in brackets.

High
- WS-1 [workspace] A review that finishes after the main line was edited is attached to the new main line.
- WS-2 [workspace] Stockfish 18 Lite crashes during normal arrow-key navigation in analysis and leaves a stale line.
- WS-3 [workspace] A game where the owner had Black opens from White's side when a chess.com or Lichess username is linked.
- PF-1 [platform] The Daro bot cannot move in the production build once the service worker is active.
- PF-2 [platform] Puzzles, Learn and Explorer do not work offline after only the first load.
- TR-1 [training] Export, import and sync drop the owner's usernames, so restored data loses every owner-based view.
- TR-2 [training] An orphaned "My mistakes" retry card makes Home lead with a puzzle retry forever.
- DS-1 [training] Home plan marks a lesson Done when it has not been done (same root as TR-5).

Medium
- WS-4 [workspace] After a resignation the bot's pending move is still played on the board.
- WS-5 [workspace] The Maia worker and model stay alive after leaving the game page.
- TR-3 [training] A deleted chess.com game that was saved by pasting its PGN comes back on the next import.
- TR-4 [workspace] Pasting or saving from analysis a chess.com game the import already stored creates a duplicate.
- PF-3 [platform] Each deploy wipes the offline copy of puzzles, explorer, lessons and extra piece sets.
- PF-4 [platform] README credits the wrong Maia model and licence; About omits Maia and Lichess.
- PF-5 [platform] Upstream AWS and Docker deployment leftovers are still branded Chesskit and wired into npm scripts.
- PF-6 [platform] Unused dependency and dead Chesskit pieces remain in package.json and src.
- DS-2 [training] Lesson wrong-move feedback says "look at the arrows" when there are none.
- DS-3 [training] Games empty state is a dead end with stale Chesskit-era copy.
- DS-4 [training] Unreviewed games show "Not recorded" for the opening.
- DS-5 [workspace] Engine settings dialog and Settings name the same options differently.
- DS-6 [workspace] Many analysis and Home controls are under the 44 px target.
- DS-7 [workspace] At 1024x768 the analysis engine panel is clipped under the toolbar.
- DS-8 [training] The next-action lead looks different on Home, Learn and Play; Learn's uses an eyebrow label.

Low
- WS-6 arrow keys move the board behind an open move menu. TR-5 see DS-1. TR-6 "1 of your game". PF-7 vendored Hallmark tooling (187 files) is committed although `design.md` is the design authority. PF-8 chess.com workflow fails for an account with no games. PF-9 manifest icons declare one file as both any and maskable. DS-9 board drops below the result panel on phones after a game. DS-10 resign confirmation uses the green primary fill. DS-11 My mistakes count disagrees with the list. DS-12 keyboard hints shown on phones. DS-13 mixed analyse and analyze.

## Known issues (found before the review)

> Checked against the code on 2026-12-16 (commits `d8bcaf8` and the UI pass after it): every item below is fixed or was already fixed, except the 1440x900 accuracy summary (reachable by scrolling, not visible at first glance), the social image (added later the same day) and the "Not verified anywhere yet" items, which need the owner.

Workspace
- Figurines in `MoveText` look inverted in dark mode: white pieces must read light and black dark in both modes.
- `Panel` ignores its `as` prop.
- The kit's `EngineLine` is unused by analysis; keep one implementation.
- Finishing a review writes no `activity` record, so the streak ignores review days.
- At 1440x900 with a review loaded the move list shows about six rows and the accuracy summary is cut.
- Ladder: strict mode can create two sessions from a URL start; a reload before the result screen saves loses the match line; a typed URL can start a custom game against a locked bot.

Training
- `playSession` and the lesson resume records are missing from `COLLECTIONS` and `docs/STORAGE.md`.
- Lichess puzzles should offer "Open in analysis" through `/analysis?fen=`.
- Small segments of the explorer result bar carry no figure.
- Home must not count the starting-rating record as a rated game.

Analysis
- PGNs containing evaluation symbols such as `+-` or `%` comments fail to load ("Invalid move in PGN"); fix in A4 as a documented deviation.

Platform
- Big files (engines, Maia model, onnxruntime wasm) should be cached once and on demand; the precache should stay small.
- Favicon, app icons, manifest colours and the social image still show the old look.
- `package.json` says GPL-3.0-only while the LICENCE file is AGPL-3.0.
- The old `/database` route still builds; `/dev/ui` and `/dev/board` should stay out of the precache.

Not verified anywhere yet
- Importing real games from chess.com in the app (the sandbox IP was refused by the archive endpoint; fixtures were used).
- The scheduled workflow `.github/workflows/sync-chesscom.yml` has never run on GitHub; it needs the repository variable `CHESSCOM_USERNAME`.
- Ladder flows only covered by unit tests: draw by rule, tied match, lost match, finishing the ladder.
- Real phone, real touch, screen reader.

## Decisions made by the owner

- Private, client-side app for one improving beginner; no live coach, lessons are pre-written and verified against the engine.
- Design: light mode by default, chess-green accent, minimal but not bare, figurine notation, airy rows, few soft panels, no ruled tables, no boxes inside boxes. `design.md` is the authority.
- Progress in the browser, with export and import, opt-in GitHub sync by personal token, opt-in chess.com import by username entered in Settings (never committed).
- Making the repository public is postponed.
- Next: replace Stockfish with a permissively licensed engine if the Caissa test passes, then migrate the system to Rust to drop the copyleft licences, module by module.

## Engine research (2026-12-15)

Licences read from each repository's licence file.
- Caissa: MIT, C++, networks MIT in a separate repository, 3628 on CCRL 40/15 (rank 15) by its own README of September 2026. No published WebAssembly build. The candidate to replace Stockfish.
- Other MIT engines: Altair (C++, 3476 on CCRL 40/15), akimbo (Rust, no further official releases).
- Copyleft, so not useful here: Viridithas, Reckless, Monty (AGPL); Black Marlin, Velvet, Carp, Stormphrax, Berserk, Obsidian, PlentyChess, Alexandria, Stockfish (GPL).
- Maia-2 is MIT with weights (93 MB, about 50 ms per move, ratings 1100 to 2000, needs an opening book for the first ten plies, plays below its label). Maia-3, used now, is AGPL (46 MB, 600 to 2400). See `docs/MAIA.md` and `docs/BOTS.md`.

## Migration brief

The plan in `docs/RUST_MIGRATION.md` must cover:
- An inventory, file by file, of what derives from Chesskit (AGPL) and what was written new for this project. Use git history against the `upstream` remote to decide, not memory.
- Clean-room rules: one role writes a behaviour specification (inputs, outputs, edge cases) from the running app and its tests; another implements from the specification only, without reading the Chesskit-derived source. A translation of that source would inherit its licence.
- Phase A (TypeScript, least change): the list of Chesskit-derived pieces to rewrite, in order; the engine swap (Caissa instead of Stockfish if the test passes, otherwise the fallback; Maia-2 instead of Maia-3 with the opening book for the first ten plies and a recalibrated ladder); every other licence checked (piece sets, fonts, icons, Lichess data, each dependency); what the repository's licence can become at the end.
- Phase B (Rust): which modules are worth moving and in what order, starting with the own engine Daro; the architecture (a Rust core compiled to WebAssembly under the web interface, against an interface written in Rust too) with a recommendation; an honest size estimate per module.
- For both phases: agent lanes, the model for each lane following the model policy in "How to continue", and a parity gate per piece: the new code must give the same results as the current code on recorded games and positions before it replaces it.
- Risks and what cannot be guaranteed, the legal side above all. This is not legal advice.

## Log

- 2026-12-27. Owner feedback after the merge. **Menu**: five study entries became three. My games holds Games and Coach, Openings holds Repertoire and Explorer, as tabs that say what each is for (`SectionTabs`, `navConfig.ts`); Analysis stays. Routes did not change. **Sidebar**: light in light mode (`baize`), current place in soft green. **Sound**: short dry tock made of 34 unrelated resonances (`soundSynth.ts`), chosen by the owner by ear among four; do not retune it without asking. **Photographs**: light mode has its own six, lit by day on the colour of the page (`public/scenes/*-day.webp`, `render.js?day=1`), so no dark band sits on a light page; the action there is green. **Removed**: the former illustrations and their `illo-*` tokens.
- 2026-12-27. Owner request, on branch `feat/coach`: a new look and three new places. **Look**: `design.md` rewritten (open pages instead of cards, Old Standard and Libre Franklin, green cloth and boxwood, six photographs rendered by our own path tracer in `scripts/scenes`, no side lines, no cartoon art). **Movement**: view transitions, page arrival, shared classes in `motion.css`. **Sound**: a wooden piece on a wooden board, seven sounds with four takes each, volume in Settings. **New**: `/coach` (`docs/INSIGHTS.md`) with background review, `/repertoire` (`docs/REPERTOIRE.md`), the Ctrl K search. PGN files with Windows line endings no longer keep a stray character in their comments. The former spot illustrations are still in the kit but no screen uses them.
- 2026-12-16 19:40 UTC. Owner request: the app is renamed Open Chess for its public repository (cgalvaro/open-chess). UI, meta, manifest, share image, docs, package name and PGN headers renamed; games saved as Chess.daro are still recognised as the app's own. Storage keys, IndexedDB name and sync/export format ids keep `chessdaro`/`chess.daro` so existing data and sync keep working. Parity goldens a03, a04 and a09 updated only at the name values (17/17 pass); the UI parity baselines still hold the old page titles. Lint and 1,502 tests pass.
- 2026-12-16 16:00 UTC. Owner request: accuracy summary now follows the verdict at every height (visible without scrolling at 1440x900 and 1280x800; on short screens the engine block is what scrolls; `design.md` updated). Share image `public/og-image.png` (1200x630, from the tokens, `scripts/build-og-image.ts`) with Open Graph and Twitter tags; set `NEXT_PUBLIC_SITE_URL` at build time when the app goes public so the image URL is absolute. Lint and 1,502 tests pass.
- 2026-12-16 15:05 UTC. Known issues pass. Storage (`d8bcaf8`): Lichess games deduplicated by game id, `playSession` registered and documented, Lichess usernames lowercased in the request (departs from spec A08 line 180; parity still passes); review activity and the home rated-game count were already fixed. UI: one `EngineLine`, seven move rows under 940 px, eval bar resets, ladder strict-mode double session and reload-loses-match-line fixed, "Open in analysis" on Lichess puzzles, explorer bar figures, green icons and maskable icon from the tokens, `/dev` out of offline routes, hidden h1 on /puzzles. Lint, 1,500 tests, build and parity UI pass (routes and offline differ only by the new h1).
- 2026-12-16 14:12 UTC. A15d done: Maia-2 measured against native Stockfish 17 (200 games per request, 1100 to 2000), `MAIA_ELO_MAP` refitted, Ines and Nadia moved to Daro; `docs/BOTS.md` and `docs/MAIA.md` updated; lint and 1,482 tests pass. Not run: the S-play offline check with the new map. The plan's last module is done; the scheduled continuation is disabled.
- 2026-12-16 13:06 UTC. B1f done (`742ea58`): Daro runs only on Rust/WASM (TS engine and backend setting removed); 2.6 to 2.8x faster in Chromium; calibration at 600, 1200 and 2000 through WASM within the TS error bars; offline cache keyed by content hash, Daro binary warmed; Pip, Mara, Theo, Kasper and Sable play online and offline. D2 recorded: T2 and T3 do not hold, so B2 and B3 are not run and Phase B ends with B1. Running: the pending Maia-2 ladder recalibration (A15d) with the native Stockfish now available; the scheduled continuation is disabled after it.
- 2026-12-16 12:25 UTC. B1d done: Daro's human model in Rust; with V8's fdlibm `log` and `cos` ported, 22,500 of 22,500 level moves identical to TS (levels 400 to 2000, 500 positions, 5 seeds), levels test passes through WASM, Pip, Mara and Theo play legal moves with the wasm backend in Chromium. Next: B1f (switch the default to wasm, calibration through WASM, offline cache check, delete the TS engine).
- 2026-12-16 11:44 UTC. B1c done: Daro search in Rust identical to TS on 3,000 searches (500 FX-POS positions, depths 1 to 6, best move, score, PV and node counts; parity b1c exact). Speed on the 50-position bench: WASM 1.58M nodes/s against TS 0.60M in Chromium (2.63x), 2.51x in Node, after integer-identical evaluation and legality optimisations. Full-strength requests through the wasm backend now use the real search; levels below 2350 still need B1d. Next: B1d human model.
- 2026-12-16 11:07 UTC. B0 done (`2ddbe43`): Rust workspace, Daro WASM skeleton behind `engine.daroBackend` (default ts), TS baseline about 550k nodes/s in Node and Chromium. Phase A follow-ups done (`8d84418`). B1a and B1b done: Rust board and evaluation identical to TS on every FX-POS position and FX-GAMES ply (parity b1a and b1b exact); native perft about 5x TS, evaluation about 1.9x (the speed work for B1f is in evaluation). Not done: the environment setup script for Rust (needs the owner's approval prompt), `cargo deny` crate licence check, and the service worker keys `engines/` files by size (check before WASM becomes default). Next: B1c search.
- 2026-12-16 10:22 UTC. A17 done (`51167bf`): code licence MIT, README/COPYING/CONTRIBUTING written fresh, `npm run licences`; the derived list is empty. A18 verification passed (one medium tooling defect: the inventory script has no notion of replaced files; low: stale `/sub` board baselines, graph frame, icons not in the design colours, a cut row in the analysis move list at 1440x900, an early wrap on Home at 390, the slider marks expression, three lint warnings; log gaps). Phase A closed; Phase B started.
- 2026-12-16 09:39 UTC. A15 done (`2f1ac9e`): Maia-2 (MIT) replaces Maia-3 (AGPL); new encoding from the MIT maia2 code matches the MIT Python reference on 36 of 36 top moves (probabilities within 1e-6); plies 1 to 10 from book or explorer; ladder recalibration pending (needs a native Stockfish and about 240 games; commands in docs/BOTS.md), so Maia rungs may play below their labels until then. GitHub warns the 89 MB model is over its 50 MB recommendation (accepted, under the 100 MB limit). A14 done (`4fc5eef`): config files clean-room, identical printed configs and the same 644 exported files. Remaining derived: README, LICENCE, COPYING, CONTRIBUTING (A17, Opus, running: MIT for the code, Stockfish stays GPL as a separate component).
- 2026-12-16 09:30 UTC. Correction: the coordinator's log times between 04:52 and 09:15 UTC today had been estimated and were wrong; they now match the commit times.
- 2026-12-16 09:15 UTC. A9 to A13 done (`5e87a19`, `4dc5116`, `ddd3a99`, `38b8679`, `db6d8a1`): analysis glue, load-game dialog, board, analysis panels and engine settings, app shell, all clean-room with parity exact and UI scenarios equal in the DOM at `/` and `/sub` (screenshots differ only by a slightly larger board and the load button without its icon). Remaining derived paths: configuration files, README/licence texts and the Maia encoding. Running: A14 spec (Sonnet), A15 Maia-2 swap (Opus). Follow-ups after Phase A: restore the icon on "Load a game"/"Add a game"; slider accessible names (ids with spaces); `Panel` ignores `as`; evaluation bar should show no number without an evaluation; a Lichess game picked twice is stored twice; usernames used as typed in list URLs; empty `h1` on /puzzles; engine start failure shown only in the console.
- 2026-12-16 07:55 UTC. A16 done (`a18d8e9`): only permissive piece sets remain, chessnut is the new house set (design change recorded), synthesised sounds replace the Lichess AGPL ones, THIRD_PARTY_NOTICES.md written; test timeout raised to 30 s for slow engine tests. A8 done (`8e95598`): game import clean-room (Sonnet); daily chess.com games no longer show NaNh. Follow-up: an engine that cannot start is reported only in the console; show it in the interface. The `/sub` UI baselines still show the old piece set; re-record them at A13. A9 scrub plan committed, A9 implementer (Opus) running.
- 2026-12-16 07:26 UTC. A6 done (`5fd8201`): engine wrapper now `src/lib/uci` plus a new `useEngine` (clean-room, Opus); a06/a07 exact, live browser review and the analysis UI equal to the recordings; `src/lib/engine/` deleted; a09 re-recorded for one type surface. A7 closed by decision D1 = B-2 (done in A1); A7c not applied: with Stockfish kept, the top ladder rungs stay on Stockfish. Running: A8 spec (Sonnet), A9 spec (Opus), A16 asset licences (Sonnet).
- 2026-12-16 06:59 UTC. A5 done (`4efda89`): review maths now in `src/lib/review` (clean-room, Opus), a05 bit-identical in strict mode and the live browser review equal to the recording; derived engine helpers deleted. A6 spec signed off (decisions: stub cloud eval in the clean copy, engine shut down on unmount, two lifecycle fixes outside the goldens); A6 implementer (Opus) running.
- 2026-12-16 06:49 UTC. A4 done (`6f557e7`): `src/lib/chess.ts` rewritten clean-room (Opus implementer, 42 new tests); PGNs with evaluation glyphs or `%` lines now load through the tree parser (golden a04 and the analysis UI baseline re-recorded for exactly those two fixtures). Lint, 937 tests, parity 12/12, build pass. A5 implementer (Opus) and A6 spec writer (Opus) running. Noticed in the analysis scenario: the Saavedra study header shows "1895" among the rating texts (the Date year); to check later.
- 2026-12-16 06:28 UTC. A2 and A3 done (`712b32f`): first clean-room rewrites (types, stored formats, constants, utilities, storage hooks, three components), written by Sonnet implementers in clean copies from signed-off specs; parity a02 and a03 pass with the new adapters, lint, 895 tests and the build pass. Open: A3's jsdom hook tests were not written (the adapter covers the storage tables). A4 and A5 spec writers (Opus) started.
- 2026-12-16 06:11 UTC. A1 done (`753adb6`): only Stockfish 18 Lite remains, shipped with its GPL text and a source note; `public/engines` 384 MB to 7 MB; unused derived files and icon packs removed; a stored removed engine falls back to the default. Lint, 891 tests, parity 12/12 and the build pass. A2 and A3 spec writers (Sonnet, dirty side) started.
- 2026-12-16 05:55 UTC. A0 reviewed (Opus): exact-by-default tolerance policy per golden, per-item recording processes, richer a03/a05/a06/a08/a09 cases, export surface from the type checker; UI baselines and FX-WASM-REVIEW re-recorded on a fresh build (and `/sub`), reproduced twice. Decision: the old adapters stay out of the clean copy; the A6, A8 and A9 specs describe each scenario in words. Found: PGNs with the `+-` or `%` tokens fail to load (`saavedra`, `deep-nested` fixtures); fix during A4 as a documented deviation from parity.
- 2026-12-16 05:13 UTC. Phase A item A0 committed (`cd34f67`): fixtures, 12 deterministic goldens, UI and WASM review baselines, inventory (59 derived, 30 derived-but-rewritten, 422 new) and similarity scan (32 flags, 2 derived: `uciEngine.test.ts` mock and `settings/engine.tsx`, both already on the rewrite list). Opus review of the tolerances and re-record of the UI baselines on a fresh build running; A1 next.
- 2026-12-16 04:58 UTC. Verification defects V-1 to V-8 fixed, plus the review activity record; 881 tests pass. Queue item 1 closed. Phase A item A0 running.
- 2026-12-16 04:52 UTC. Final verification passed all 11 checks on `784c3df`; 1 medium and 8 low defects listed in `docs/worklog/verification.md`. Item 1 is done once V-1 to V-8 are fixed. Phase A item A0 started.
- 2026-12-16 04:30 UTC. All 34 final review findings fixed by three Opus lanes and pushed; lint, 884 tests and the build pass. The original session came back and pushed a partial patch of the same workspace fixes; not applied (the lane had redone and browser-checked WS-1 to WS-3), files removed. Final verification started.
- 2026-12-16 03:55 UTC. Coordinator took over item 1. The original review session failed at 22:29 UTC; its background workflow is lost. Of the 34 findings only TR-1 was started (`accountsStore.ts`, `syncedSettings.ts`, uncommitted state unknown). Baseline on this commit: 838 tests pass, lint has 3 prettier errors. Items 2 and 3 are done: `docs/CAISSA.md` (Caissa and Altair both rejected, Stockfish 18 lite stays as a separate GPL component, decision D1 = B-2) and `docs/RUST_MIGRATION.md` (Phase A 19 items, Phase B starts with Daro). Earlier coordinator notes: `docs/worklog/coordinator-notes.md`. Fix lanes started: workspace, training, platform.
- 2026-12-15 22:20 UTC. Lesson content pass finished: 77 of 77 lessons pass the verifier at depth 18 (borderline lines can still flip between runs, `italian-game.fried-liver` above all). The fix phase started (workspace and training fixers first, platform next). `out` is now excluded from the type check. Coordination moves to an Opus session; see "Who coordinates".
- 2026-12-15 22:30 UTC. Owner decision: do not stop between phases. After Phase A continue with Phase B on its own, in priority order, reporting numbers in "State" after each module.
- 2026-12-15 22:20 UTC. Owner decisions: split the migration into Phase A (licence-free in TypeScript, least change) and Phase B (Rust, later, decided after Phase A); use Sonnet for mechanical work and Opus only for delicate work. Queue and brief updated. Scheduled continuation now fires at 00:25, 05:25, 10:25, 15:25 and 20:25 Europe/Madrid.
- 2026-12-15 21:55 UTC. Work log created. Final review running: four reviewers done (34 findings), lesson content pass in progress, fixes and verification pending. Owner asked for scheduled continuation every five hours, then the Caissa test, the Rust plan and the migration module by module.
- 2026-12-15 21:10 UTC. Feature screens finished and pushed (`ce72e3b`). Full lint, 838 tests and the production build pass.
