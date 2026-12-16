# Clean-room and parity tooling (item A0)

Built by A0 of `docs/RUST_MIGRATION.md`. This folder holds the evidence and the rules for rewriting what derives from Chesskit; the harness that proves behaviour is unchanged lives in `parity/` and `scripts/parity/`.

Contents:

- `README.md` (this file): the clean-room rules (verbatim from the plan), the tools, the numbers at the current HEAD, what was recorded and what is pending.
- `derived-files.txt`: the denylist of active derived files, one path per line after the `#` comment lines that record what was replaced and when (use `grep -v '^#' docs/cleanroom/derived-files.txt | xargs rm -rf --`). Since Phase A it has no active line. `scripts/cleanroom/inventory.py` keeps the comments and never writes a replaced path.
- `inventory.json`: the evidence per file (status, shared-line share, blame share, verdict) and the summary, with the commit it was computed at (`summary.head`).
- `dirty-side-files.txt`: files that call or describe derived code (the old adapters, the recorders that import review code). The coordinator removes them from a clean copy together with the denylist, see "Clean copy".
- `similarity-A0.json`: the first similarity scan with a verdict for every flagged pair. `similarity-verdicts.json` holds the hand-written verdicts that the scan merges in, so the report can be regenerated without losing them.
- `replaced.txt` does not exist yet: each replaced path moves there with its replacing commit (plan section 2).

## Rules (verbatim from the plan, section 2)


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

## Tools

| Command | What it does |
|---|---|
| `npm run cleanroom:inventory` | `scripts/cleanroom/inventory.py`: git-only inventory against the fork point (`9622d50`, equal to `upstream/main`). A path with verdict D or R whose replacement is named in `log/*.md` or in the `# replaced` comments gets verdict X (replaced) and stays off the denylist. Writes `inventory.json` and `derived-files.txt`. Read only, 3 s. |
| `npm run cleanroom:similarity` | `scripts/cleanroom/similarity.ts`: token k-gram winnowing scan of every file (`--scope all`) against every blob of every `upstream/*` ref (281 commits). Writes `similarity-final.json` and merges `similarity-verdicts.json`; a rerun reports no pair without a verdict. `--scope new` skips the files the inventory lists as derived, `--upstream <ref>` limits the refs. |
| `node scripts/cleanroom/scrub.mjs plan --files a,b --out docs/cleanroom/scrub/A10.json --spec "A10 §3"` | Run in the repository: lists, per file, the lines blamed to a fork-point commit or 0.6 similar to a fork-point line, as line numbers only (no upstream text), with the sha256 of the file. |
| `node scripts/cleanroom/scrub.mjs --plan docs/cleanroom/scrub/A10.json` | Run in the clean copy (it has no `.git`): replaces each run of planned lines with `/* CLEANROOM GAP n: A10 §3 */`, refusing a file whose sha256 differs. `stats` shows numbers without writing. |
| `npm run parity:record -- <item\|all>` | Runs `parity/adapters/<item>.old.ts` over the fixtures, each item in its own process (module state such as the sound cache or the storage connection never leaks between items), and writes `parity/golden/<item>.json` (commit, source hash, fixtures hash, data). `-- all --check` records again without writing and compares byte for byte, keeping the recorded commit (the commit moves with every commit; data, source hash and fixtures hash must not). |
| `npm run parity -- <item\|all>` | `vitest run --config vitest.parity.config.ts`: compares `parity/adapters/<item>.new.ts` (the old one while no new one exists) with the golden under the item's comparison policy (`parity/lib/policy.ts`, see "Tolerance policy"): exact by default, a few named numeric paths within 1e-9 or equal after rounding. `PARITY_STRICT=1` makes every number exact, `PARITY_ADAPTER=old\|new` forces an adapter. Writes `parity/reports/<item>.json` with the rules applied. Not part of `npm test`. |
| `npm run parity:ui -- <scenario\|all> --base URL [--update]` | `scripts/parity/ui.mjs`: UI scenarios in headless Chrome against a served build; DOM results and screenshots at 390 and 1440 px, light and dark; diffed with the baseline (0.5 % of pixels). Builds nothing. |
| `node scripts/parity/serve.mjs out 3400 [--prefix /sub]` | Static server for `out/` (extensionless routes like GitHub Pages, read only). |
| `npm run parity:engine -- --engine <name\|path>` | `scripts/parity/engine-agreement.mjs`: A7 agreement metrics of a candidate UCI engine against FX-EVALS with the plan's thresholds. `--engine stockfish-18-lite` (the reference itself) must pass everything and is the smoke test. |

