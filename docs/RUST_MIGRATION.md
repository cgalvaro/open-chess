# Migration plan: licence-free in TypeScript (Phase A), then Rust (Phase B)

Written 2026-12-15 for queue items 3 to 6 of `docs/WORKLOG.md`. Executable item by item by subagents under the coordinator. This is an engineering plan, not legal advice (see "Risks").

## 0. Read this first

- Fork point: `git merge-base HEAD upstream/main` = `9622d50` ("MoveClassification turn bug fixed (#92)", 2026-05-08). It is also the current tip of `upstream/main`, so nothing upstream is newer than the fork.
- Goal of Phase A: no file in the shipped tree derives from Chesskit (AGPL-3.0), no copyleft engine, model or asset ships, and the repository can take a permissive licence. Same language, least change, the app working at every commit.
- Goal of Phase B: move to Rust only the computing modules where Rust pays off, starting with the own engine Daro. Phase B has no licence purpose; Phase A already delivers that.
- Start condition: Phase A touches `src/`, so it starts only once "Review handover" in `docs/WORKLOG.md` says DONE (queue item 1). Re-run the inventory (A0 step 1) at that moment: the review fixes may shift files. Plan by module; line numbers here are indicative only.
- From A0 on, never merge or cherry-pick from `upstream/*`. That would bring AGPL code back. Keep the remote only as evidence for the inventory and the similarity scan.
- Decision points, all marked **DECISION** below: D1 engine swap (reads `docs/CAISSA.md`), D2 Phase B continuation triggers. Record each decision in section 9 of this file and in the work log.

Numbers at a glance:

| | Files | Lines |
|---|---|---|
| Files outside `public/`, `docs/`, `.claude/`, `.hallmark/` | 508 | |
| Derived from Chesskit (verdict D) | 69 (49 in `src/`) | 4,030 in `src/` |
| Derived, mostly rewritten (verdict R) | 31 (29 in `src/`) | 4,262 in `src/`, of which 986 still blame to upstream commits |
| Regenerated from CC0 data (was a Chesskit file) | 1 (`src/data/openings.ts`) | 3,883 |
| Borderline new (verdict B) | 4 | 336 |
| New (verdict N) | 403 (360 in `src/`) | 55,778 in `src/` |
| Third-party-derived (not Chesskit) | 1 (`src/lib/bots/maia/encoding.ts`, Maia frontend GPL-3.0 and maia3 AGPL-3.0) | 188 |
| Phase A work items | 19 (A0 to A18) | about 30 to 38 agent-sessions |
| Phase B work items | B0, B1 (Daro); B2, B3 only on their triggers | Daro: about 7 to 10 sessions |

## 1. Inventory

### 1.1 Method (reproducible)

All from git, read-only, against `upstream/main` at `9622d50`. Scripts used live in the scratch folder; A0 turns them into `scripts/cleanroom/inventory.py`, so the result can be regenerated and shown.

