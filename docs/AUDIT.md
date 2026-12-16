# Open Chess codebase audit

Audited at upstream/main commit 9622d50 ("MoveClassification turn bug fixed (#92)"), which is also the checked-out HEAD. All findings come from reading the code, plus two things that were actually executed: `npm run lint` and a throwaway production build in a scratch copy (outside the repo). Anything not verified is marked "Unverified".

Source files are in `src/` (110 files). Paths below are relative to the repo root.

## 1. Framework, state, UI, build and deploy

Stack, with installed versions:

- Next.js 16.2.3, pages router (`src/pages/index.tsx`, `play.tsx`, `database.tsx`, `_app.tsx`, `_document.tsx`). Turbopack is the bundler for both `next dev` and `next build` (the build log prints "Next.js 16.2.3 (Turbopack)").
- React 19.2.5 with the React Compiler on (`reactCompiler: true`, `next.config.ts` line 8; `babel-plugin-react-compiler` 1.x).
- TypeScript 5.7 with strict mode, `noUnusedLocals`, `noUnusedParameters`, `noImplicitReturns` (`tsconfig.json`). Path alias `@/*` maps to `./src/*`.
- MUI 6.4.11 (`@mui/material`, `@mui/lab`, `@mui/x-data-grid`) with Emotion. Theme is built in `src/sections/layout/index.tsx` (dark mode default, primary `#3B9AC6` from `src/constants.ts`).
- jotai 2.11.0 for shared state. `@tanstack/react-query` 5 is used only to fetch chess.com avatars (`src/hooks/usePlayersData.ts`).
- Charts: recharts 2.15 (eval graph). Icons: `@iconify/react` 5.1 (see section 7). Fonts: `@fontsource/roboto` (self-hosted).
- Storage: `idb` 8.0.1 over IndexedDB, plus localStorage (section 8).

State management model: there is no global store object. Module-level jotai atoms live in `src/sections/analysis/states.ts`, `src/sections/play/states.ts` and `src/components/board/states.ts`. Chess positions are held as whole `Chess` instances inside atoms and are replaced (never mutated in place) on each move.

Build and deploy:

- `next.config.ts` exports a function of `phase`. Only when `phase === PHASE_PRODUCTION_BUILD` does it set `output: "export"`, so `npm run build` produces a fully static site in `out/` (pages: `index.html`, `play.html`, `database.html`, `404.html`). `images.unoptimized` is true, `trailingSlash` false, `reactStrictMode` true.
- In dev only, it adds a `headers()` rule that sets `Cache-Control: public, max-age=31536000, immutable` and `Age: 181921` on `/engines/*`. These headers do not exist in the static export; hosting must supply them.
- The config is wrapped in `withSentryConfig(...)` (org from `SENTRY_ORG`, project "javascript-nextjs", `widenClientFileUpload`, `deleteSourcemapsAfterUpload`, and a `webpack:` block with `treeshake.removeDebugLogging` and `reactComponentAnnotation`). The `webpack:` block does nothing under Turbopack. Sentry also prints "Sending telemetry data on issues and performance to Sentry" during the build (observed). Source map upload is skipped without an auth token.
- `npm run deploy` is `lint && build && cdk deploy`.
- AWS CDK (`cdk/app.ts`, `cdk/app-stack.ts`, `cdk.json`): stack "FreechessWebapp" in region `eu-west-3`, hard-coded domain `chesskit.org`, `pagePaths: ["play", "database"]`. The stack renames `out/play.html` to `out/play` and `out/database.html` to `out/database` (extensionless routes), creates two private S3 buckets (main and engines), uploads `out/` minus `engines` to the main bucket with 1 day cache, HTML with no-cache, and `out/engines` to the engines bucket under prefix `engines` with 365 day immutable cache. CloudFront fronts both (Origin Access Control), `/engines/*` routes to the engines bucket, a DNS-validated ACM certificate is created in us-east-1, and a Route53 alias is added. No response headers policy is attached, so no COOP or COEP headers are sent on AWS. This whole stack is tied to the upstream owner's domain and account and is useless for a private personal deployment.
- Docker (`docker/Dockerfile`, `docker-compose-dev.yml`, `docker-compose-prod.yml`, `docker/nginx.default.conf`): multi-stage build (`node:22-slim` runs `npm install && npm run build`, then nginx serves `out/`). The nginx config redirects 80 to 443 for `chesskit.org`, expects certs at `docker/certs/chesskit.org.*`, enables gzip (including wasm), serves `/play` and `/database` via `try_files /$1.html`, and adds `Cross-Origin-Embedder-Policy: require-corp` and `Cross-Origin-Opener-Policy: same-origin` on `/`, `/engines/` and the two pages. See section 3 for why these are not needed and a possible side effect.
- Result of a trial build (executed in a scratch copy, without `public/engines`): compiles in about 10 s, TypeScript passes, 5 static pages exported, output about 8 MB without engines. With engines, `out/` carries roughly 390 MB of wasm and nnue files.

Practical note for a private deployment: any static host works (nginx, Caddy, Cloudflare Pages, GitHub Pages) as long as `.wasm` is served with a correct MIME type and `/play` and `/database` resolve to the `.html` files. `cdk/`, `cdk.json`, `docker/certs` and the CloudFront logic can be dropped or replaced. (Done: `cdk/`, `cdk.json`, `docker/`, `.dockerignore`, the `deploy` script and the CDK packages were removed; the README has a hosting note.)

## 2. Rules library, board component and wiring

Rules: `chess.js` 1.2.0 (`package.json` `^1.2.0`, installed 1.2.0). It is used everywhere (`new Chess()`, `.move`, `.undo`, `.history({ verbose: true })`, `.pgn()`, `.loadPgn()`, `.getHeaders()`, `.getComments()`). No other rules code exists. Helper functions on top of it are in `src/lib/chess.ts` (UCI to SAN, game over detection, headers, material difference, sacrifice and recapture detection, captured pieces, castling normalisation `formatUciPv`).

Board: `react-chessboard` 4.7.3 (react-dnd based, uses `react-dnd-html5-backend`). Peer range is `react >= 16.14`, so it works with React 19 but is an old, lightly maintained library.