Fixture generators (run once, outputs committed, never run by `parity:record`): `scripts/parity/gen-fixtures.ts` (FX-GAMES, FX-POS, FX-HTTP), `scripts/parity/record-evals.ts` (FX-EVALS), `scripts/parity/gen-store.ts` (FX-STORE), `scripts/parity/manifest.ts` (checksums). `record.ts` refuses to run when a fixture differs from `parity/fixtures/MANIFEST.json`.

## Inventory at the current HEAD

Regenerated with `npm run cleanroom:inventory`; `inventory.json` records the head. The plan's section 1 was computed on 2026-12-15; files were deleted since (`cdk/`, `docker/`, `.dockerignore`, `cdk.json`, `src/pages/database.tsx`; the Hallmark skill is outside the count) and others were added. `package-lock.json` is generated and not counted.

| | Plan section 1 | Now (b3f26d6) | Note |
|---|---|---|---|
| Files outside `public/`, `docs/`, `.claude/`, `.hallmark/` | 508 | 518 | |
| Derived, verdict D | 69 (49 in `src/`) | 59 (49 in `src/`) | 10 root files gone: `cdk/` 2, `docker/` 6 (4 plus 2 certificates), `.dockerignore`, `cdk.json` |
| Derived, mostly rewritten, verdict R | 31 (29 in `src/`) | 30 (28 in `src/`) | `src/pages/database.tsx` deleted |
| Regenerated from CC0 data, verdict G | 1 | 1 | `src/data/openings.ts` |
| Borderline, verdict B | 4 | 5 | the plan's 4 plus `src/lib/engine/uciEngine.test.ts` (found by the scan) |
| Third-party-derived, verdict T | 1 | 1 | `src/lib/bots/maia/encoding.ts` |
| New, verdict N | 403 (360 in `src/`) | 422 (378 in `src/`) | growth since the plan |
| Total lines in `src/` | D 4,030; R 4,262; N 55,778 | D 4,169; R 4,264; N 56,826 | `inventory.json` `total_lines_src`; the plan's D figure was counted differently |
| Lines of R files in `src/` still blamed to upstream | 986 | 455 non-trivial lines | counted on non-trivial lines here, so not comparable |
| Denylist `derived-files.txt` | not given | 93 paths | D, R, the borderline files decided derived (`src/sections/settings/engine.tsx`, `src/lib/errors.ts`, `src/lib/engine/uciEngine.test.ts`) and `encoding.ts` |
| Scrub candidates (R with blame share below 25 %) | 18 | 18 | named in `inventory.json` `summary` |

Status per path: 29 unchanged (U), 61 modified (M), 428 added (A). No renames or copies are detected in `src/` and `scripts/`. 43 fork-point files outside the ignored folders no longer exist at HEAD. Some files changed class: `CONTRIBUTING.md` is now R (it was U), `COPYING.md` is D.

## Similarity scan (first report, `similarity-A0.json`)