1. Status per path: `git diff -M50% --name-status 9622d50 HEAD` (A added, M modified, D deleted) and an unchanged check per fork-point file. Result outside `public/` and `.claude/`: 424 added, 60 modified, 32 deleted, 41 unchanged.
2. Renames and copies: `git diff -M20% -C20% --find-copies-harder --name-status 9622d50 HEAD -- src scripts` finds none, so no added file is a moved upstream file.
3. Line sharing: non-trivial lines (trimmed, 14 characters or more, not import, comment or `} from` lines). For an M file, the share of its lines also present in its fork-point version. For an A file, the share of its lines present anywhere in the fork-point tree (excluding `openings.ts` and the lockfile), with the two upstream files that contribute most.
4. Blame: for each M file, the share of current lines that `git blame` attributes to a commit reachable from `9622d50` (18 commits).
5. Verdicts: U (byte-identical) or M with 50 % or more shared lines: **derived**. M below 50 %: **derived, mostly rewritten** (the file's lineage is upstream; the rewrite strategy depends on the blame share, see A-items). A with 20 % or more shared lines: **borderline**, inspected by hand. Otherwise **new**. The shared lines found in new files were read for the top cases (`play/panel.tsx`, `analysis/review/index.tsx`, `settings/engine.tsx`, `BotMark.tsx`): they are MUI boilerplate (`display: "flex"`, `variant="outlined"`) and atom names, except where noted.

Evidence notation below: `U` unchanged; `M a/b` modified, a = % of non-trivial lines shared with the fork-point version, b = % of lines blamed to upstream commits; `A s%` added, s = % of non-trivial lines found anywhere upstream (shown only when 10 % or more).

Borderline cases, decided by hand:
- `src/sections/settings/engine.tsx` (A 33 %): its engine select block repeats the select code of the deleted `play/gameSettings/gameSettingsDialog.tsx` and of `engineSettingsDialog.tsx`. Treat as derived: rewrite in A11.
- `src/lib/errors.ts` (A 50 % of 6 lines): same signature as the deleted `lib/sentry.ts` `logErrorToSentry`. Trivial; rewrite in A3.
- `src/sections/settings/about.tsx` (A 23 %): shares only a link to the Chesskit repository and `target`/`rel` attributes. New; its credits text changes in A17.
- `src/sections/ladder/BotMark.tsx` (A 29 % of 28 lines): shared lines are `pieceSet` atom reads and style keys. New.
- `src/data/openings.ts` (M 0/0): path from upstream, content regenerated by `scripts/build-openings.ts` from lichess-org/chess-openings (CC0). No Chesskit text left. Keep.
- `src/lib/bots/maia/encoding.ts`: new to this project but its own header says it derives from CSSLab/maia-platform-frontend (GPL-3.0) and CSSLab/maia3 (AGPL-3.0). Replaced in A15.
- Files with a low line share can still derive in structure or by paraphrase. A0 adds a fuzzy similarity scan (token k-grams, winnowing) of every new file against every upstream file in all upstream history; anything it flags gets a verdict by hand and, if derived, joins the rewrite list.

### 1.2 Full list, grouped by folder

`docs/` (14 files) and `.hallmark/` are new. `.claude/skills/hallmark/` (187 files) is the vendored Hallmark skill, MIT (`.claude/skills/hallmark/LICENSE`), development only, not shipped.

- repository root: **derived**: .dockerignore (U), .eslintrc.json (U), .gitattributes (U), .prettierrc (U), CONTRIBUTING.md (U), COPYING.md (U), LICENCE (U), cdk.json (U), next.config.ts (M 80/91), package.json (M 65/67), tsconfig.json (M 95/95); **derived, mostly rewritten**: .gitignore (M 30/69), README.md (M 0/20); new: CLAUDE.md, design.md, vitest.config.ts
- `.github/workflows/`: new: sync-chesscom.yml
- `assets/`: **derived**: showcase.png (U)
- `cdk/`: **derived**: app-stack.ts (U), app.ts (U)
- `docker/`: **derived**: Dockerfile (U), docker-compose-dev.yml (U), docker-compose-prod.yml (U), nginx.default.conf (U)
- `docker/certs/`: **derived**: chesskit.org.key.autosigned (U), chesskit.org.pem.autosigned (U)
- `scripts/`: new: build-explorer.ts, build-icons.mjs, build-openings.ts, build-puzzles.ts, copy-ort.mjs, fetch-chesscom.mjs, generate-sw.mjs, generate-sw.test.mjs, sw-template.js, verify-lessons.ts
- `scripts/data/`: new: explorerAggregate.ts, pgnScan.ts, scanWorker.ts, stream.ts
- `scripts/lessons/`: new: build-lessons.ts, engine-cache.ts, explore.ts, report.md, stockfish.ts, verify-core.ts
- `scripts/lessons/courses/`: new: black-e5.ts, caro-kann.ts, endgame-basics.ts, french-defence.ts, index.ts, italian-game.ts, kings-indian.ts, london-system.ts, opening-principles.ts, qgd-black.ts, queens-gambit.ts, ruy-lopez.ts, scotch-game.ts, sicilian-defence.ts, tactics-basics.ts
- `scripts/maia/`: new: calibratePredict.ts, nodeSession.ts, uci.ts, validate-maia2.ts
- `src/`: **derived**: constants.ts (M 80/88)
- `src/components/`: **derived**: NavLink.tsx (M 83/91), slider.tsx (M 64/64); **derived, mostly rewritten**: LinearProgressBar.tsx (M 23/22), pageTitle.tsx (M 0/43)
- `src/components/board/`: **derived**: states.ts (M 67/70); **derived, mostly rewritten**: capturedPieces.tsx (M 14/16), evaluationBar.tsx (M 18/24), index.tsx (M 15/15), playerHeader.tsx (M 18/19), squareRenderer.tsx (M 7/5); new: BoardPlayground.tsx, geometry.test.ts, geometry.ts, overlay.tsx, promotionPicker.tsx (11%), types.ts, useAvailableSize.ts
- `src/components/ui/`: new: DataTable.tsx, EmptyState.tsx, EngineLine.tsx, EvalChip.tsx, KeyHint.tsx (13%), MiniBoard.tsx, MoveSequence.tsx, MoveText.tsx, PageHeader.tsx, Panel.tsx, Progress.tsx (16%), QualityBadge.tsx, ResultTile.tsx, RowList.tsx, Section.tsx (15%), StatTile.tsx, StatusChip.tsx, Typography.tsx, UiIcon.tsx, WeekStrip.tsx, index.ts, san.test.ts, san.ts
- `src/data/`: **regenerated**: openings.ts (M 0/0; rebuilt by `scripts/build-openings.ts` from CC0 data, no Chesskit text left)
- `src/hooks/`: **derived**: useAtomLocalStorage.ts (M 81/75), useChessActions.ts (U), useDebounce.ts (U), useEngine.ts (U), useGameData.ts (U), useLocalStorage.ts (M 83/79), usePlayersData.ts (M 88/90), useScreenSize.ts (U); **derived, mostly rewritten**: useGameDatabase.ts (M 29/39)
- `src/lib/`: **derived**: chess.ts (M 97/97), chessCom.ts (M 84/74), helpers.ts (U), lichess.ts (M 90/85), math.ts (U), object.ts (U), sounds.ts (M 91/91); **borderline**: errors.ts (A 50%); new: assetPath.ts, icons.generated.ts, icons.ts
- `src/lib/bots/`: new: base.ts, book.test.ts, book.ts, bots.test.ts, daroBot.ts, hooks.test.tsx, hooks.ts, index.ts, ladder.test.ts, ladder.ts, maiaBot.ts, match.test.ts, match.ts, position.ts, record.test.ts, record.ts, stockfishBot.ts, testing.ts, thinking.test.ts, thinking.ts, types.ts
- `src/lib/bots/maia/`: new: assetCache.test.ts, assetCache.ts, client.test.ts, client.ts, encoding.test.ts, encoding.ts (**third-party-derived**: its header says it derives from CSSLab maia-platform-frontend, GPL-3.0, and maia3, AGPL-3.0), maia.worker.ts, model.test.ts, model.ts, predict.ts, protocol.ts, sampling.test.ts, sampling.ts, status.ts
- `src/lib/chesscom/`: new: chesscom.test.ts, client.ts, fixtures.ts, importer.ts, index.ts, mapGame.ts, script.test.ts, summary.ts, types.ts
- `src/lib/engine/`: **derived**: shared.ts (U), stockfish11.ts (U), stockfish16.ts (U), stockfish16_1.ts (U), stockfish17.ts (U), stockfish17_1.ts (U), stockfish18.ts (U), uciEngine.ts (M 96/96), worker.ts (M 97/97)
- `src/lib/engine/helpers/`: **derived**: accuracy.ts (U), estimateElo.ts (U), moveClassification.ts (M 99/99), parseResults.ts (U), winPercentage.ts (U)
- `src/lib/engines/daro/`: new: README.md, board.test.ts, board.ts, client.test.ts, client.ts, daro.worker.ts, engine.ts, eval.ts, fuzz.test.ts, human.ts, index.ts, levels.test.ts, match.ts, protocol.ts, rng.ts, search.test.ts, search.ts
- `src/lib/engines/daro/calibrate/`: new: calibrate.ts
- `src/lib/explorer/`: new: build.test.ts, explorer.test.ts, index.ts, key.ts, lookup.ts, path.test.ts, path.ts, stats.ts, types.ts, userGames.ts, userStore.ts
- `src/lib/home/`: new: home.test.ts, nextAction.ts, recentGames.ts, streak.ts
- `src/lib/lessons/`: new: build.test.ts, build.ts, catalogue.test.ts, catalogue.ts, catalogueWalk.test.ts, content.test.ts, hooks.test.tsx, hooks.ts, index.ts, learnPlan.test.ts, learnPlan.ts, loaders.test.ts, loaders.ts, player.test.ts, player.ts, progress.test.ts, progress.ts, recall.test.ts, recall.ts, srs.test.ts, srs.ts, testFixtures.ts, textMoves.test.ts, textMoves.ts, types.ts, validate.test.ts, validate.ts, verifier.test.ts
- `src/lib/offline/`: new: index.ts
- `src/lib/openings/`: new: index.ts, openings.test.ts, search.test.ts, search.ts
- `src/lib/puzzles/`: new: attempts.ts, catalog.ts, format.ts, index.ts, loader.ts, mistakes.test.ts, mistakes.ts, puzzles.test.ts, query.ts, rating.ts, recommend.ts, san.ts, select.ts, srs.ts, state.ts, themes.ts, training.test.ts, types.ts (12%)
- `src/lib/rating/`: new: glicko2.test.ts, glicko2.ts, history.test.ts, history.ts, index.ts
- `src/lib/storage/`: new: collections.ts, db.ts, deviceId.ts, events.ts, exportImport.test.ts, exportImport.ts, games.test.ts, games.ts, hardening.test.ts, hooks.test.tsx, hooks.ts, ids.ts, index.ts, merge.test.ts, merge.ts, names.ts, persist.ts, records.test.ts, records.ts, testing.ts, types.ts
- `src/lib/sync/`: new: config.ts, encoding.ts, engine.test.ts, engine.ts, fakeGitHubApi.ts, fakeRemote.ts, github.test.ts, github.ts, hardening.test.ts, index.ts, layout.ts, remote.ts, service.test.ts, service.ts
- `src/lib/tree/`: new: README.md, adapters.test.ts, adapters.ts, chessjs.test.ts, chessjs.ts, errors.ts, index.ts, nag.ts, navigation.test.ts, navigation.ts, pgn.test.ts, pgn.ts, position.ts, render.test.ts, render.ts, tree.test.ts, tree.ts, types.ts
- `src/lib/tree/fixtures/`: new: black-to-move.pgn, deep-nested.pgn, lichess-export.pgn, opera-annotated.pgn, promotions-castling.pgn, saavedra.pgn
- `src/pages/`: **derived**: _app.tsx (M 62/53); **derived, mostly rewritten**: _document.tsx (M 22/37), database.tsx (M 20/41), index.tsx (M 0/0); new: analysis.tsx, explorer.tsx, games.tsx, puzzles.tsx, settings.tsx (10%)
- `src/pages/dev/`: new: board.tsx, ui.tsx
- `src/pages/learn/`: new: index.tsx, lesson.tsx
- `src/pages/play/`: new: game.tsx, index.tsx
- `src/sections/analysis/`: **derived, mostly rewritten**: states.ts (M 9/8); new: explorerSection.tsx, reviewText.test.ts, reviewText.ts, ui.tsx (16%), workspace.tsx
- `src/sections/analysis/board/`: **derived, mostly rewritten**: index.tsx (M 47/50)
- `src/sections/analysis/hooks/`: **derived**: useCurrentPosition.ts (M 84/88); new: useBoardKeys.ts (17%), useLinkedPosition.ts (10%)
- `src/sections/analysis/moveTree/`: new: commentEditor.tsx (13%), comments.test.ts, comments.ts (12%), index.tsx, moveActionsMenu.tsx, moveButton.tsx (10%)
- `src/sections/analysis/panelBody/analysisTab/engineLines/`: **derived, mostly rewritten**: index.tsx (M 18/18), lineEvaluation.tsx (M 17/15)
- `src/sections/analysis/panelBody/classificationTab/`: **derived, mostly rewritten**: index.tsx (M 0/5)
- `src/sections/analysis/panelBody/classificationTab/movesClassificationsRecap/`: **derived, mostly rewritten**: classificationRow.tsx (M 42/45), index.tsx (M 49/48)
- `src/sections/analysis/panelBody/graphTab/`: **derived**: types.ts (M 100/90); **derived, mostly rewritten**: index.tsx (M 34/38), tooltip.tsx (M 25/51)
- `src/sections/analysis/panelHeader/`: **derived**: analyzeButton.tsx (M 72/74); **derived, mostly rewritten**: index.tsx (M 4/7), loadGame.tsx (M 32/39)
- `src/sections/analysis/panelToolbar/`: **derived, mostly rewritten**: index.tsx (M 2/6), saveButton.tsx (M 24/12); new: useBoardNavigation.ts
- `src/sections/analysis/review/`: new: index.tsx (12%), useJumpToClassification.ts
- `src/sections/appServices/`: new: chessComPolicy.test.ts, chessComPolicy.ts, chessComSync.ts, index.tsx, states.ts
- `src/sections/engineSettings/`: **derived**: arrowOptions.tsx (M 71/68); **derived, mostly rewritten**: engineSettingsDialog.tsx (M 46/39)
- `src/sections/explorer/`: new: ExplorerPage.tsx, ExplorerPanel.tsx, MovesList.tsx, OpeningSearch.tsx, PositionMoves.tsx, ResultBar.tsx, hooks.ts (11%), index.ts, states.ts
- `src/sections/games/`: new: GamesPage.tsx, GamesTable.tsx, gameSummary.test.ts, gameSummary.ts, keyMoment.ts, useGameSummaries.ts
- `src/sections/home/`: new: HomePage.tsx, KeyMoment.tsx, NextUp.tsx (10%), Progress.tsx, RecentGames.tsx, TodayPlan.tsx, parts.tsx, positions.ts
- `src/sections/home/hooks/`: new: index.ts, types.ts, useHomeData.ts, useKeyMoment.ts
- `src/sections/ladder/`: **borderline**: BotMark.tsx (A 29%); new: CustomGameDialog.tsx (14%), LadderList.tsx (10%), LadderPage.tsx, MatchStrip.tsx (14%), NextOpponent.tsx (15%), RatingSummary.tsx, hooks.ts, labels.test.ts, labels.ts, seed.test.ts, seed.ts
- `src/sections/layout/`: **derived, mostly rewritten**: index.tsx (M 2/7); new: BrandMark.tsx, MobileNav.tsx (10%), SideNav.tsx, StatusLine.tsx (10%), ThemeToggle.tsx, navConfig.ts, navItem.tsx, useShellStatus.ts (11%)
- `src/sections/learn/`: new: CourseRow.tsx, CourseView.tsx, LibraryPage.tsx, MoveProse.tsx, NextStep.tsx, data.ts, hooks.ts, index.ts, links.ts, states.ts, words.ts
- `src/sections/learn/lesson/`: new: LessonPanel.tsx, LessonWorkspace.tsx, RecallResult.tsx (12%), useLessonKeys.ts, useLessonPlayer.ts
- `src/sections/loadGame/`: **derived**: chessComInput.tsx (M 74/69), gamePgnInput.tsx (M 54/43), lichessInput.tsx (M 76/72), loadGameButton.tsx (M 62/65); **derived, mostly rewritten**: loadGameDialog.tsx (M 40/46)
- `src/sections/loadGame/gameItem/`: **derived, mostly rewritten**: index.tsx (M 19/23)
- `src/sections/play/`: **derived**: states.ts (M 100/80); **derived, mostly rewritten**: board.tsx (M 12/14); new: moves.tsx (11%), newSession.test.ts, newSession.ts, panel.tsx (12%), session.test.ts, session.ts, sessionStore.ts, usePlayController.ts, workspace.tsx
- `src/sections/puzzles/`: new: MistakeList.tsx, PuzzleEmpty.tsx, PuzzlePanel.tsx, PuzzlesPage.tsx, RatingPanel.tsx, ReviewList.tsx, TrainingControls.tsx, data.ts, hooks.ts, index.ts, states.ts, usePuzzleKeys.ts, usePuzzlePlayer.ts
- `src/sections/settings/`: **borderline**: about.tsx (A 23%), engine.tsx (A 33%); new: accounts.tsx, accountsStore.test.ts, accountsStore.ts (12%), appearance.tsx, data.tsx, parts.tsx (11%), sync.tsx, syncedSettings.ts
- `src/theme/`: new: AppThemeProvider.tsx (12%), boardAppearance.ts, cssVars.ts, global.css, globalStyles.ts, index.ts, muiTheme.ts, notation.ts, themeMode.ts, tokens.test.ts, tokens.ts
- `src/types/`: **derived**: chessCom.ts (U), engine.ts (U), enums.ts (U), eval.ts (U), game.ts (U), lichess.ts (U)

### 1.3 `public/` assets

| Folder | Files | Origin and evidence | Licence | Verdict and item |
|---|---|---|---|---|
| `engines/` | 35, 384 MB | Present and unchanged since `9622d50` | Stockfish 11 to 18: GPL-3.0 | Third-party copyleft. 11 to 17.1 removed in A1; 18 replaced in A7 |
| `piece/` | 492, 41 sets | Present and unchanged since `9622d50` | Per set, from `COPYING.md`: MIT, Apache-2.0, CC0, CC BY, CC BY-SA, CC BY-ND, CC BY-NC-SA, GPLv2+, GPLv3+, AGPLv3+, "freeware", unknown; `governor` and `kosal` are not listed at all | A16 |
| `sounds/` | 3 | Unchanged since `9622d50` | Lichess, AGPL-3.0 (per `COPYING.md`) | Replace in A16 |
| `icons/` | 10 PNG | Unchanged since `9622d50`; no reference in `src/` | Chesskit, AGPL-3.0 | Unused: delete in A1 |
| `social-networks-1200x630.png` | 1 | Unchanged; no reference | Chesskit | Unused: delete in A1 |
| `favicon*.png`, `favicon.ico`, `android-chrome-*.png`, `apple-touch-icon.png` | 6 | Same paths as upstream, binaries replaced after the fork; `favicon.svg` added | New | Confirm visually in A18 that none is the Chesskit logo |
| `site.webmanifest` | 1 | Modified; now mostly new JSON | Functional data | Rewrite in A14 |
| `maia/` | 6 | Added after the fork | Maia-3 model AGPL-3.0; `all_moves_maia3.json` copied from the GPL-3.0 frontend; `ort/` is onnxruntime-web, MIT, copied from `node_modules` at build | A15 |
| `puzzles/`, `explorer/`, `openings/` | 278 | Built by `scripts/build-*.ts` from Lichess puzzle database, broadcast database and chess-openings | CC0 | Keep |
| `lessons/` | 78 | Built by `scripts/lessons/build-lessons.ts` from the project's own courses | Own | Keep |

## 2. Clean-room rules

Why: a translation or close paraphrase of Chesskit source inherits its licence. Behaviour, formulas, data formats and protocols are not expression; a new implementation written only from a behaviour description is independent work. The rules make that provable later.

Roles (always different sessions; a session that held derived source in its context never implements):

- **Spec writer (dirty side).** Writes `docs/cleanroom/specs/<item>.md`. Primary sources: the running app, the parity goldens from A0, the project's own tests, `docs/AUDIT.md` (itself a description of Chesskit behaviour), public references (UCI protocol, Lichess API docs, lichess.org accuracy page, chess.js docs). It may open derived source only to settle a behaviour question, and records each such read in the item log. A spec contains: purpose; public interface (function names and types that new code already calls, stored field names, localStorage keys, URL parameters, file formats: these are interfaces and must stay for compatibility); behaviour as rules and tables; formulas and numeric constants (functional facts, each marked "observed" or with its public source); edge cases; the golden set that checks it. A spec contains no code, no pseudo-code that mirrors the source line by line, no internal helper names, no comments copied from the source.
- **Spec reviewer (coordinator).** Checks the spec against a checklist (no code blocks other than type signatures of the public interface, no copied comments, no internal structure), signs it off in the item log with the spec's commit hash.
- **Implementer (clean side).** Works in a clean copy, never in `/home/user/Chess.daro`. Reads only: the spec, new (non-derived) files, public docs, and golden outputs. Writes the new module, its unit tests and `parity/adapters/<item>.new.ts`.
- **Verifier.** Runs the parity gate and the checks in "Done", reads the implementer's read manifest, then the coordinator integrates and commits.

Clean copy, built by the coordinator per item (git read-only):

```sh
ITEM=A05; DEST=/tmp/cleanroom/$ITEM
rm -rf "$DEST" && mkdir -p "$DEST"
git -C /home/user/Chess.daro archive HEAD | tar -x -C "$DEST"
cd "$DEST" && xargs -a docs/cleanroom/derived-files.txt rm -rf -- && rm -f docs/AUDIT.md
node scripts/cleanroom/scrub.mjs --plan docs/cleanroom/scrub/$ITEM.json   # only for scrub-and-refill files
ln -s /home/user/Chess.daro/node_modules node_modules
```

The copy has no `.git`, so no derived history is reachable. `derived-files.txt` lists every path with verdict D, R or borderline-derived that has not been replaced yet, plus `src/lib/bots/maia/encoding.ts`. Order the items (section 4) so that each item's derived dependencies are already replaced; the copy then type-checks.

Two rewrite strategies:

- **Full rewrite** for every D file and every R file whose blame share is 25 % or more: the file is absent from the clean copy; the implementer writes it from the spec.
- **Scrub and refill** for R files below 25 % blame share (`components/board/{index,capturedPieces,evaluationBar,playerHeader,squareRenderer}.tsx`, `engineLines/{index,lineEvaluation}.tsx`, `classificationTab/index.tsx`, `panelHeader/index.tsx`, `panelToolbar/{index,saveButton}.tsx`, `analysis/states.ts`, `layout/index.tsx`, `play/board.tsx`, `loadGame/gameItem/index.tsx`, `LinearProgressBar.tsx`, `README.md`, `pages/index.tsx`): `scripts/cleanroom/scrub.mjs` (A0) removes every line blamed to a commit reachable from `9622d50`, plus any line whose normalised edit similarity to a removed upstream line of the same file's fork-point version is 0.6 or more, and leaves `/* CLEANROOM GAP n: spec §x */`. The spec describes what each gap must do. The implementer fills the gaps. If the owner prefers maximum safety, switch any of these to full rewrite (about +1 session each for the large ones).

Records, so this can be shown later (all committed):

- `docs/cleanroom/README.md`: these rules, verbatim.
- `docs/cleanroom/derived-files.txt`: the denylist, generated by `scripts/cleanroom/inventory.py` with the commit it was computed at; each replaced path moves to a "replaced" section with the replacing commit.
- `docs/cleanroom/specs/<item>.md`: the specs, with the reviewer's sign-off line.
- `docs/cleanroom/log/<item>.md`: spec writer session id and model; derived files the spec writer opened and why; spec commit; implementer session id and model; the clean copy's manifest (sha256 of the file list); the implementer's read manifest (every path it read or searched, from its transcript, with sha256 of each file) and the check that none is in the denylist or outside the clean copy; parity report path; integrating commit.
- `parity/reports/<item>.json`: the gate output.
- After A18, the similarity scan report `docs/cleanroom/similarity-final.json`.

The implementer brief always contains: "You are the clean-room implementer for item X. Work only inside `/tmp/cleanroom/X`. Do not open `/home/user/Chess.daro`, any path in `docs/cleanroom/derived-files.txt`, upstream Chesskit on the web, or git history. If the spec is unclear, stop and report the question; do not look for the answer in old code."

Daro, the storage layer, the tree, the bots and every other new module are the project's own: Phase B ports them with full access to their source. Clean-room rules apply only to what derives from Chesskit (and, in A15, from the GPL Maia frontend).

## 3. Lanes, models and the parity framework

### 3.1 Lanes

Model policy from `docs/WORKLOG.md`: Sonnet for mechanical work, Opus where a mistake is costly or the problem hard (engine and search, review maths, storage merge and sync, architecture, final verification). Never a model costlier than Opus. Subagents never run git; the coordinator commits.

| Lane | Model | Owns (writes) | Items |
|---|---|---|---|
| COORD | Opus | commits, `docs/WORKLOG.md` (once handover is DONE), `docs/cleanroom/log/**`, clean copies, the shared hot files below | all |
| SPEC | Sonnet; Opus for A4, A5, A6, A9 | `docs/cleanroom/specs/**`, `parity/adapters/*.old.ts` | each item, before its implementer |
| PARITY | Sonnet, Opus review of tolerances | `parity/**` except `adapters/*.new.ts`, `scripts/parity/**`, `scripts/cleanroom/**`, `vitest.parity.config.ts` | A0, B0 |
| CORE | Opus | the item's new module under `src/lib/**` and its importers listed in the item | A4, A5, A6, A7, A9 |
| UI | Sonnet | the item's files under `src/components/**`, `src/sections/**`, `src/pages/**` | A10, A11, A12, A13 |
| DATA | Sonnet | `src/types/**`, `src/lib/{helpers,math,errors,sounds,lichess}.ts`, `src/lib/chessCom.ts`, `src/hooks/**` of A2, A3, A8 | A2, A3, A8 |
| BOTS | Opus | `src/lib/bots/**`, `public/maia/**`, `scripts/maia/**` | A15 |
| ASSETS | Sonnet | `public/piece/**`, `public/sounds/**`, `src/sections/settings/appearance.tsx`, `THIRD_PARTY_NOTICES.md` | A16 |
| CONFIG | Sonnet | root config files of A14 | A1, A14 |
| VERIFY | Opus | read-only, writes only reports under `parity/reports/` | gate of A5, A6, A7, A9, A17, A18 |

Shared hot files, edited only by COORD between items, on a lane's written request: `package.json`, `package-lock.json`, `src/constants.ts` (after A2), `src/types/enums.ts` (after A2), `src/lib/bots/ladder.ts`, `scripts/generate-sw.mjs`, `docs/WORKLOG.md`.

### 3.2 Parity framework (built in A0, used by every item)

Goldens are recorded once from the current code, before any derived file is removed. If A0 is skipped, parity can never be shown. Hard rule.

Fixture sets, committed under `parity/fixtures/`:

| Id | Content | Size | Source |
|---|---|---|---|
| FX-GAMES | 50 games: the 6 PGNs in `src/lib/tree/fixtures/`, 20 games from `src/lib/chesscom/fixtures.ts`, 24 seeded Daro self-play games (levels 600, 1200, 2000; seeds 1 to 8, `getDaroMove` with `nodes` caps so they are deterministic) | about 4,000 positions | own and fixture data |
| FX-POS | 1,000 puzzle start positions sampled deterministically across all rating bands of `public/puzzles`, every position of FX-GAMES, 40 hand-written edge positions (mate, stalemate, promotion each piece, en passant, every castling-rights mix, 50-move and repetition draws, insufficient material, check evasion) | about 5,000 FENs | CC0 and own |
| FX-EVALS | raw UCI output (`info` lines and `bestmove`) per FX-GAMES position at depth 14, MultiPV 3, one thread, `ucinewgame` per game | one JSON per game | recorded once with native Stockfish 18 (`STOCKFISH_PATH`, a development tool, not shipped) |
| FX-WASM-REVIEW | the review result of 6 FX-GAMES games produced in headless Chrome by the current app (`UciEngine.evaluateGame`, Stockfish 18 lite, 1 worker, depth 12, MultiPV 3) | 6 JSON | recorded from the served `out/` build |
| FX-HTTP | chess.com archive responses (from `src/lib/chesscom/fixtures.ts`), Lichess `games/user` NDJSON and `game/export` PGN samples hand-written from the Lichess API docs | about 10 files | no network |
| FX-STORE | a fake-indexeddb store seeded with 12 saved games (with `GameEval`), ladder games, rating events, puzzle attempts, lesson progress; its `exportAll()` output | 1 JSON | own code |
| FX-UI | playwright-core scenarios driving `/usr/bin/google-chrome` against `out/` served on localhost: S-board, S-analysis, S-import, S-play, S-routes, S-offline (section 4 names their steps); baseline screenshots at 390 and 1440 px, light and dark | 6 scenarios | own |

Commands (added to `package.json` in A0):

- `npm run parity:record -- <item|all>` runs `scripts/parity/record.ts`, which calls `parity/adapters/<item>.old.ts` over the fixtures and writes `parity/golden/<item>.json` with the commit hash it ran at.
- `npm run parity -- <item>` runs `vitest run --config vitest.parity.config.ts parity/<item>`: compares `parity/adapters/<item>.new.ts` against the golden. Writes `parity/reports/<item>.json`.
- `npm run parity:ui -- <scenario>` runs `node scripts/parity/ui.mjs`: builds nothing; expects a fresh `npm run build`, serves `out/` with base path `/` and again under `/sub`, runs the scenario, saves DOM-observable results and screenshots, diffs them against the A0 baseline.
- `npm run parity:engine -- --engine <name>` runs `node scripts/parity/engine-agreement.mjs` (A7).
- `npm run cleanroom:inventory` and `npm run cleanroom:similarity` run the inventory and the fuzzy scan.

The main `npm test` keeps its current include list; `npm run parity -- all` must also stay green after every item (regression).

### 3.3 Every item's done criteria (in addition to its own)

1. `npm run lint`, `npm test`, `npm run build` clean.
2. `npm run parity -- <item>` green, and `npm run parity -- all` still green for completed items.
3. The UI scenarios named by the item pass on the served build, also under `/sub`.
4. The replaced derived files are deleted in the same commit as the switch; no import of them remains (`grep` check in the report); `derived-files.txt` updated.
5. `docs/cleanroom/log/<item>.md` complete.
6. COORD has committed, pushed, and written one line in the work log "Log" and the numbers in "State".

## 4. Phase A work items

Order and parallel tracks:

```
A0 -> A1 -> A2 -> A3 --+--> A4 -> A5 -> A6 -> A7 --+
                       +--> A8 --------------------+--> A9 -> A10 -> A11 -> A12 -> A13 -> A14 -> A17 -> A18
                       +--> A15 (top rungs wait for D1 in A7) ----------------------------^
                       +--> A16 -----------------------------------------------------------^
```

Format: lane and model; inputs; outputs; parity gate; done (beyond section 3.3); size.

**A0. Parity harness, goldens, clean-room tooling.** PARITY (Sonnet), Opus review of tolerances and the golden list. Inputs: this plan; current code (the adapters `*.old.ts` call it as a black box). Outputs: `scripts/cleanroom/{inventory.py,scrub.mjs,similarity.ts}`, `docs/cleanroom/{README.md,derived-files.txt}`, `parity/fixtures/**` (all sets of 3.2), `parity/adapters/*.old.ts` for A2 to A13, `parity/golden/*.json`, `scripts/parity/{record.ts,ui.mjs,engine-agreement.mjs}`, `vitest.parity.config.ts`, npm scripts, UI baselines. Also the first similarity scan report (`docs/cleanroom/similarity-A0.json`) with every flagged pair resolved by hand. Gate: re-running `parity:record` twice gives byte-identical goldens (determinism); each old adapter passes its own golden. Done: inventory regenerated at the current HEAD and section 1 updated if it moved. Size: 2 to 3 sessions.

**A1. Remove dead derived code and Chesskit infrastructure.** CONFIG (Sonnet). Delete: `cdk/`, `cdk.json`, `docker/` (including the `chesskit.org` certificates), `.dockerignore`, `CONTRIBUTING.md`, `assets/showcase.png`, `public/icons/`, `public/social-networks-1200x630.png`, Stockfish 11 to 17.1 (`public/engines/stockfish-{11.js,16,16.1,17,17.1}`, `src/lib/engine/stockfish{11,16,16_1,17,17_1}.ts`, their `EngineName` entries, labels and `useEngine` cases), unused `src/components/NavLink.tsx`, `src/hooks/useGameData.ts`, `src/hooks/useScreenSize.ts`, `src/lib/object.ts`; npm: `aws-cdk`, `aws-cdk-lib`, `constructs`, the `deploy` script, and the unused icon packs `@iconify-json/{eva,heroicons,material-symbols,ri,streamline}` (only `mdi` is used). A stored `engine-name` of a removed engine must fall back to the default: add a test. Gate: S-routes, S-analysis on the default engine; `parity -- all`. Done: about 300 MB less in `public/engines`. Size: 1 session.

**A2. Shared types, stored formats and constants.** DATA (Sonnet). Derived: `src/types/{chessCom,engine,enums,eval,game,lichess}.ts`, `src/constants.ts`, `src/sections/analysis/panelBody/graphTab/types.ts`, `src/sections/play/states.ts`, `src/components/board/states.ts`. Spec must list every field of `Game`, `GameEval`, `PositionEval`, `LineEval`, `CurrentPosition` and the enum string values verbatim: they are stored in IndexedDB, in export files and in sync blobs, and must not change. Implementation: new files at the same paths are fine (the old ones are deleted first in the clean copy). Gate: `tsc`; FX-STORE: import the A0 export, export again, byte-identical; `npx vitest run src/lib/storage src/lib/sync`; golden of every exported constant value (`parity -- a02`). Size: 0.5 spec + 1 implementation.

**A3. Small utilities.** DATA (Sonnet). Derived: `src/lib/{helpers,math,sounds}.ts`, `src/lib/errors.ts` (borderline), `src/hooks/{useDebounce,useLocalStorage,useAtomLocalStorage}.ts`, `src/components/{slider,LinearProgressBar,pageTitle}.tsx`. Spec includes the localStorage keys and the JSON encoding (`docs/AUDIT.md` section 8). Gate: golden tables for every exported function over generated inputs (`parity -- a03`); jsdom hook tests for storage keys and values; S-routes screenshots unchanged. Size: 0.5 + 1.

**A4. Chess helpers (`src/lib/chess.ts`).** CORE (Opus). 397 lines, 97 % derived, 14 importers. Includes PGN to game, headers, UCI to SAN, game-over detection, material difference, captured pieces, the piece-sacrifice and recapture detection used by the review, and `formatGameToDatabase`. New module `src/lib/chessUtil/` (or same path), importers switched. Gate: exact golden equality per exported function over FX-POS and FX-GAMES (`parity -- a04`), including `getIsPieceSacrifice` on every move of FX-GAMES with its FX-EVALS PV. Size: 1 spec (Opus) + 1 to 2.

**A5. Review maths.** CORE (Opus), VERIFY (Opus). Derived: `src/lib/engine/helpers/{winPercentage,accuracy,estimateElo,moveClassification,parseResults}.ts`. New module `src/lib/review/`. Spec sources: `docs/AUDIT.md` section 6, lichess.org public accuracy description, goldens. Gate (`parity -- a05`), exact: per-move classification identical on 100 % of FX-GAMES moves (from FX-EVALS through the new `parseResults`); accuracy per player equal within 1e-9; estimated Elo equal after rounding; opening labels equal; FX-WASM-REVIEW reproduced. Done: `src/sections/analysis/reviewText.ts`, `src/lib/puzzles/mistakes.ts`, `src/sections/games/keyMoment.ts` import the new module. Size: 1 spec (Opus) + 1 to 2.

**A6. UCI engine wrapper.** CORE (Opus), VERIFY (Opus). Derived: `src/lib/engine/{uciEngine,worker,shared,stockfish18}.ts`, `src/hooks/useEngine.ts`. New module `src/lib/uci/` with an engine registry (one entry per engine: files, options, size label, `isSupported`, `cpScale`), still driving Stockfish 18 so parity is exact. Must keep the API new code uses: game review with progress and workers count, live analysis with updates, next move with Elo and `moveTimeMs`, stop and terminate. Spec sources: UCI protocol document, goldens, `docs/AUDIT.md` section 3. Gate: (1) transcript parity with a fake Worker that replays FX-EVALS: same UCI command sequence with 1 worker, same multiset with 4 workers, same returned `GameEval` (`parity -- a06`); (2) live, exact: FX-WASM-REVIEW recomputed in headless Chrome through the new wrapper equals the A0 recording; (3) `src/lib/bots` tests with `StockfishBot`. Size: 1 spec (Opus) + 2.

**A7. Engine swap. DECISION D1.** CORE (Opus), VERIFY (Opus). Input: `docs/CAISSA.md` (written by queue item 2). The coordinator reads its recommendation and records D1 in section 9. Adopt Caissa if `docs/CAISSA.md` recommends it, or, if it gives numbers but no verdict, when all hold: runs over UCI in a single-thread WASM build without cross-origin isolation; engine plus network download 64 MB or less; per-move review verdict agreement with Stockfish 18 lite 80 % or more; a short match not worse than about 150 Elo below Stockfish 18 lite at equal time.

Branch A, Caissa adopted:
- A7a. Build: `scripts/engines/build-caissa.sh` (Emscripten, pinned Caissa commit and network file with sha256) producing `public/engines/caissa/` plus `LICENSE` copies (engine MIT, networks MIT). Commit the build output, as today for Stockfish. Size check: GitHub rejects files over 100 MB, so split parts like the Stockfish loader if needed.
- A7b. Register Caissa in the A6 registry as the default and strongest engine; fit `cpScale` so that win percentages match Stockfish on FX-POS (least squares on win% from FX-EVALS), so the review thresholds keep their meaning.
- A7c. Ladder top rungs: Kasper (2000) and Sable (2200) move from `StockfishBot` to `DaroBot` (Daro is calibrated to 2350, needs no download). Keep their ids. `stockfishBot.ts` becomes unused and is deleted (or a generic `UciBot` if Caissa supports `UCI_Elo` and the owner wants it).
- A7d. Delete `public/engines/stockfish-18/`, the Stockfish registry entry, the "strongest engine" Stockfish option; update `scripts/generate-sw.mjs` caching rules and Settings text.
- Gate (`npm run parity:engine -- --engine caissa`, headless Chrome, depth 14, MultiPV 3): on FX-GAMES, per-move classification agreement 80 % or more; of the moves Stockfish calls Mistake or Blunder, 95 % or more flagged Inaccuracy or worse; candidate calls Blunder where Stockfish says Best or Excellent on 1 % or fewer; mean absolute accuracy difference per player 4 points or less; on 500 FX-POS puzzles rated 800 to 2000, first solution move found 92 % or more; mate puzzles 98 % or more. Thresholds from `docs/CAISSA.md` override these when stricter. S-analysis and S-play pass. Saved games keep their stored Stockfish evals; only new reviews use Caissa.

Branch B, Caissa not adopted (fallback, in this order):
- B-1. Run the same feasibility test on Altair (MIT, C++); if it passes, Branch A with Altair.
- B-2. Otherwise keep only Stockfish 18 lite (7 MB), delete the full build (113 MB), and ship it as a separately licensed component: its own folder with the GPL-3.0 text, a source offer (exact upstream commit and build recipe), loaded only through the UCI wrapper as a separate program in its own Worker. The application code can still become permissive, but the distributed bundle then contains a GPL component; whether that is "aggregation" is a legal question (section 8).
- B-3. If the owner refuses B-2: analysis on Daro at full strength (no download, clearly weaker review). Top rungs move to Daro as in A7c in every branch.

Size: Branch A 2 to 3 sessions; B-1 2 sessions; B-2 1 session.

**A8. Game import.** DATA (Sonnet). Derived: `src/lib/chessCom.ts`, `src/lib/lichess.ts`, `src/hooks/usePlayersData.ts`. Fold `chessCom.ts` into the existing new module `src/lib/chesscom/` where it overlaps. Keep the rule that no request leaves without a user action (avatar fetch stays opt-in). Gate: FX-HTTP through the new code gives the same `Game` objects and PGN as the golden (`parity -- a08`); no `fetch` outside user-initiated paths (grep check). Size: 0.5 + 1.

**A9. Analysis state and engine glue.** CORE (Opus). Derived: `src/hooks/useChessActions.ts`, `src/hooks/useGameDatabase.ts`, `src/sections/analysis/states.ts` (scrub and refill), `src/sections/analysis/hooks/useCurrentPosition.ts`, `src/sections/analysis/panelHeader/analyzeButton.tsx`. Gate: S-analysis (paste the 6 tree fixtures, review at the default engine, walk every move, add a variation, save, reload, reopen from Games): move list text, glyph per move, accuracy, estimated Elo, eval bar value per position, and the saved IndexedDB record equal the A0 recording (with the A7 engine for both sides of the comparison: re-record the S-analysis golden right after A7 lands, from the still-derived glue); storage tests. Size: 1 spec (Opus) + 2.

**A10. Board component.** UI (Sonnet). Derived: `src/components/board/{index,squareRenderer,evaluationBar,playerHeader,capturedPieces}.tsx` (scrub and refill: all five are below 25 % blame share), plus `src/sections/analysis/board/index.tsx` (full) and `src/sections/play/board.tsx` (scrub). Keep react-chessboard 4 (MIT). Gate: S-board: click move, drag move, illegal move rejected with its sound, promotion picker for each of the 4 pieces by click and by drag, castling both sides, en passant, flip, user arrows and highlights, best-move arrow, last-move highlight, quality glyph on the square, eval bar; same DOM results as the baseline; screenshots at 390 and 1440, light and dark, pixel difference 0.5 % or less, any larger difference reviewed by VERIFY against `design.md`. Size: 1 + 2 to 3.

**A11. Analysis panels and engine settings.** UI (Sonnet). Derived: `engineLines/{index,lineEvaluation}.tsx`, `classificationTab/index.tsx`, `movesClassificationsRecap/{index,classificationRow}.tsx`, `graphTab/{index,tooltip}.tsx`, `panelHeader/{index,loadGame}.tsx`, `panelToolbar/{index,saveButton}.tsx`, `src/sections/engineSettings/{engineSettingsDialog,arrowOptions}.tsx`, `src/sections/settings/engine.tsx`. Gate: S-analysis and S-routes (Settings) as in A10; `parity -- a11` for any pure helper the spec names. Size: 1 + 2 to 3.

**A12. Load-game dialog.** UI (Sonnet). Derived: `src/sections/loadGame/{loadGameDialog,chessComInput,lichessInput,gamePgnInput,loadGameButton}.tsx`, `src/sections/loadGame/gameItem/index.tsx`. Gate: S-import with network routed to FX-HTTP: search, list, pick, load, recent usernames stored under the same keys. Size: 0.5 + 1 to 2.

**A13. App shell and pages.** UI (Sonnet). Derived: `src/sections/layout/index.tsx` (scrub), `src/pages/{_app,_document,index,database}.tsx`. Gate: S-routes (every route, no console error, base path `/` and `/sub`), S-offline (second visit offline works for every route). Size: 0.5 + 1.

**A14. Tooling and configuration.** CONFIG (Sonnet). Derived: `next.config.ts`, `tsconfig.json`, `.eslintrc.json`, `.prettierrc`, `.gitattributes`, `.gitignore`, `package.json` (scripts, metadata; dependencies are facts), `README.md` (scrub), `public/site.webmanifest`. Rules from the spec: the same lint rules and compiler options (they are functional settings), written fresh. Gate: same `out/` file list as the A0 build manifest except intended changes; `npm run lint` reports the same zero; Next does not rewrite `tsconfig.json` on build. Size: 0.5 + 1.

**A15. Maia-2 instead of Maia-3, opening book, ladder recalibration.** BOTS (Opus). Clean-room note: treat `src/lib/bots/maia/encoding.ts` as tainted (denylist); the implementer reads only `docs/MAIA.md` (written from the MIT `CSSLab/maia2` code), the MIT Python code itself, and never `CSSLab/maia-platform-frontend` (GPL-3.0).
- A15a. Model: download the pinned Maia-2 rapid ONNX (`docs/MAIA.md`: URL, 93,246,338 bytes, sha256 `027ddb8c...ccfc9`) to `public/maia/maia2-rapid.onnx` (or split parts if repo limits require), add `public/maia/LICENSE-maia2.txt` (MIT notice), rewrite `NOTICE.txt`; delete `maia3-simplified.onnx`, `all_moves_maia3.json`, `LICENSE-AGPL-3.0.txt`. Better provenance if the owner can run it: export the ONNX from the MIT PyTorch weights (`pip install maia2`, `torch.onnx.export`, recipe in `docs/MAIA.md`) and compare outputs; that removes any doubt from the file having been hosted in a GPL repository.
- A15b. Encoding: new `src/lib/bots/maia/encoding.ts` for Maia-2 (18 planes, 11 Elo buckets, 1,880-move vocabulary generated in code, mirroring for Black, legal-move masking), `model.ts` constants and cache key changed so a cached Maia-3 file is never used. `sampling.ts`, `client.ts`, `assetCache.ts`, the worker are own code and stay.
- A15c. Opening: plies 1 to 10 always from the book (`book.ts`) or, when it has no line, from the explorer data (`public/explorer`, CC0) weighted by games in the rating band nearest the bot; Maia-2 only when both have nothing.
- A15d. Recalibration: `scripts/maia/calibratePredict.ts` and `validate-maia2.ts` become Maia-2 versions; run `src/lib/engines/daro/calibrate/calibrate.ts` with `MAIA_PREDICT` for Maia-2 requests 1100, 1300, 1500, 1700, 1900, 2000, 40 games each against native Stockfish `UCI_Elo` anchors (development tool), fit the map in `maiaRatingFor`, and reassign rungs: a rung Maia-2 cannot reach within 60 points moves to Daro. Ids never change. Update `docs/BOTS.md`. **Done 2026-12-16:** Maia-2 measured at about 1275 to 1635; map refitted, Ines and Nadia moved to Daro (`docs/BOTS.md`, raw games in `parity/a15d/`).
- Gate: encoding reproduces the 12 reference positions of `docs/MAIA.md` "Test results" (top move and probability within 1e-4); `npx vitest run src/lib/bots` green; 200 simulated bot games take every move of plies 1 to 10 from book or explorer; each Maia rung measured within 60 points of its label (error bars about 110 noted); S-play: a ladder game against a Maia rung offline after first load.
- Size: 3 to 4 sessions plus calibration compute (about 240 games).

**A16. Assets: piece sets, sounds, notices.** ASSETS (Sonnet). Keep only sets with a permissive, verified licence file: `fantasy`, `spatial`, `celtic` (MIT), `chessnut` (Apache-2.0), `rhosgfx` (CC0), `kiwen-suwi`, `firi` (CC BY 4.0, attribution). `chicago`, `iowa`, `oslo` (CC BY-ND, verbatim redistribution allowed) only if the owner wants them. Delete the rest, including the current default `cburnett` (GPLv2+): the house set in `src/theme/tokens.ts` becomes the closest permissive look (proposal: `chessnut`), recorded as a design change; `tokens.test.ts` and the Settings list follow. Stored `pieceSet` values that no longer exist fall back to the default (test). Sounds: replace the three Lichess files with sounds synthesised at run time with the Web Audio API, or with CC0 recordings with their source recorded. Write `THIRD_PARTY_NOTICES.md` (fonts OFL-1.1, `mdi` icons Apache-2.0, kept piece sets, onnxruntime-web MIT with its own notices, chess.js BSD-2-Clause, Lichess data CC0, Maia-2 MIT, the engine). Gate: S-board screenshots change only in piece art (reviewed); a test that every `PIECE_SETS` entry has a folder with 12 SVGs and a licence row; audio requests in S-board succeed. Size: 1 session.

**A17. Licence switch.** COORD (Opus). Preconditions: A1 to A16 done, `derived-files.txt` empty, D1 applied. Replace `LICENCE` and `COPYING.md` with the new licence (section 7), set `package.json` `license`, update the About section (credits: Chesskit as the historical starting point, Caissa or the chosen engine, Maia-2, Lichess data, fonts, piece sets), README. Run the dependency licence scan: `npm ci`, then `node scripts/licences/scan.mjs` (reads every installed `package.json` and licence file; the 38 production packages whose lockfile entry has no licence field are resolved here) and fails on any copyleft licence in packages that reach `out/`. `sharp`/libvips (LGPL, optional build-time dependency of Next, not in `out/` since images are unoptimised) and `eslint-plugin-deprecation` (LGPL, dev only) are allowed as tools. Gate: scan clean; `grep -ri chesskit src public` only in credits. Size: 1 session.

**A18. Phase A verification.** VERIFY (Opus). Re-run `npm run cleanroom:inventory` (no file with verdict D or R remains; every former path either deleted or replaced with a log entry) and `npm run cleanroom:similarity` against all upstream history (no pair above the A0 threshold without a written resolution); every `docs/cleanroom/log/*.md` complete with read manifests checked; `parity -- all`, all UI scenarios, "Definition of working" from the work log; visual check of favicons. Then COORD writes the numbers at the top of "State" (what changed, licences left, Phase B next with its estimate). Size: 1 session.

## 5. Phase A licence check

From `package-lock.json` (node_modules was not installed when this was written; A17 re-checks from installed packages) and `COPYING.md`.

| Item | Licence | Ships in `out/` | Action |
|---|---|---|---|
| next, react, react-dom, @mui/material, @mui/lab, @mui/x-data-grid, @emotion/*, jotai, recharts, react-chessboard, tinycolor2, @tanstack/react-query, @iconify/react | MIT | yes | keep, list in notices |
| chess.js 1.2.0 | BSD-2-Clause | yes | keep, notice |
| idb 8 | ISC | yes | keep |
| onnxruntime-web 1.31.1 (and `public/maia/ort`) | MIT, with its own third-party notices | yes | keep, copy its notices |
| @fontsource-variable/epilogue, @fontsource/ibm-plex-mono | OFL-1.1 | yes | keep, notice |
| @iconify-json/mdi | Apache-2.0 | icons inlined in `icons.generated.ts` | keep, notice |
| @iconify-json/streamline (CC-BY-4.0), ri, eva, heroicons, material-symbols | various | no (unused) | remove in A1 |
| sharp / libvips | Apache-2.0 and LGPL-3.0 | no | build tool, allowed |
| eslint-plugin-deprecation | LGPL-3.0 | no | dev tool, allowed |
| caniuse-lite | CC-BY-4.0 | no | build data, allowed |
| aws-cdk, aws-cdk-lib, constructs | Apache-2.0 | no | remove in A1 |
| Stockfish 11 to 18 builds | GPL-3.0 | yes | A1, A7 |
| Native Stockfish for `verify:lessons`, Daro and Maia calibration | GPL-3.0 | no, run as external tool, outputs are data | allowed; optional switch to native Caissa |
| Maia-3 model and code, `all_moves_maia3.json` | AGPL-3.0, GPL-3.0 | yes | A15 |
| Maia-2 rapid weights | MIT (per `CSSLab/maia2` README and LICENSE) | yes after A15 | notice |
| Caissa engine and networks | MIT (per WORKLOG engine research) | yes after A7 | notice; record the commits |
| Piece sets | see 1.3 | yes | A16 |
| Sounds | AGPL-3.0 (Lichess) | yes | A16 |
| Lichess puzzles, broadcasts, chess-openings | CC0 | yes (derived data) | keep, credit |
| Lessons, design, docs | own | yes | own licence |
| PeSTO tables in Daro `eval.ts` (Chess Programming Wiki) | numeric data, source credited | yes | keep; optional own tuning in Phase B (B1e) |
| Lichess win% and accuracy formulas used by the review | maths published by Lichess | yes | A5 reimplements from the published description |
| Hallmark skill in `.claude/` | MIT | no | keep its LICENSE |

## 6. What else cannot change silently

- Stored data: `Game`, `GameEval`, ladder ids, IndexedDB names and localStorage keys stay identical (A2 gate), so the owner's progress, exports and sync survive.
- Ratings and ladder: A15 and A7c change who plays which rung; past games keep their recorded opponent Elo.
- Reviews: after A7 Branch A, re-reviewing a saved game gives slightly different verdicts than its stored Stockfish review. Stored reviews are not recomputed automatically.

## 7. Repository licence at the end of Phase A

Once A18 passes, the code is either new or clean-room rewritten, and every shipped dependency and asset is permissive. Recommendation: MIT for the code (Apache-2.0 if the owner wants an explicit patent grant), with `THIRD_PARTY_NOTICES.md` for the components above. The lessons can share the MIT licence or take CC BY 4.0.

Two limits:
- Git history keeps the Chesskit code and older commits stay AGPL-3.0. If the repository is ever made public, publish a fresh repository whose first commit is the A18 tree (history squashed), and keep this repository private as the record.
- With Branch B-2 of A7 the bundle still contains a GPL-3.0 engine as a separate component; the code can be MIT but the distribution must follow the GPL for that component.

## 8. Risks and what cannot be guaranteed

This section is not legal advice. Before publishing or sharing the app, have a lawyer read it together with `docs/cleanroom/`.

Legal:
1. Clean-room design is evidence of independent creation, not a statutory safe harbour. Whether behaviour specs, kept interface names and stored formats are free to reuse depends on jurisdiction (ideas, maths, formats and interfaces are generally not protected expression, but the line is drawn case by case).
2. Model memory: Chesskit is public on GitHub and the implementing model may have seen it in training. Fresh sessions and clean copies cannot rule that out; the similarity scan (A0, A18) is the mitigation, not a proof.
3. Residue in files classified new: 403 files were classified by line matching and history. Paraphrased or restructured upstream code can slip through. The fuzzy scan reduces, does not remove, that risk.
4. Scrub and refill keeps the project's own lines of 18 low-share files. A line blamed to a project commit can still be an edited upstream line; the similarity rule in `scrub.mjs` catches close edits only. Full rewrite of those files removes the doubt for about 6 more sessions.
5. Specs keep interface names and data formats on purpose (compatibility). That is the usual practice and the usual argument; it is still an argument.
6. Third-party statements: piece-set licences come from Chesskit's `COPYING.md`; Maia-2's ONNX file was hosted in a GPL repository while its authors state MIT for weights and converted copies; Caissa's network licence comes from its repository. None of these can be verified beyond the published statements. Re-exporting Maia-2 from the PyTorch weights and keeping only sets with an upstream licence file reduce the risk.
7. Authorship: copyright in AI-generated code is unsettled; it may limit the owner's ability to enforce the new licence. It does not increase infringement risk.
8. History: relicensing applies from the A17 commit forward. Anything already shared under AGPL stays AGPL for those recipients.
9. Engine fallback B-2 depends on the GPL "aggregate" reading for a Worker that talks UCI over messages. Not settled law.

Technical:
1. Parity is only as good as the fixtures. Behaviour outside FX-GAMES, FX-POS and the UI scenarios can change unnoticed; the scenarios cover the flows in "Definition of working".
2. The engine swap cannot keep identical results; the A7 gate is agreement, not equality. The review thresholds were tuned on Stockfish's centipawn scale; `cpScale` fitting reduces, not removes, the drift.
3. Maia-2 plays below its label and has 11 coarse buckets; calibration carries about ±110 points. The download nearly doubles (46 to 93 MB) and its file is close to GitHub's 100 MB limit.
4. Screenshot diffs are noisy across font rendering; VERIFY judges differences by hand.
5. Another session may still be changing `src/`; A0 re-runs the inventory at its start.
6. Every Phase B port runs float maths in a different runtime: exact parity is guaranteed for integer paths only (see B1).

## 9. Decision log

- D1 (engine): Branch B, decided 2026-12-16 from `docs/CAISSA.md`. Caissa rejected: engine plus network 54.8 MB brotli (84.5 MB raw) against 5.3 MB for Stockfish 18 lite; review grade agreement with Stockfish depth 14 is 55.5 % (Stockfish depth 18 against depth 14: 72.4 %); it ignores `stop` and has no strength limit. Strength is equal (300 ms per move: 5/30/5). B-1 done the same day (`docs/CAISSA.md`, section "Altair"): Altair rejected, about 200 Elo below Stockfish 18 lite at 100 and 300 ms per move (80 games each), 60.0 % review grade agreement, reviews 2.7 times slower; it passes size (3.6 MB brotli), MultiPV and stop (with a patch). Branch taken: B-2, keep Stockfish 18 lite as a separately licensed GPL component, delete the other Stockfish builds. Altair stays the documented fallback if an MIT engine ever becomes mandatory.
- D2 (Phase B triggers), decided 2026-12-16 after B1f: B1 adopted (Rust/WASM Daro 2.6 to 2.8x the TS speed in Chromium, identical moves, calibration within the TS error bars). T2 does not hold: the review maths (classification, accuracy, estimated Elo) takes about 4 ms for a 78-ply game on the development container, far under 150 ms for a 60-move game even on a phone several times slower, and Daro is not the analysis engine (D1 = B-2). T3 does not hold: rebuilding the explorer takes about 5 minutes and the puzzles less (`docs/DATA_SOURCES.md`). So B2 and B3 are not run, and the interface stays TypeScript (section 10). Phase B is complete with B1.

## 10. Phase B: Rust where it pays off

### 10.1 What is worth moving

Ranked by gain over effort, measured against the code after Phase A:

| Rank | Module | Today (non-test TS) | Gain | Effort | Verdict |
|---|---|---|---|---|---|
| 1 | Daro engine (`src/lib/engines/daro`: `board`, `eval`, `search`, `human`, `engine`, `rng`) | 6 files, 2,315 lines | High: the search is the only CPU-bound hot loop the app owns; expect 2 to 4 times the nodes per second in WASM (measured in B0, not assumed), so stronger top rungs in the same time, faster weak levels on phones, and calibration runs several times faster | about 2,600 Rust lines plus 900 test lines; 7 to 10 sessions | Do it |
| 2 | Review core (A5 `src/lib/review/` plus sacrifice detection from A4) | about 6 files, 700 lines | Low: runs once per review, milliseconds per move; worth it only to run classification inside the engine worker and reuse Daro's board instead of chess.js PV replays | about 800 Rust lines; 2 to 3 sessions | Only on trigger T2 |
| 3 | Data pipelines (`scripts/data/*`, `build-explorer.ts`, `build-puzzles.ts`) as a native Rust CLI | 6 files, about 1,000 lines | Build time only (Lichess dumps), never shipped | about 1,100 Rust lines; 2 to 3 sessions | Only on trigger T3 |
| - | Tree and PGN (`src/lib/tree`), chess.js replacement | 13 files, about 1,900 lines, chess.js in about 60 files | None measurable; chess.js is BSD and fast enough | large | Do not move |
| - | Explorer lookup, puzzles, lessons, rating, home | small, I/O bound | None | - | Do not move |
| - | Storage, merge and sync | I/O bound, delicate | None; risk only | - | Do not move |
| - | Maia pre and post-processing | tiny; inference is onnxruntime | None | - | Do not move |
| - | Interface | about 360 files, 56,000 lines of TSX and TS | None for licence (Phase A did that); speed is not a problem in the UI | 80 to 150 sessions | Do not move |

Triggers (DECISION D2, measured by B-bench scripts after B1, recorded in section 9):
- T2: review of a 60-move game spends more than 150 ms on a mid-range phone in classification and accuracy (excluding engine time), or B1 makes Daro the analysis engine (A7 Branch B-3).
- T3: rebuilding explorer and puzzle data takes more than 15 minutes on the development container.
If neither trigger holds, Phase B ends after B1: say so at the top of "State" and disable the scheduled continuation (queue item 6).

### 10.2 Architecture

Options:
1. Rust core compiled to WebAssembly under the existing Next and React interface. The UI, design system, MUI theme, react-chessboard, recharts, storage and service worker stay. Rust is called from Web Workers through a small message protocol that already exists for Daro (`protocol.ts`, `client.ts`).
2. Interface in a Rust framework (Leptos, Dioxus or Yew). Rewrites every screen, the design-system kit and the board; no MUI, React Compiler or recharts equivalents; accessibility and the 390 px layouts redone; no licence gain after Phase A.

Recommendation: option 1. Moving the interface does not pay off, so it is not planned.

Layout:
- `rust/Cargo.toml` workspace; `rust/rust-toolchain.toml` pins a stable toolchain and the `wasm32-unknown-unknown` target.
- `rust/daro-core`: pure Rust, no dependencies, `#![forbid(unsafe_code)]`, integer maths in board, eval and search.
- `rust/daro-wasm`: `wasm-bindgen` bindings (MIT/Apache-2.0), exports `get_move(request_json) -> result_json`, `perft`, `eval`, `bench`. JSON in and out at this boundary: one call per move, so the cost is negligible and the TS types stay the source of truth.
- Build: `npm run wasm` runs `cargo build --release --target wasm32-unknown-unknown` and `wasm-bindgen --target web` (pinned to the crate's version), optionally `wasm-opt -O3`. Output: `public/engines/daro/daro_bg.wasm` (loaded through `assetPath()`) and glue in `src/lib/engines/daro/wasm/`. Both committed, so `npm run build` and hosting need no Rust; `npm run wasm:check` rebuilds and runs the parity suite against the committed binary.
- Worker: `daro.worker.ts` initialises the WASM once, then answers the same protocol as today. Single thread, no SharedArrayBuffer, no COOP or COEP.
- Node (tests, calibration): load the same `.wasm` with `fs.readFileSync` and `WebAssembly.instantiate`.
- Licence check for crates: `cargo deny check licenses` (allow MIT, Apache-2.0, BSD, ISC, Unicode, Zlib).
- Environment: `cargo` and `rustc` exist in this container. Add the target and `wasm-bindgen-cli` (crates.io is reachable as a package registry); then save that set-up as the environment's setup script with the environment tools, as the session instructions require.

### 10.3 Phase B lanes

| Lane | Model | Owns |
|---|---|---|
| RARCH | Opus | `rust/Cargo.toml`, `rust/rust-toolchain.toml`, `rust/daro-wasm/**`, build scripts, loader, `daro.worker.ts` |
| RENGINE | Opus | `rust/daro-core/src/{board,movegen,eval,search,tt,human,rng}.rs` (sub-items below, one file group each) |
| RPARITY | Sonnet | `parity/b*/**`, `scripts/parity/daro-*.ts`, bench scripts, `rust/daro-core/tests/**` fixtures |
| RINTEG | Sonnet | `src/lib/engines/daro/{client,index}.ts`, removal of the TS engine files, docs |
| VERIFY | Opus | reports |

Daro is the project's own code: RENGINE ports it with the TS source open; no clean-room.

### 10.4 Phase B work items

**B0. Toolchain, skeleton and benchmark.** RARCH (Opus), RPARITY (Sonnet). Outputs: the workspace, an empty `daro-wasm` that returns a legal move through the worker behind a setting `engine.daroBackend = "ts" | "wasm"` (default `ts`), `npm run wasm`, `npm run wasm:check`, `scripts/parity/daro-bench.ts` (nodes per second of the TS engine on 50 FX-POS positions in Node and in headless Chrome), the setup script saved to the environment. Gate: lint, test, build clean with and without a Rust toolchain present (committed artefacts); S-play against Pip with `wasm`. Size: 1 to 2 sessions.

**B1. Daro in Rust.** RENGINE (Opus) per sub-item; VERIFY (Opus) at B1f. Each sub-item lands behind the setting and leaves `ts` as default until B1f.
- B1a. Board and move generation (0x88, packed moves, FEN, UCI, Zobrist from the same mulberry32 stream, repetition, game status). Gate (`npm run parity -- b1a`): perft equal to the TS `perft` for the standard perft positions in `board.test.ts` to the same depths, and depth 3 on all FX-POS; FEN and UCI round trips identical; Zobrist keys identical for every FX-POS position; legality fuzz against chess.js (the existing `fuzz.test.ts` driven through the WASM). Size: 2 sessions.
- B1b. Evaluation. Gate: identical integer score on every FX-POS position from both sides to move. Size: 1 session.
- B1c. Search and transposition table (iterative deepening, PVS, quiescence, TT with the same size and replacement, ordering, killers, history, null move, reverse futility, LMR). Gate: with a fresh table and a node cap, identical best move, score and PV at depths 1 to 6 on 500 FX-POS positions; node counts equal (any difference is a porting bug). Size: 2 to 3 sessions.
- B1d. Human model and RNG (`human.ts`, `rng.ts`). Integer paths must match exactly; the Gaussian uses `ln`, `sqrt` and `cos`, whose last bit may differ between V8 and Rust's `libm`. Gate: for levels 400 to 2000 step 200, 500 positions, seeds 1 to 5: identical move in 99.5 % or more of cases, every mismatch logged with both noise values and explained by a float difference; then `src/lib/engines/daro/levels.test.ts` through WASM. Size: 1 session.
- B1e (optional, after B1f). Own tuned evaluation weights (Texel tuning on CC0 broadcast positions) to replace the PeSTO tables. Changes play strength; needs recalibration. Only if the owner wants the provenance cleaner.
- B1f. Switch and remove. RINTEG (Sonnet), VERIFY (Opus). Default becomes `wasm`; run `calibrate.ts` through WASM, 40 games at three levels (600, 1200, 2000) against the same native Stockfish anchors: each within the TS result's error bars; speed: `daro-bench` shows 2 times or more nodes per second in headless Chrome, otherwise stop, keep TS and record "not worth it" (D2). Then delete `board.ts`, `eval.ts`, `search.ts`, `human.ts`, `engine.ts`, `rng.ts` from TS (keep `client.ts`, `protocol.ts`, `match.ts`, calibration), and the setting. Gate: `npx vitest run src/lib/engines src/lib/bots`, S-play on Pip, Mara, Theo, Kasper, Sable, offline. Size: 1 to 2 sessions.

**B2. Review core in Rust (only on T2).** RENGINE (Opus). Port `src/lib/review/` and the sacrifice detection onto `daro-core`'s board, run inside the engine worker. Gate: the A5 goldens exactly (classification identical on 100 % of FX-GAMES moves; accuracy equal within 1e-9: keep the summation order of the TS code; estimated Elo equal after rounding). Size: 2 to 3 sessions.

**B3. Data pipelines in Rust (only on T3).** RPARITY (Sonnet), Opus review. Native CLI `rust/data-cli` replacing `scripts/data/*`, `build-explorer.ts`, `build-puzzles.ts`. Gate: byte-identical `public/explorer/**` and `public/puzzles/**` from the same inputs (pinned in `public/puzzles/SOURCES.sha256`). Size: 2 to 3 sessions.

After each Phase B item, COORD writes the numbers at the top of "State": what changed, speed measured, licences (unchanged), next item and its size. When the last triggered item is done, or no trigger holds, say so and disable the scheduled continuation.

## 11. Size summary

| Item | Model | Sessions |
|---|---|---|
| A0 harness and goldens | Sonnet, Opus review | 2 to 3 |
| A1 removals | Sonnet | 1 |
| A2 types and formats | Sonnet | 1.5 |
| A3 utilities | Sonnet | 1.5 |
| A4 chess helpers | Opus | 2 to 3 |
| A5 review maths | Opus | 2 to 3 |
| A6 UCI wrapper | Opus | 3 |
| A7 engine swap | Opus | 2 to 3 |
| A8 game import | Sonnet | 1.5 |
| A9 analysis glue | Opus | 3 |
| A10 board | Sonnet | 3 to 4 |
| A11 analysis panels | Sonnet | 3 to 4 |
| A12 load-game dialog | Sonnet | 1.5 to 2.5 |
| A13 shell | Sonnet | 1.5 |
| A14 config | Sonnet | 1.5 |
| A15 Maia-2 and ladder | Opus | 3 to 4 |
| A16 assets | Sonnet | 1 |
| A17 licence switch | Opus | 1 |
| A18 verification | Opus | 1 |
| **Phase A** | | **about 30 to 38** |
| B0 toolchain and bench | Opus, Sonnet | 1 to 2 |
| B1 Daro (a to d, f) | Opus, Sonnet for B1f integration | 7 to 10 |
| B2 review core, if T2 | Opus | 2 to 3 |
| B3 data CLI, if T3 | Sonnet, Opus review | 2 to 3 |
| Interface in Rust | not planned | (80 to 150) |