Wiring of `src/components/board/index.tsx` (the only board component):

- Props (`Props`, lines 22-34): `id`, `canPlay` (`Color | boolean`), `gameAtom` (a `PrimitiveAtom<Chess>`), `boardSize`, `whitePlayer`, `blackPlayer`, `boardOrientation`, `currentPositionAtom` (defaults to a throwaway `atom({})`), `showBestMoveArrow`, `showPlayerMoveIconAtom`, `showEvaluationBar`.
- The board reads the position purely from `gameAtom` (`position={game.fen()}`). It owns no game history. Moves are written back through `useChessActions(gameAtom).playMove` (`src/hooks/useChessActions.ts`), which clones the game by round-tripping through PGN and replaces the atom value.
- `currentPositionAtom` (type `CurrentPosition` in `src/types/eval.ts`: `lastMove`, `eval`, `lastEval`, `currentMoveIdx`, `opening`) feeds the last-move highlight, the move classification icon, the best-move arrow and the evaluation bar.
- Local UI atoms are created per board instance with `useMemo(() => atom(...))`: `clickedSquaresAtom` (right-click highlights) and `playableSquaresAtom` (legal move dots). Local React state holds `showPromotionDialog`, `moveClickFrom`, `moveClickTo`.
- Square renderer: `getSquareRenderer` in `src/components/board/squareRenderer.tsx` returns a memoised, forwardRef component passed as `customSquare`. Each square subscribes to derived jotai atoms (is clicked, is playable, is from or to square of the last move, classification) so only affected squares re-render. It draws the highlight overlay (colour from `CLASSIFICATION_COLORS`, else yellow `#fad541`), the legal move dot, and the classification PNG badge from `/icons/<classification>.png` at the destination square. It applies a counter `hue-rotate` so board hue changes do not tint highlights. It has a hand-written memo comparator (`areChildrensEqual`, `areObjectsEqual` in `src/lib/object.ts`).
- Arrows: `customArrows` is a single best-move arrow, built from `position.lastEval.bestMove`, shown only if `showBestMoveArrow` is true and the played move was not Best, Opening, Forced or Perfect. Colour is the "Best" classification colour spun by `-boardHue`. Right-click arrows drawn by the user come from react-chessboard's built-in arrow drawing.
- Promotion: click-to-move detects a pawn reaching rank 8 or 1 (lines 125-133), sets `showPromotionDialog` and `promotionToSquare={moveClickTo}`, and `onPromotionPieceSelect` plays the move with the chosen piece. Drag-and-drop passes `promotion: piece[1]?.toLowerCase() ?? "q"` (line 70). For a pawn that is "p", and chess.js 1.2.0 rejects `promotion: "p"` on a promoting move (tested in node; on a non-promoting move the field is ignored). Whether react-chessboard routes promotion drops through `onPieceDrop` or through the promotion dialog was not tested in a browser, so check drag promotion before relying on it (Unverified).
- Pieces: `customPieces` maps the 12 piece codes to `<Box>` elements using `background-image: url(/piece/<set>/<code>.svg)`. 41 piece sets are listed in `PIECE_SETS` (`src/constants.ts`), assets in `public/piece/`. `pieceSetAtom` (`"pieceSet"`, default `maestro`) and `boardHueAtom` (`"boardHue"`) are `atomWithStorage` in `src/components/board/states.ts`.
- Other: animation 200 ms, `isDraggablePiece` returns false when game over or `canPlay` does not match the piece colour, board `id` is `${boardId}-${canPlay}` so the board remounts when `canPlay` changes. `PlayerHeader` (name, rating, avatar, captured pieces) and `EvaluationBar` are rendered around the board.

Two boards exist: analysis (`src/sections/analysis/board/index.tsx`, uses `boardAtom`) and play (`src/sections/play/board.tsx`, uses the play `gameAtom`).

## 3. Stockfish builds, default engine, worker wrapper

Bundled in `public/engines/` (after item A1; the Stockfish 11, 16, 16.1, 17, 17.1 builds and the full Stockfish 18 build were deleted, about 377 MB less):

- `stockfish-18/`: `stockfish-18-lite-single.js` 20,670 plus `.wasm` 7,295,411, with `LICENSE-GPL-3.0.txt` and `SOURCE.md` (a separately licensed GPL-3.0 component). About 7 MB in total.

Earlier versions of this audit described Stockfish 11 (HCE JS port), 16, 16.1, 17, 17.1 and the full 108 MB Stockfish 18 (6 wasm parts); see git history before A1 for their sizes. `ENGINE_LABELS` (`src/constants.ts`) now has the single entry for Stockfish 18 Lite.

Default engine: `DEFAULT_ENGINE = EngineName.Stockfish18Lite` (7 MB, NNUE-lite), the only `EngineName` (`src/constants.ts`). The analysis page default is `engineNameAtom = DEFAULT_ENGINE` (`src/sections/analysis/states.ts`); play uses `enginePlayNameAtom = DEFAULT_ENGINE`. The stored choice lives in localStorage keys `engine-name` and `engine-play-name`. A stored name that is not a known engine (a removed build) falls back to the default through `normalizeEngineName` (`src/constants.ts`, tested in `src/constants.test.ts`); the settings screens, `useEngine`, the engine line header and the sidebar footer all apply it.

Selection and wrappers:

- `src/hooks/useEngine.ts` takes an `EngineName`, calls `pickEngine` (a switch to `Stockfish18.create()` in `src/lib/engine/stockfish18.ts`), keeps the engine in state and shuts down the previous one on change or unmount. It does nothing when wasm is unsupported. It is called independently by `AnalyzeButton` (analysis) and `play/board.tsx` (play), so each page owns its own engine.
- `Stockfish18.create()` builds a relative path (`engines/stockfish-18/stockfish-18-lite-single.js`, with no leading slash) and calls `UciEngine.create(name, path, customInit?)`. `isSupported()` is `isWasmSupported()` (`src/lib/engine/shared.ts`).
- `src/lib/engine/worker.ts`: `getEngineWorker(path)` does `new window.Worker(path)` (classic worker, the engine JS is the worker script) and returns an `EngineWorker` with `uci(command)` (postMessage), `listen` (replaceable message callback) and `terminate`. `sendCommandsToWorker(worker, commands, finalMessage, onNewMessage)` installs a `listen` that collects lines until one starts with `finalMessage` (for example `readyok`, `uciok`, `bestmove`), then resolves with all lines. `getRecommendedWorkersNb()` returns the minimum of a CPU-based value (`max(1, round(cores-4), floor(cores*2/3))`), a memory-based value (`navigator.deviceMemory`, else 4) and a device cap (iOS 2, mobile 4, else 8).
- `src/lib/engine/uciEngine.ts` (`UciEngine`): a pool of workers, one job queue. Each worker is initialised with `uci`, `setoption name MultiPV value 3`, optional custom init, `ucinewgame`, `isready`. Key methods: `evaluateGame` (full-game review: sets MultiPV, sets the number of workers, evaluates every FEN in parallel with `go depth N`, short-circuits checkmate and stalemate positions, then calls `getMovesClassification`, `computeAccuracy`, `computeEstimatedElo`), `evaluatePositionWithUpdate` (live analysis with throttled partial results every 60 ms, and a Lichess cloud-eval short circuit, see section 7), `getEngineNextMove` (play mode, section 4), `stopAllCurrentJobs` (clears queue, sends `stop` and `isready`), `shutdown`. MultiPV is validated to 2..6. Defaults: depth 14 (`engineDepthAtom`), MultiPV 3, workers from `engineWorkersNbAtom`.
- `useCurrentPosition` (`src/sections/analysis/hooks/useCurrentPosition.ts`) drives live analysis for the board position and caches results in `savedEvalsAtom` (in memory, keyed by FEN, not persisted).

Threading: every bundled build is a "single" build (all file names contain `-single`). There is no `SharedArrayBuffer` string in any of the engine JS files (grepped). Parallelism is achieved by running several independent engine workers, each with its own wasm instance and memory, not by Stockfish `Threads`. Therefore COOP and COEP headers are not required. They only appear in `docker/nginx.default.conf`. They are harmless for the engines but have a side effect: `Cross-Origin-Embedder-Policy: require-corp` on the pages blocks cross-origin images that lack CORS or CORP headers, so chess.com avatars (section 7) may be blocked when served by that nginx config (Unverified, not tested in a browser). If multi-threaded engine builds are added later (for example for a stronger analysis engine), COOP and COEP would become mandatory, and the host would have to send them.

## 4. Play vs engine: strength control

Code path: `src/sections/play/gameSettings/gameSettingsDialog.tsx` sets `engineEloAtom` (persisted as localStorage `engine-elo`, default 1320 in `src/sections/play/states.ts`). `src/sections/play/board.tsx` effect (lines 33-56) runs when the FEN or `isGameInProgress` changes and it is the engine's turn:

1. Starts `sleep(1000)` as a minimum think time.
2. Calls `engine.getEngineNextMove(gameFen, engineElo)`.
3. Awaits the sleep, then plays the move with `playMove(uciMoveParams(move))`.

Inside `UciEngine.getEngineNextMove` (`src/lib/engine/uciEngine.ts` lines 406-429): stop all jobs, `setElo(elo)`, then `position fen <fen>` and `go depth 16` (the default `depth = 16`; the caller does not pass another value). `setElo` (lines 98-120) rejects values outside the range, then sends `setoption name UCI_LimitStrength value true` and `setoption name UCI_Elo value <elo>` to every worker, each followed by `isready`. It caches the last value in `this.elo` so options are only resent when the Elo changes. Note that `UCI_LimitStrength` is never reset to false, so reusing the same `UciEngine` for analysis after a play game would give a weakened engine. In practice the analysis page and the play page create separate engines.

Exact limits:

- Floor: 1320. Ceiling: 3190. Enforced in code at `uciEngine.ts` line 103 (`elo < 1320 || elo > 3190` throws "Invalid Elo value") and by the slider in `gameSettingsDialog.tsx` lines 170-171 (`min={1320} max={3190} step={10}`, `marksFilter={374}`). These are the Stockfish 16.1+ native `UCI_Elo` limits.
- Fixed delay: 1000 ms minimum per move (`board.tsx` line 45).
- Depth: fixed at 16 (a cap; Stockfish's own skill logic limits the effective depth and picks sub-optimal moves at low Elo).
- No time controls, no clocks, no per-bot personality. All bots are the same engine with one number changed.
- Engine MultiPV stays at the pool default of 3 during play (wasted work; Stockfish internally uses at least 4 lines when strength is limited).
- Changing the Elo during a game has no effect on the current game because the effect depends only on `gameFen` and `isGameInProgress`.

Compatibility caveats:

- Stockfish 11 had no `UCI_Elo` option; it was deleted in item A1, so the remark no longer applies.
- Real lower bound of human-like play is 1320; a ladder for beginners below that needs another approach (own engine, depth 1 to 3 with random move mixing, or Skill Level). The planned own lightweight engine should cover this.
- Elo calibration: the `UCI_Elo` scale is calibrated against CCRL Blitz at a stated time control, not Lichess or chess.com ratings, so displayed bot ratings will not match online ratings.

## 5. Analysis board: variations, gameAtom vs boardAtom

Status: replaced. The analysis state is now a move tree from `src/lib/tree` plus a cursor (`treeAtom`, `cursorAtom` in `src/sections/analysis/states.ts`). Playing a different move adds a variation, PGN import and export keep variations, comments and NAGs, and the review runs on the main line. `gameAtom` (main line) and `boardAtom` (start to cursor) survive as chess.js views whose writes go through the tree. `src/lib/tree/README.md` describes the model and the adapters. The rest of this section describes the code before the change and the plan it followed.

Verdict: the analysis board does not support a variation tree. It supports one main line (the loaded game) plus a "scratch" line the user can play on top of any prefix of that main line, plus engine lines that are shown as text and can be clicked to push their moves onto the scratch line.

The two atoms (`src/sections/analysis/states.ts`, both `atom(new Chess())`):

- `gameAtom`: the loaded game (from PGN, chess.com, Lichess, the saved database, URL query `gameId` or `lichessGameId`, or a `window.postMessage({ pgn, orientation })`). It is the full main line, with headers. It is the source for the move list, the review, saving and "copy PGN".
- `boardAtom`: what the board actually shows and where user moves go. When a game is loaded, `resetToStartingPosition(pgn)` sets `boardAtom` to the starting position of that game (headers preserved, moves empty). Navigation works by replaying moves from `gameAtom` onto `boardAtom`:
  - Next move (`nextMoveButton.tsx`, ArrowRight): enabled only if the board history is a strict prefix of the game history (compared as joined SAN strings). It then plays `game.history({verbose:true})[boardHistory.length]` on the board.
  - Click on a move in the list (`moveItem.tsx`): `goToMove(idx, gameToUse)` reloads the full PGN into a new `Chess` and `undo()`s back to `idx`.
  - Go to last position (ArrowUp, `goToLastPositionButton.tsx`): `setBoardPgn(game.pgn())`.
    - Previous move and reset-to-start buttons (`panelToolbar/index.tsx`) call `undoMove` and `resetToStartingPosition` on `boardAtom`.

What happens when the user plays a different move: `Board` calls `playMove` on `boardAtom` (`useChessActions`), which does `copyGame()` (a `new Chess()` plus `loadPgn(game.pgn())`), then `move()`, then `setGame(newGame)`. If the board was a prefix of the game, the new board history now diverges from `gameAtom`. Consequences, all visible in code:

- `useCurrentPosition` (lines 34-62) only sets `currentMoveIdx`, `eval` and `lastEval` from `gameEvalAtom` when the board history is a prefix of the game history. After a divergence, `position.eval` is undefined, so the engine analyses the new position live (`evaluatePositionWithUpdate`) and move classification for the single last move is recomputed from two live evals and the previous two FENs.
- Next move is disabled (history is no longer a prefix), "go to last position" (ArrowUp) overwrites the board with the main line and silently discards the user's line.
- The moves panel (`movesPanel/index.tsx`) shows `game.history()` when non-empty, otherwise `board.history()`. The user's divergent moves are not shown in a list at all when a game is loaded.
- If the user steps back and plays a different move at the same point, the earlier alternative is lost (there is exactly one board history).
- `chess.js` itself has no tree: `loadPgn` parses but discards variations (tested here: `1. e4 {good} e5 (1... c5 2. Nf3) 2. Nf3 Nc6 *` loads as `e4 e5 Nf3 Nc6`, comments are kept in `getComments()`, the variation is dropped). `undo()` then `move()` replaces the line.
- Every move clones the whole game through PGN (O(n) per move) and `Chess` instances are stored in atoms; React Compiler and jotai both rely on the new-instance replacement for change detection.

What must change for a real variation tree:

1. A new data model, independent of `chess.js` internals: nodes with `id`, `parentId`, `children[]` (first child is the main line), `san`, `uci`, `fen` (after), `comment`, `nags`, optional `eval` and `classification`. A `currentNodeId` atom plus a derived path-from-root. `gameAtom` and `boardAtom` should collapse into this tree plus a pointer, with the `Chess` instance derived (or cached per node by FEN).
2. Navigation becomes pointer moves (parent, first child, specific child, jump to node), not replay and undo. Arrow keys and the moves list operate on the pointer. Next move picks the first child.
3. Playing a move checks existing children for the same UCI and either follows it or appends a new child (promoting nothing by default). Deleting and promoting a variation need explicit actions.
4. Evaluation storage keyed by FEN (already half there via `savedEvalsAtom`) rather than by index into `gameEval.positions`. `GameEval` should become per-node or per-FEN, and move classification must be computed per edge (parent FEN to child FEN), which `getMovesClassification` can do with small changes since it already takes `fens` and `uciMoves` arrays (feed it the path).
5. The moves panel needs a recursive renderer (inline brackets or indented variation lines), with `currentMoveIdx` replaced by node id.
6. PGN import and export with variations, comments and NAGs: replace `chess.js` `loadPgn` for this with a PGN parser that keeps recursive annotation variations (for example `@mliebelt/pgn-parser` or `chessops`), and write a serialiser. `chess.js` stays useful for move legality and FEN generation per node.
7. Persistence: the IndexedDB `games` store keeps `pgn: string` and `eval`. Store the PGN with variations as the source of truth; keep `eval` keyed by FEN.
8. Engine lines (`lineEvaluation.tsx`) call `addMoves` on `boardAtom`; they should append a variation to the tree at the current node instead.
9. `useCurrentPosition` and the opening lookup must read from the current node. Opening detection already works from the board history, so it survives the change.
10. Board component: `Board` takes a `PrimitiveAtom<Chess>`. Either keep that contract by deriving a `Chess` atom from the current node (smallest change), or switch it to take a FEN plus an `onMove` callback (cleaner). The play page could keep using the existing contract.

## 6. Game review: classification, accuracy, estimated Elo

Files: `src/lib/engine/helpers/{winPercentage,moveClassification,accuracy,estimateElo,parseResults}.ts`, orchestrated by `UciEngine.evaluateGame`.

Raw evaluation: for each FEN of the game (`getEvaluateGameParams` gives `n+1` FENs and `n` UCI moves), run `go depth D` (default 14, UI range 10 to 30) with MultiPV M (default 3, UI range 2 to 6). `parseResults.ts` keeps the deepest info line per `multipv` index and normalises scores to White's point of view (negates cp and mate when Black is to move). Checkmate positions are given `mate = -1` (White mated) or `+1`; stalemate gets `cp = 0`. Lines are sorted with mates first.

Win percentage (`winPercentage.ts`):

- From centipawns: `cp` is clamped to [-1000, 1000]; `winChances = 2 / (1 + exp(-0.00368208 * cp)) - 1`; `win% = 50 + 50 * winChances`. This is Lichess's formula.
- From mate: `100` if mate is positive, else `0`.

Move classification (`moveClassification.ts`, function `getMovesClassification`). Positions are White-POV win percentages, and a move's change is `diff = (winAfter - winBefore) * (whiteMoved ? 1 : -1)`. The order of checks for each move is:

1. Opening: if the position's FEN (board part only) is in `src/data/openings.ts` (13,606 lines, name plus FEN), class is Opening and the opening name is recorded.
2. Forced: if the previous position had only one legal line (`prevPosition.lines.length === 1`).
3. Splendid (the "brilliant" equivalent): requires an alternative line to exist, `diff >= -2`, the move is a piece sacrifice (`getIsPieceSacrifice` in `src/lib/chess.ts`: plays the move plus the engine PV, stops after a quiet move, cancels equal trades, ignores pawn-only trades, and requires material change for the mover below zero), the mover is not losing after the move (win% not below 50 for the mover), and the best alternative was not already completely winning (above 97 for White, below 3 for Black).
4. Perfect (the "great" equivalent): requires an alternative line, `diff >= -2`, not a simple piece recapture of the previous move (same destination square with a piece there), not losing, alternative not completely winning, and either "changed game outcome" (`diff > 10` and the win% crossed 50) or "only good move" (best alternative line is more than 10 points worse than the played result).
5. Best: played move equals the engine's `bestMove` from the previous position.
6. Otherwise by `diff`: below -20 Blunder, below -10 Mistake, below -5 Inaccuracy, below -2 Okay, else Excellent.

Enum values (`src/types/enums.ts`): Blunder, Mistake, Inaccuracy, Okay, Excellent, Best, Forced, Opening, Perfect, Splendid. Colours in `CLASSIFICATION_COLORS`, icons in `public/icons`.

Accuracy (`accuracy.ts`, `computeAccuracy`), adapted from Lichess:

- Per move: `winDiff = max(0, lossInWinPercentForThePlayerWhoMoved)`, `raw = 103.1668100711649 * exp(-0.04354415386753951 * winDiff) - 3.166924740191411`, then `acc = clamp(raw + 1, 0, 100)` (the "+1" is the uncertainty bonus used by Lichess).
- Weights: window size `w = clamp(ceil(positions / 10), 2, 8)`; for each move a window of win percentages around it (half window `round(w/2)`, clamped at both ends); weight is `clamp(standardDeviation(window), 0.5, 12)`. Volatile positions count more.
- Per player (even index White, odd Black): `(weightedMean(accuracies, weights) + harmonicMean(max(acc, 10))) / 2`.

Estimated Elo (`estimateElo.ts`, `computeEstimatedElo`), returns undefined for fewer than 2 positions:

- Position score: `cp` clamped to [-1000, 1000]; mate becomes plus or minus 1000.
- Average centipawn loss (CPL) per player: White move loss is `0` if the eval rose, else `min(prevCp - cp, 1000)`; Black symmetric; sum divided by `ceil((n-1)/2)` White moves and `floor((n-1)/2)` Black moves.
- Without a known rating: `elo = 3100 * exp(-0.01 * cpl)`.
- With a known rating (header Elo, or the opponent's rating if the player's is missing): `expectedCpl = -100 * ln(min(rating, 3100) / 3100)`; `diff = cpl - expectedCpl`; if `diff > 0` then `elo = rating * exp(-0.005 * diff)`, else `elo = rating / exp(-0.005 * |diff|)`. This is a heuristic anchored on the player's rating, not a calibrated performance rating, and it is noisy on short games.

Notes: classification depends on MultiPV being at least 2 (otherwise there is no alternative line, which disables Splendid and Perfect). Only the best line's cp or mate is used for each position. When a book move is detected, no accuracy exemption is made (opening moves still count in accuracy). A fixed 1000 cp cap bounds CPL per move.

## 7. Analytics, trackers, ads, donations and external network calls

Summary: no ads and no donation links exist in the code. There are error reporting and analytics SDKs that are present but mostly dormant without environment variables, a number of third party requests that happen at runtime (Iconify and Lichess in particular), and some user-initiated API calls.

Entry format: item, file and line, trigger, destination, classification.

1. Sentry initialisation: `sentry.client.config.ts`. Intended trigger: page load, only if `NEXT_PUBLIC_SENTRY_DSN` is set and `document.location.hostname === "chesskit.org"`; session replay on error at 100%, traces sample rate 1, `maskAllText: false`, `maskAllInputs: false`, adds `hardwareConcurrency` to scope. Destination: the DSN host (sentry.io ingest). Finding: in the Turbopack production build this file is not injected. A grep of the built chunks found no `replaysOnErrorSampleRate`, no `document.location.hostname` check and no `chesskit.org` string, so `Sentry.init` never runs. Next 16 with Turbopack expects `instrumentation-client.ts`, and the webpack-only plugin that injected this file is not active. Classification: remove (delete file).
2. Sentry capture: `src/lib/sentry.ts` (`logErrorToSentry`), called from `src/lib/lichess.ts` line 50 when a cloud-eval fetch fails. Trigger: error in Lichess eval. Since Sentry is not initialised, `Sentry.isInitialized()` is false and it only does `console.log`. Classification: remove (replace with `console.error`).
3. Sentry context: `src/sections/loadGame/loadGameDialog.tsx` lines 19 and 51: imports `setContext` from `@sentry/react` (not a direct dependency, only transitive through `@sentry/nextjs`) and calls `setSentryContext("loadedGame", { pgn })` for every loaded game. This would attach full PGNs to any future Sentry event. No network call by itself while Sentry is uninitialised. Classification: remove.
4. Sentry build integration: `next.config.ts` `withSentryConfig` plus `SENTRY_ORG`. Trigger: `npm run build`. Destination: Sentry telemetry endpoint (the build log says telemetry is sent; source map upload is skipped without auth token). The SDK is also bundled into the client even though unused. Classification: remove (unwrap config, remove `@sentry/nextjs` from `package.json`).
5. Firebase Analytics: `src/lib/firebase.ts`. Initialises the Firebase app at module import time if `NEXT_PUBLIC_FIREBASE_PROJECT_ID` is set, and calls `getAnalytics` if supported. `logAnalyticsEvent(name, params)` sends events unless hostname is `localhost`. Call sites: `src/sections/play/gameSettings/gameSettingsDialog.tsx` line 97 (`play_game` with engine, engineElo, playerColor) when starting a game, and `src/sections/analysis/panelHeader/analyzeButton.tsx` line 81 (`analyze_game` with engine, depth, multiPv, nbPositions) after each analysis. Destination: Google Analytics and Firebase endpoints (`www.googletagmanager.com`, `firebase.googleapis.com`, `www.google-analytics.com`) plus `firebaseinstallations.googleapis.com`. Without the env vars at build time nothing is sent (the build bundles the Firebase SDK and reads those `NEXT_PUBLIC_*` names, confirmed in the output chunks). Classification: remove (delete the file, both call sites, and the `firebase` dependency).
6. Iconify runtime icon fetching: `@iconify/react` `<Icon icon="prefix:name" />` is used with string ids in about 15 files (`NavBar.tsx`, `NavMenu.tsx`, `ToolbarButton.tsx` callers, `pages/index.tsx`, `pages/database.tsx`, load game components, and others). With string names and no bundled icon data, the library requests icon JSON from `https://api.iconify.design`, with fallbacks `https://api.simplesvg.com` and `https://api.unisvg.com`. The three hosts are present in the built chunks. Trigger: first render of any icon, on every page load (results are cached in memory only, plus an optional storage cache). Sends the icon names and the user's IP and User-Agent. It also makes the app fail to render icons offline. Icon ids used (28): `eva:flip-fill`, `heroicons:hashtag-20-solid`, `material-symbols:calendar-today`, `material-symbols:timer-outline`, `material-symbols:upload`, `mdi:brightness-4`, `mdi:brightness-7`, `mdi:chart-line`, `mdi:close`, `mdi:delete-outline`, `mdi:format-list-bulleted`, `mdi:github`, `mdi:info-outline`, `mdi:magnify`, `mdi:menu`, `mdi:settings`, `ri:arrow-left-s-line`, `ri:arrow-right-s-line`, `ri:clipboard-line`, `ri:discord-fill`, `ri:folder-check-line`, `ri:save-3-line`, `ri:skip-back-line`, `ri:skip-forward-line`, `streamline:chess-pawn`, `streamline:clipboard-check`, `streamline:database`, `streamline:magnifying-glass-solid`. Classification: remove the runtime fetch. Fix by bundling the icon data (`@iconify/react`'s `addCollection` or `addIcon` with data from `@iconify-json/*` packages installed as dev dependencies, or per-icon `@iconify-icons/*` imports), or replace with `@mui/icons-material`. This also fixes offline use.
7. Lichess cloud eval: `src/lib/lichess.ts` `fetchLichessEval`, called from `UciEngine.evaluatePositionWithUpdate` (`uciEngine.ts` line 367) for every live analysis position, automatically. Request: `GET https://lichess.org/api/cloud-eval?fen=<fen>&multiPv=<n>` with a 500 ms timeout. Sends every analysed FEN (all positions of the user's own games and openings) and the IP to Lichess. If the cloud eval has enough lines and depth it replaces the local engine result. It also silently mixes engine strengths in the analysis. Classification: remove (or make opt-in with a visible setting, default off; for a training app a deterministic local engine is preferable).
8. Lichess game import: `getLichessUserRecentGames` (`https://lichess.org/api/games/user/<name>?...`) from `lichessInput.tsx`, `fetchLichessGame` (`https://lichess.org/game/export/<id>?...`) from `loadGame.tsx` when the URL has `?lichessGameId=`. Trigger: user types a username and searches, or opens such a URL. Classification: keep (user-initiated). Make the URL-triggered one explicit.
9. chess.com game import: `getChessComUserRecentGames` (`https://api.chess.com/pub/player/<name>/games/<year>/<month>` for the current and previous month) from `chessComInput.tsx`. Trigger: user searches. Classification: keep (user-initiated).
10. chess.com avatars: `getChessComUserAvatar` (`https://api.chess.com/pub/player/<name>`), via `usePlayersData.ts`, runs automatically when the PGN `Site` header contains "chess.com" and a real player name is set. The returned avatar image is then loaded by an MUI `Avatar` from chess.com's image CDN. Trigger: opening any loaded or saved chess.com game. Sends the player name of both sides. Classification: make opt-in or remove (cosmetic, automatic, and the image fetch may be blocked by the nginx COEP header).
11. Navigation bar links: `src/sections/layout/NavBar.tsx` lines 84 (Discord invite `https://discord.gg/Yr99abAcUr`) and 94 (`https://github.com/GuillaumeSD/Chesskit`). Plain anchors with `rel="noopener noreferrer"`, no request until clicked. Classification: remove (not this project's links; also removes two icon fetches).
12. Open Graph and Twitter meta: `src/pages/_document.tsx` lines 29-58 point to `https://chesskit.org/` and `https://chesskit.org/social-networks-1200x630.png`, and the description says "Analyze your chess games for free ...". No request from the app itself; crawlers and link previews only. `public/site.webmanifest` also carries the Chesskit name. Classification: remove or rewrite for Open Chess (and delete `public/social-networks-1200x630.png` if unused).
13. Fonts: `@fontsource/roboto` (weights 300, 400, 500, 700), imported in `_app.tsx`; the build emits local `woff` and `woff2` files under `_next/static/media`. No Google Fonts request. A local ttf `chess_merida_unicode.ttf` is used for figurine notation. Classification: keep (self-hosted).
14. Sounds and piece images: `/sounds/*.mp3` fetched from same origin (`src/lib/sounds.ts`), piece SVGs and icons from `public/`. Classification: keep.
15. `window.addEventListener("message", ...)` in `src/sections/analysis/panelHeader/loadGame.tsx` line 77 accepts `{ pgn, orientation }` from any window or origin, with no origin check, and loads it as the game. Not a network call, but an inbound injection point (it exists so that an embedding site can push games). Classification: remove.
16. Hard-coded upstream identity outside the app code: `cdk/app.ts` (domain `chesskit.org`), `docker/nginx.default.conf` and `docker/docker-compose-prod.yml` (cert paths for `chesskit.org`), and README links to chesskit.org, the Discord invite and a Notion backlog. No runtime requests. Classification: remove or rewrite.
17. `console.log(games)` in `src/pages/database.tsx` line 21 prints the whole saved database to the console on each render. Not a network call. Classification: remove.

Things that were checked and found absent: no ad scripts, no donation or sponsor links in the source, no service worker, no cookies set by the app code, no use of `navigator.sendBeacon`, no other `fetch` call sites besides those listed (grepped for `fetch(` and `https?://` across `src/`).

Offline: after the first load nothing blocks offline use except Iconify (item 6) and the explicit imports (items 8 and 9). The engine files are plain static assets, and there is no service worker, so "offline after first load" currently depends on the browser HTTP cache only. A service worker or Cache Storage precache is needed for a real offline guarantee.

## 8. Data storage

IndexedDB (`src/hooks/useGameDatabase.ts`, via `idb`):

- One database named `games`, version 1, one object store `games`, `keyPath: "id"`, `autoIncrement: true`, no indexes. The row type is `Game` (`src/types/game.ts`): `id` (number), `pgn`, `event`, `site`, `date`, `round`, `white` and `black` (`Player`: name, rating, avatarUrl, title), `result`, `eval` (`GameEval`: positions, accuracy, estimatedElo, settings), `termination`, `timeControl`.
- Each call to `useGameDatabase()` opens the database again (`openDB` in an effect per hook instance) and the hook is used in many components (`usePlayersData`, `LoadGame`, `AnalyzeButton`, `GamePanel`, the Database page, the save button). A shared singleton is advisable before adding more stores.
- There is no migration code beyond the version 1 `upgrade`. Adding stores (puzzles, ratings, learn progress, openings) requires bumping the version and handling `oldVersion`.
- Known bug: `src/pages/database.tsx` line 40 copies `games[id - 1].pgn`, which indexes the array by row id instead of finding the row by id, so copying wrong or missing games is possible after deletions.

localStorage keys:

- `useDarkMode` (boolean, `src/sections/layout/index.tsx`, via `useLocalStorage`).
- `preferred-game-origin` (`loadGameDialog.tsx`, via `useLocalStorage`; values `pgn`, `chesscom`, `lichess`).
- `chesscom-username` and `lichess-username` (comma separated recent usernames, max 8; `chessComInput.tsx`, `lichessInput.tsx`).
- `engine-depth`, `engine-multi-pv`, `engine-name` (analysis settings; `engineSettingsDialog.tsx`, via `useAtomLocalStorage`).
- `show-arrow-best-move`, `show-icon-player-move` (`arrowOptions.tsx`, via `useAtomLocalStorage`).
- `engine-elo`, `engine-play-name` (play settings; `gameSettingsDialog.tsx`, via `useAtomLocalStorage`).
- `engineWorkersNb` (`atomWithStorage` in `src/sections/analysis/states.ts`, default from `getRecommendedWorkersNb()`).
- `pieceSet` (default `maestro`) and `boardHue` (default 0), `atomWithStorage` in `src/components/board/states.ts`.
- `engine.daroBackend` (Phase B item B0 to B1d, not from Chesskit): removed in B1f; Daro always runs the Rust/WebAssembly build.

Two persistence helpers exist: `useLocalStorage` (state hook, returns `null` until the effect runs, which is why `Layout` returns null on first render) and `useAtomLocalStorage` (copies localStorage into an atom in an effect and writes back on change; both use `JSON.parse` with a falsy check, so a stored `false` or `0` is ignored on load, for example `show-arrow-best-move = false` resets to the default after reload; verify before relying on it). The `atomWithStorage` ones use jotai's native storage and do not have this problem.

Not persisted: `savedEvalsAtom` (FEN to eval cache, memory only), the loaded game and the board position (lost on reload, unless saved to IndexedDB), `gameEvalAtom`, play game in progress (a refresh abandons a play game).

No `sessionStorage`, no Cache Storage and no cookies in app code. Unverified: `@iconify/react` itself may write its own cache keys to localStorage for icons loaded from its API; this was not checked in a browser and disappears once icons are bundled.

## 9. Answers to the build plan VERIFY items

- Stockfish bundled: 18 Lite only (single-threaded wasm, loaded as a classic Web Worker, about 7 MB). Versions 11, 16, 16.1, 17, 17.1 and the full 18 were removed in A1. Detail in section 3.
- chess.js used: yes, version 1.2.0 installed (range `^1.2.0`). It is the only rules library and is used for move generation, SAN, FEN, PGN and headers.
- Move tree: no. One main line (`gameAtom`) plus one scratch line (`boardAtom`), no variation storage and `chess.js` drops variations on PGN load. See section 5 for the exact behaviour and for what a tree needs.
- Storage layer: IndexedDB via `idb` (database `games`, store `games`, version 1) for saved games and evals, localStorage for settings, jotai `atomWithStorage` for a few settings, in-memory jotai atoms for everything else. See section 8.
- Additional facts relevant to the plan: the README claims "Chess960 and Puzzles support", but a grep of `src/` finds no puzzle or 960 code, so neither exists in this fork. There is no opening explorer; `src/data/openings.ts` is only a name lookup keyed by position (13,606 lines) used for labelling. There is no database of master games and no `lichess` opening explorer call.

## 10. Other things a developer must know

Lint and typecheck: `npm run lint` is `eslint --ext .ts,.tsx src/ && tsc --noEmit`. It was run in this audit and exited with status 0 with no warnings or errors printed. A scratch `next build` also passed. Lint rules that will bite (`.eslintrc.json`): `quotes` double with `avoidEscape` (error), `prettier/prettier` (error, `endOfLine: auto`, config in `.prettierrc`), `@typescript-eslint/no-unused-vars` (error), `@typescript-eslint/no-deprecated` (warn level 1), plus `eslint:recommended`, `plugin:import/recommended`, `@typescript-eslint/recommended`, `@tanstack/query` recommended, `deprecation/recommended`, `next`. `react/no-unescaped-entities` is off. `tsconfig` has `noUnusedLocals` and `noUnusedParameters`, so any unused import or parameter breaks `tsc`. ESLint is v8 with legacy `.eslintrc.json` (flat config is not used). As far as I know `next lint` no longer exists in Next 16, which is why the script calls `eslint` directly; keep it that way (the upstream chessground branch uses `next lint`, which would break on Next 16).

React Compiler: `reactCompiler: true` in `next.config.ts` with `babel-plugin-react-compiler`. It auto-memoises components, so code that mutates objects held in atoms or refs can silently stop updating. This repo already depends on creating a new `Chess` instance on each change for that reason. Some files still contain manual `useMemo` and `useCallback` and `// eslint-disable-next-line react-hooks/exhaustive-deps` (for example `useCurrentPosition.ts`, `play/board.tsx`); treat these as fragile and do not "tidy" the dependency arrays without testing. The compiler's ESLint plugin is not installed, so violations of the rules of React will not be flagged by lint.

Tests: there is no test runner, no test files and no test script in `package.json`. Pure functions that deserve tests when extending (add Vitest): `winPercentage`, `moveClassification`, `accuracy`, `estimateElo`, `parseResults`, `lib/chess.ts` helpers, and any new engine and tree logic. Engine integration can be tested in the browser only (workers load `engines/...` relative to the page).

Engine pitfalls: `enginePath` has no leading slash, so engines resolve relative to the current page URL. This works for `/`, `/play` and `/database` but would break for nested routes (for example `/learn/openings`). Use absolute `/engines/...` paths when adding routes, or set a base. Engine memory: each worker is a separate wasm instance (Hash default 16 MB per worker plus the module), and `evaluateGame` does not await `setWorkersNb(workersNb)` (see `uciEngine.ts` line 270, a missing `await`) so early jobs may run on the first worker only. Worker count caps at 12 in the UI. `UciEngine.shutdown` sends `quit` and terminates.

Misc code smells that matter for extension: `Game.id` is used as a route query (`?gameId=`) and in a `games[id - 1]` lookup; `PlayersMetric`, move list and graph all index `gameEval.positions` by half-move index (breaks with trees); `tsconfig.tsbuildinfo` and `next-env.d.ts` are gitignored build artefacts that exist in the working tree.

Licence: `package.json` says GPL-3.0-only, while `COPYING.md` says the project is under the GNU Affero GPL v3 (the two disagree; AGPL adds network-use source obligations if the app is ever served publicly). The Stockfish builds are GPLv3. `COPYING.md` also lists per-folder exceptions for piece sets, for example `public/piece/horsey` is CC BY-NC-SA 4.0 (non-commercial), `cburnett` is GPLv2+, `chessnut` Apache 2.0, `letter` AGPLv3+. Only `COPYING.md` entries were read, not every piece set.

Upstream branch `upstream/refacto/switch-to-chessground` (inspected read-only with git):

- Last commit date 2026-04-12 (`abd7b0b`, a merge of `chore/update-packages`). Eight commits by GuillaumeSD unique to the branch; merge base with main is `c8007e4` (2025-12-10), and upstream main has moved 5 commits ahead since then (HEAD 9622d50, 2026-05-09).
- Net change relative to the merge base is small and focused: 15 files, about 2,100 insertions and 1,700 deletions, of which the bulk is `package-lock.json`. The meaningful changes: replace `react-chessboard` with `@lichess-org/chessground` ^9.2.3 (new `src/components/board/chessground.tsx` 116 lines and `boardStyles.css` 59 lines, `board/index.tsx` rewritten, `squareRenderer.tsx` reduced), toolbar buttons adjusted, `package.json` changes (`dev` becomes `next dev --turbo`, `lint` becomes `next lint && tsc --noEmit`, and `aws-cdk` is pinned lower).
- The plain `git diff --stat upstream/main upstream/refacto/switch-to-chessground` (61 files, 630 insertions, 654 deletions) is misleading because it also shows main's newer work as reversals (the branch lacks Stockfish 18, deletes `stockfish17_1.ts` and `stockfish18.ts`, and an older Sentry config). Use the merge base for a true picture.
- It is a candidate for the planned board replacement, since chessground supports arrows, drawn shapes, premoves, animations and a lighter DOM than react-chessboard. But it is not complete: on the branch, board arrows and the evaluation bar plumbing were reworked, and at least one "wip" commit exists. It must be rebased on current main before use. Unverified: whether it builds and runs (not built here).

Risks of merging upstream later:

- This fork will remove Sentry, Firebase, Iconify runtime calls, Lichess cloud eval, NavBar links and metadata. Those touch `next.config.ts`, `package.json`, `package-lock.json`, `_document.tsx`, `NavBar.tsx`, `uciEngine.ts`, `lichess.ts` and several components, which are exactly the files upstream edits most. Expect conflicts there.
- Planned structural changes (variation tree replacing `gameAtom` and `boardAtom`, new board, new engine layer, new IndexedDB stores) will conflict heavily with upstream changes in `src/sections/analysis/**`, `useChessActions`, `useCurrentPosition` and `board/**`. Realistically, treat upstream as a source of ideas and cherry-pick small fixes (for example classification bug fixes in `moveClassification.ts`, new Stockfish builds under `public/engines/`) rather than merging wholesale.
- Engine binaries are large and git-tracked in the repo (about 387 MB); upstream engine updates add more blobs to history. Consider Git LFS or dropping old versions (11, 16, 16.1, 17, 17.1) in this fork to cut size and merge noise.
- Keep the `upstream` remote and do periodic `git log upstream/main` reviews; the `.github` folder is absent here, so no CI is inherited.

## Appendix: removal list for section 7

Remove: Sentry (config file, `lib/sentry.ts`, `@sentry/react` import and `setSentryContext`, `withSentryConfig`, dependency), Firebase (`lib/firebase.ts`, two `logAnalyticsEvent` calls, dependency), Iconify runtime API fetching (bundle icons instead), Lichess cloud eval auto fetch, chesskit.org Open Graph and Twitter meta, NavBar Discord and GitHub links, `window.postMessage` PGN loader, `console.log(games)`.

Make opt-in: chess.com avatar fetch.

Keep (user-initiated): Lichess and chess.com game imports, plus self-hosted fonts, sounds and piece sets.