407 files scanned (everything that is not verdict D or R) against 171 upstream source blobs of all 18 upstream commits. Two signals: structure (20 % of a file's normalised token fingerprints occur in one upstream blob) and text (8 fingerprints with identifiers kept). 32 pairs flagged, every one with a verdict in the report, none pending:

- 2 derived: `src/lib/engine/uciEngine.test.ts` copies the upstream `sendCommandsToWorker` as a mock (about 15 lines). It joined the denylist and is replaced with A6. Also `src/sections/settings/engine.tsx`, which the plan had already decided derived (39 text fingerprints).
- 1 recheck: `src/sections/ladder/CustomGameDialog.tsx` shares MUI dialog scaffolding with upstream's engine settings dialog (25 shared lines: import names, `Props`, closing tags; the bodies differ). Accepted for now, to be read again after A3 and A11 replace the files it imports.
- 29 clear: the shared token runs are import statements, `return (`, `useEffect(() => {`, `interface` shape, barrel re-exports and data literals. No logic or expression in common.

The scan measures token runs, not meaning: a paraphrase with different structure is not found. It reduces the risk, it is not a proof.

## Fixtures (`parity/fixtures/`, committed, checksummed in `MANIFEST.json`)

| Set | Content | Count |
|---|---|---|
| FX-GAMES `games.json` | 6 tree fixtures; 3 chess.com fixtures (`src/lib/chesscom/fixtures.ts` has only three with a playable PGN, the plan said 20); 17 invented chess.com style games (headers and `[%clk]` comments like chess.com, seeded random play biased to captures and checks); 24 Daro self-play games (levels 600, 1200, 2000, seeds 1 to 8, `nodes` 20,000, at most 90 plies) | 50 games, 2,808 positions, 2,758 moves (the plan estimated about 4,000: the Daro games are capped) |
| FX-POS `positions.json` | 1,000 puzzle start positions across all 18 rating bands, every FX-GAMES position (2,685 distinct), 40 edge positions (mates, stalemates, promotion, en passant including the pinned one, 16 castling-rights mixes, 50-move, threefold and twofold repetition, five insufficient-material cases, check evasion) | 3,725 FENs |
| FX-EVALS `evals/<game>.json` | engine output per FX-GAMES position at depth 14, MultiPV 3, one thread, `ucinewgame` per game: the deepest `info` line of each multipv and the best move, without nps, time and hashfull | 50 files, 2,808 positions |
| FX-HTTP `http/` | chess.com routes (the project's invented accounts), Lichess games NDJSON, game export (JSON and PGN), cloud eval (found and not found), error bodies, avatar | 9 files |
| FX-STORE `store/export.json` | an Open Chess export built through the real storage layer with a frozen clock and counter ids: 12 saved games with `GameEval`, 6 ladder games and their 6 rating events, 20 puzzle attempts, 5 lesson completions, 3 SRS cards, 5 activity days, 2 settings records | 12 games, 47 records |
| FX-UI | the scenarios of `scripts/parity/ui.mjs` | see below |
| FX-WASM-REVIEW | scenario `wasmreview` of `ui.mjs`, saved as a baseline | see below |

Deviation from the plan: FX-EVALS were recorded with the Stockfish 18 lite WASM build the app ships (`public/engines/stockfish-18/stockfish-18-lite-single.js`) run under Node, because no native Stockfish 18 is installed here and none was downloaded. It is the engine the review uses in the browser. `evals/_meta.json` says so. To record with a native binary, set `STOCKFISH_PATH`, re-run `record-evals.ts` into an empty `evals/` folder, then `manifest.ts` and `parity:record -- all` (every golden that reads FX-EVALS changes).

Fixtures are recorded once and are the reference: never regenerate one without regenerating all goldens and saying so in the work log.

## Goldens (`parity/golden/`)

All twelve are recorded by `npm run parity:record -- all` from the CURRENT code through `parity/adapters/<item>.old.ts`. Each file carries the commit it was recorded at, a hash of the source files behind it and the hash of the fixture set. Recording twice gives byte-identical files (`-- all --check`). Each old adapter passes its own golden, also with `PARITY_STRICT=1`.

| Item | Covers | How |
|---|---|---|
| a02 | enum values, constants (`ENGINE_LABELS`, `CLASSIFICATION_COLORS`, `PIECE_SETS`, defaults), the export surface of every file of the item from the type checker (every field of `Game`, `GameEval`, `PositionEval`, `LineEval`, `CurrentPosition`, enum members in order, atom storage keys); FX-STORE imported into fake-indexeddb and exported again (byte-identical flag, counts, stored keys) | node |
| a03 | `math`, `helpers`, `errors` tables over the inputs in `parity/lib/inputs.ts`; `useDebounce`, `useLocalStorage`, `useAtomLocalStorage` driven in jsdom (stored values, JSON encoding, fallbacks); `sounds` driven with a fake `AudioContext` and `fetch` (file per call, resume of a suspended context, decode, gain 0.3, cache, only the last of quick calls plays); `formatPageTitle` and `APP_NAME`; export surface | node + jsdom |
| a04 | every function of `src/lib/chess.ts` over FX-POS and FX-GAMES: material, captured pieces, check, stalemate, mate, per-move sacrifice and recapture flags with the FX-EVALS lines, UCI to SAN, game headers, `formatGameToDatabase`, `getEvaluateGameParams`, evaluation bar and label tables | node |
| a05 | per FX-GAMES game: classification and opening per move, best move, every parsed engine line (multipv, depth, cp, mate, pv), win percentage per position, accuracy, estimated Elo with four rating combinations. Synthetic (inputs in `parity/lib/inputs.ts`): win-percentage curve, accuracy and Elo of seeded walks of 1 to 80 positions, the engine-line parser (deeper line wins, equal depth replaces, bounds, black negation including cp 0 and mates, `bestmove (none)`, ignored lines), the sort rule, the property reader, and 33 hand-made classification cases, one per branch: forced, best, perfect (only good move, changed outcome, exactly even), splendid sacrifice, losing, alternative completely winning, the recapture exclusion, an alternative line at win percentage 0 being ignored (it is falsy in the current code), Black's side, and the integer cps on each side of every threshold (2, 5, 10, 20) for both colours | node |
| a06 | `UciEngine` against a fake `window.Worker` that replays FX-EVALS: full UCI transcript with 1 worker, command multiset with 4 workers, returned `GameEval` and progress for 6 games; next move (Elo, depth, movetime, moves, invalid Elo), live analysis (MultiPV, invalid MultiPV, after shutdown); interplay with a search held until `stop`: a live analysis overtaken by the next, a next move that stops an analysis, `bestmove (none)`, stop while searching and when idle, a worker crash (error event) with the restart and the next request, a review asked while one runs; `getRecommendedWorkersNb` over 12 devices; Stockfish 18 start-up | node |
| a07 | per `EngineName`: worker URL, start-up commands, support flag, label (what the other engine entries do today) | node |
| a08 | chess.com and Lichess clients against FX-HTTP: game lists, dates, avatars (opt-in), cloud eval (opt-in), error paths, URLs requested; `usePlayersData` rendered in jsdom with a router and a query client: names and ratings from headers ("?" and "0" fall back), from the saved game of `?gameId=`, and avatar requests only for chess.com games with the opt-in on | node + jsdom, `fetch` replaced |
| a09 | `useChessActions` in jsdom (moves, illegal move, capture, undo, reset, go to move, PGN loading; each step records the call) with the sound requested per action; the saved-game path through storage; `useGameDatabase` rendered with a router: save with a PGN of variations, without one and with a broken one, the list, `gameFromUrl` for a stored and a missing id, set an evaluation, delete | node + jsdom |
| a10 to a13 | export surface of the derived UI files from the type checker (export names, props as sorted property lists, exported types), and the values of their exported plain-data constants (`PIECE_CODES`, `PIECE_SCALE`, `STRIP_HEIGHT`, `RECAP_COLUMNS`, the classification order of the recap), so a rewrite keeps every import | node |

Goldens contain data, never source text. The adapters do not either, but they import the derived modules and are dirty side (see "Clean copy"); every input an adapter feeds the code that is not a fixture file lives in `parity/lib/inputs.ts` (or, for the call scripts of a06, a08 and a09, is named in the golden: step names, recorded calls, transcripts).

Gated in a browser instead of node: the analysis state atoms and `useCurrentPosition` (A9), the board (A10), the panels and dialogs (A11, A12), the shell (A13). A7 is gated by `parity:engine`; with D1 (Stockfish 18 lite stays) it only removes engines, which a07 shows.

### Export surface (`parity/lib/surface.ts`)

The surface comes from the TypeScript checker, not from the source text: per export its name (`default` for a default export, whose local name is free), type or value, and its type as the checker prints it. Object types and props are sorted property lists (`name?: type`); enums list `Name = value` in declaration order (the order of `Object.values` is behaviour); callables list parameter types without parameter names and the return type, with every component return type written `element`; classes list public members. So a rewrite that writes `function Board(props: Props)` instead of destructuring, renames a parameter, reorders interface fields or spells a type inline passes; one that drops, renames or retypes anything an importer can see fails. The one fact read from the declaration is the key and literal default of an `atomWithStorage` atom (a localStorage key is an interface).

## Tolerance policy (`parity/lib/policy.ts`)

Everything is exact: strings, booleans, nulls, array lengths, object keys, and every number not named below. A rule only loosens a family of numeric paths; the harness refuses an item without an entry, and a new adapter cannot change its own rules. `PARITY_STRICT=1` drops every rule. The report lists the rules it applied.

| Golden | Exact | Loosened | Why |
|---|---|---|---|
| a02 | all | none | stored formats, enum strings, keys |
| a03 | all but the means | `math.harmonic*`, `standardDeviation`, `weighted*` within 1e-9 | floating point; a rewrite may sum in another order |
| a04 | all but the bar | `whiteBarPercentage` within 1e-9 | it is the win percentage of A5 (replaced after A4) |
| a05 | classification on 100 % of moves, openings, best moves, every engine line, parser, sort rule | win percentage and accuracy within 1e-9 (absolute); estimated Elo equal after `Math.round` | the plan's A5 gate: identical classification, accuracy within 1e-9, Elo equal after rounding |
| a06 | the UCI transcript (1 worker), the command multiset (4 workers), every command of the interplay cases, positions, lines, classifications | `result.accuracy` within 1e-9, `result.estimatedElo` after rounding, `progress` within 1e-9 | A6 must be exact on the protocol; the numbers it returns come from the A5 maths, under A5's rule |
| a07 to a13 | all | none | data, URLs, commands, surfaces |

Strings are compared exactly in every golden, so a classification, a SAN move, a UCI command or a label never passes on tolerance. FX-WASM-REVIEW and the UI DOM results are compared as whole JSON (exact); screenshots allow 0.5 % of pixels.

Changes made in the A0 review (Opus): the old default of 1e-9 relative on every number (1e-7 absolute on an accuracy near 100, 2e-6 on an Elo) is replaced by the table above. `perWorkerCommandCounts` was removed from a06: how jobs spread over 4 workers is not behaviour the plan fixes (it fixes the multiset). a05 now stores every engine line instead of the first. The export surface moved from source text (parameter text, local names, declaration order) to the checker. Inputs moved to `parity/lib/inputs.ts`. The cases listed above were added (a03 sounds and title, a05 classification branches and parser cases, a06 interplay, a08 `usePlayersData`, a09 `useGameDatabase`, a10 to a13 constants). `record.ts` runs each item in its own process, and `--check` no longer fails on every new commit.

Known limits: the three chess.com fixtures (`chesscom-rapid-win`, `-blitz-loss`, `-daily-draw`) play the same four moves, so they add one game, not three. The 17 chess.com style games are random play (biased to captures and checks), useful for evaluation swings, not for openings. `useCurrentPosition` and the analysis atoms are gated only in the browser.

## UI baselines (`parity/ui/baseline/root/` and `parity/ui/baseline/sub/`)

Recorded in the A0 review from fresh builds of commit `cd34f67` (same `src/` as `3d084fb`, after the fixes V-1 to V-8):

```sh
npm run build                                                        # out/, base path "/"
NEXT_PUBLIC_BASE_PATH=/sub NEXT_DIST_DIR=.next-sub npm run build     # .next-sub/ (a custom distDir receives the export; out/ is untouched)
node scripts/parity/serve.mjs out 3410 &
node scripts/parity/serve.mjs .next-sub 3411 --prefix /sub &
node scripts/parity/ui.mjs all --base http://127.0.0.1:3410 --update
node scripts/parity/ui.mjs wasmreview --base http://127.0.0.1:3410 --update
node scripts/parity/ui.mjs all --base http://127.0.0.1:3411/sub --update   # tag "sub" follows from the path
```

Then each was run again without `--update`: every DOM result equal and every screenshot at 0.00 % for both tags, and FX-WASM-REVIEW equal. The `/sub` build does not rewrite `tsconfig.json`.

Six scenarios: `routes` (ten routes, no console error, no failed request, 36 screenshots), `offline` (service worker active, every route loads with the network off), `board` (click and drag moves, illegal move, capture, variation, four castlings, en passant, four promotions by click and by drag, flip, user arrow, right-click highlight, 8 screenshots), `analysis` (paste each of the six tree fixtures, review with one worker, move glyphs, walk every move, add a variation, save, reopen from Games; `--games` now defaults to 6, as the A9 gate asks, instead of 1), `import` (chess.com and Lichess lists from FX-HTTP, pick a game, stored keys), `play` (start a ladder game, move, the bot answers, reload resumes, 4 screenshots). Engine requests are blocked for screenshots so they do not depend on search timing; `/puzzles` hides its content because it draws a random puzzle.

Against the old baselines (build of `784c3df`, before V-1 to V-8) the new build differed only where the fixes meant it to: in `analysis` the move labels no longer carry the PGN annotation glyphs (`"7. Bg5 ?"` is now `"7. Bg5"`, `"10... h5 !?, blunder"` is now `"10... h5, blunder"`), and the Home screenshots at 1440 px differed on 0.05 % of pixels. Every other DOM result and screenshot was equal.

Limits:

- Imported usernames are not in localStorage (the storage layer keeps them in IndexedDB); the import scenario records only localStorage keys.
- `analysis` reviews with one worker (`engineWorkersNb` = 1). With several workers positions are shared between engines with different hash tables and the evaluations differ from run to run (observed: accuracy 91 and 79 against 93 and 80).
- `play` records structure, not moves: the bot's reply is random.
- Two of the six tree fixtures do not load through the PGN dialog of the current app: `saavedra` ("Invalid move in PGN: +-") and `deep-nested` ("Invalid move in PGN: %"), both rejected by chess.js; `opera-annotated` loads but logs a page error ("Invalid move in PGN: [Event"). The baseline records these failures as they are (an error entry and the console errors). A rewrite that makes them load changes the baseline on purpose: re-record and say so in the item log.
- `analysis` reads accuracy from the Games table ("92 and 80") and ratings from the page text; the page shows no "%" so `accuracyTexts` is empty.
- A run takes about 7 minutes per tag (`analysis` with six reviews about 3 of them); `wasmreview` about 1 minute.

## FX-WASM-REVIEW

Scenario `wasmreview` reviews six games in the app (Stockfish 18 lite, 1 worker, depth 12, MultiPV 3), saves each and reads the `GameEval` back from IndexedDB. Record it with `parity:ui -- wasmreview --base URL --update`. A6's live gate runs the same scenario through the new wrapper and requires equality (whole JSON, exact). Recorded in the A0 review from the `out/` build of `cd34f67` (after V-1 to V-8): `parity/ui/baseline/root/wasmreview.json`, six games, the full `GameEval` of each with the date replaced by `<date>`. A second run reproduced it exactly, and it is byte-identical to the recording from the build before V-1 to V-8 (the fixes did not touch the review). Only the root tag holds it: the engine does not depend on the base path.

## Clean copy: files the coordinator also removes

`parity/adapters/*.old.ts`, `scripts/parity/gen-store.ts` and `scripts/parity/engine-agreement.ts` import derived modules; `docs/cleanroom/dirty-side-files.txt` lists them. Add them to the removal step:

```sh
xargs -a docs/cleanroom/derived-files.txt rm -rf -- && xargs -a docs/cleanroom/dirty-side-files.txt rm -rf --
```

The implementer works from the fixtures, the goldens, `parity/lib/*` (inputs in `parity/lib/inputs.ts`, the comparison rules in `parity/lib/policy.ts`, the fake worker with held searches and crashes in `parity/lib/common.ts`), the specs, and the `parity/adapters/<item>.new.ts` it writes. A golden records what the code does, not how.

Open point for the coordinator (A0 review): an old adapter holds no derived expression, only import paths, exported names and call scripts (the order of calls in a06, a08 and a09). Removing it means the implementer rebuilds those scripts from step names, recorded calls and transcripts in the golden, which is where a false failure or a weaker new adapter is most likely. Two options: keep the old adapters out and let the spec of A6, A8 and A9 describe each scripted scenario in words (the golden keys are the scenario names); or give the implementer a copy of the old adapter with its import lines removed, which names only public interfaces a spec lists anyway. A5's adapter imports internal helper modules, so the first option fits it better.

## Not shipped

Nothing under `parity/` or `scripts/parity/` reaches the app: no file in `src/` imports them, Next bundles only what pages import, and a search of both fresh exports (`out/`, `.next-sub/`) for harness identifiers (`parity.invalid`, `installFakeWindow`, `stableStringify`, `parity/fixtures`) finds nothing. `tsc --noEmit` (part of `npm run lint`) type-checks the harness with the app; eslint covers `src/` only.

## Determinism

Adapters pin the clock (`installClock`), ids (counter based `crypto.randomUUID`), locale and time zone (`TZ=UTC`, `toLocaleDateString` pinned), the device id and `localStorage`; `fetch`, `window.Worker` and `AudioContext` are fakes that record what they receive. JSON is written with sorted keys. The only wall-clock use is `sleep`, the debounce delays in a03 and the 1 ms sound debounce, with margins of ten times the delay or more. Stored timestamps in a09's hook section come from a frozen clock, so they do not depend on how often the code reads it. Each item records in its own process (about 35 s for all, mostly process and type-checker start-up); `npm run parity -- all` takes about 15 s.

## Re-recorded

Item A1 (remove dead code and Chesskit infrastructure, with D1 = B-2: Stockfish 18 Lite is the only bundled engine) legitimately changed three goldens, each re-recorded alone with `npm run parity:record -- <item>`; every other golden is untouched and passes unchanged:

- `a07` (engine registry): the entries of the ten removed `EngineName` values are gone; only `stockfish_18_lite` remains, with the same worker URL, start-up commands, support flag and label as before.
- `a06` (UCI wrapper): only the "Stockfish 18 start-up" registry case changed. It no longer starts the full Stockfish 18 build, so `names`, `urls` and `init` hold the one Lite engine. The transcripts, command multisets, results and progress are identical.
- `a02` (constants): `ENGINE_LABELS` and `EngineName` list only Stockfish 18 Lite, `STRONGEST_ENGINE` is gone (there is no stronger build), and the new export `normalizeEngineName` (a stored engine name that no longer exists falls back to the default) is listed in the export surface.

The old adapters of a02, a06 and a07 were edited only to stop importing removed modules and constants.

Item A16 (assets: permissive piece sets only, synthesised sounds):

- `a03` (small utilities) re-recorded alone with `npm run parity:record -- a03`. Only the `sounds` section and one type name changed. In the six recorded steps the three Lichess files are no longer fetched and decoded: each first use of a sound now logs `createBuffer 1ch <frames> frames @44100` (error 8820, capture 6174, move 3969 frames) instead of `fetch /sounds/<name>.mp3` plus `decode <n> bytes`, and `start` logs `{"frames":n}` instead of `{"decoded":n}`. Unchanged: which sound plays per call, the debounce (three calls at once: only the last plays), caching (the second use of a sound logs no createBuffer), the context starting suspended and being resumed once, `source -> gain`, `gain 0.3 -> destination`. The export surface of `src/lib/sounds.ts` is identical (verified by diff, the `Sound` parameter type name kept). `recordedAt` and `sourceHash` change as always. The fake AudioContext in `parity/adapters/a03.old.ts` and `a03.new.ts` gained `sampleRate` and `createBuffer` in place of `decodeAudioData`.
- `a09` is not re-recorded: its adapter `parity/adapters/a09.old.ts` was edited so its fake AudioContext reports the same `/sounds/<name>.mp3` strings from the synthesised buffer length, and the golden passes unchanged.
- `a02` (constants): `PIECE_SETS` lists the 7 kept sets (`celtic, chessnut, fantasy, firi, kiwen-suwi, rhosgfx, spatial`) instead of 41, new exports `normalizePieceSet` and the type `PieceSet`; `pieceSetAtom` is now a derived atom that normalises a stored name. This golden was re-recorded for exactly this change in `a18d8e9`.
- UI baselines `parity/ui/baseline/root/{routes,board}` updated: pieces are chessnut instead of cburnett (also in figurines, player strips and the Settings preview). Reviewed by eye: layout, text and colours are unchanged; only piece art differs (largest on analysis and explorer, 2.8 to 3.2 % of pixels). `board.json` additionally records 34 console errors "engine worker failed" in the board scenario, which blocks the engine on purpose: these come from the A6 UCI wrapper (which logs when the worker cannot start), not from A16, and the baseline predated A6. The `sub` baselines were not rebuilt and still show cburnett; refresh them with the `/sub` build.
- `/sub` UI baselines re-recorded on 2026-12-16 from a fresh `/sub` build of `8e95598`+ (after A16, A8, A9): differences against the old ones were the chessnut piece art and the documented A4, A8 and A9 changes (two PGNs now load, NaNh fixed, the annotated variation kept).
- Phase B goldens `b1a` (board, keys, status, perft on all FX-POS and FX-GAMES, fuzz) and `b1b` (evaluation on all FX-POS from both sides) are recorded from the TypeScript Daro engine and compared exactly (policy `b1a: []`, `b1b: []`); the new adapters run the committed WASM build.
- Phase B golden `b1c` (search: 500 FX-POS positions spread over the file at depths 1 to 6, each search on a fresh table with a 60,000-node cap, compared on best move, depth reached, score, mate, node count, PV and every iteration; plus `scoreRootMoves` on 100 of them with an integer and a fractional margin) is recorded from `search.ts` and compared exactly (policy `b1c: []`); the new adapter runs the committed WASM build.
- Phase B golden `b1d` (human model: `getDaroMove` at levels 400 to 2000 step 200 on the 500 `b1c` positions with seeds 1 to 5, 22,500 answers compared on move, evaluation, depth and nodes; plus 2,000 Gaussian samples of `rng.ts`) is recorded from `human.ts` and `engine.ts` and compared exactly (policy `b1d: []`); its own test `parity/b1d/b1d.parity.test.ts` holds the plan's gate (99.5 % identical moves per level, each differing move explained by a Gaussian sample whose bits differ, integers exact) and logs every mismatch with both noise values in `parity/reports/b1d.json`; the new adapter runs the committed WASM build.
- Phase B goldens `b1a`, `b1b`, `b1c` and `b1d` are frozen since B1f (2026-12-16). B1f removed the TypeScript Daro engine (`board.ts`, `eval.ts`, `search.ts`, `human.ts`, `engine.ts`, `rng.ts` in `src/lib/engines/daro`) after the WASM build had answered all four goldens identically, and retired their old adapters `parity/adapters/b1a.old.ts` to `b1d.old.ts` with it. The goldens stay valid and `npm run parity -- b1a b1b b1c b1d` still compares the WASM build with them exactly; they can no longer be re-recorded (`parity:record` lists only items with an old adapter, so `-- all` skips them). The TSV references of the native Rust tests (`rust/daro-core/tests/data/ts_reference.tsv`, `search_reference.tsv`, written by the removed `scripts/wasm/ts-reference.ts`) are frozen the same way. A change that alters the engine's behaviour on purpose (for example B1e, tuned weights) needs new goldens recorded from the Rust build, with the reason written here.
