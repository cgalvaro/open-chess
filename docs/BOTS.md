# Bots and the ladder

The bot engines, the ladder roster, the ladder rules and the recording of results live in `src/lib/bots`. This is library code only; the UI is built on top of it. Import everything from `@/lib/bots`.

## The interface

Every bot implements `BotEngine` (`src/lib/bots/types.ts`):

- `load(onProgress?)` downloads and starts the engine. Safe to call more than once. Progress reports `{ phase: "download" | "cache" | "init" | "ready", loaded, total }` in bytes.
- `getMove({ fen, history?, startFen?, elo, opponentElo?, seed?, signal? })` returns `{ uci, thinkMs, source }` where source is `"book"`, `"explorer"` (moves database), `"engine"` or `"forced"`. `history` is the UCI moves from the start, so repetitions count and the book can follow the game. It throws `BotGameOverError` when there is no legal move and `BotAbortedError` when the signal aborts.
- `dispose()` stops workers. The bot can be loaded again.

Every `elo` a bot receives is a chess.com rapid rating (the ladder labels and the player's play rating, see "Chess.com scale"); each bot converts it to the engine scale with `engineEloFor` (`scale.ts`) before asking its engine.

All three bots share one pipeline (`base.ts`): resolve the game, answer a forced move or a book move directly, otherwise ask the engine, check the move is legal with chess.js, then wait the human thinking delay.

Three implementations:

- `DaroBot`: the app's own engine (`src/lib/engines/daro`) in its Web Worker. Since B1f the engine is the Rust build compiled to WebAssembly (`public/engines/daro/daro_bg.wasm`, 330 kB, `rust/README.md`); the worker loads it on the bot's first move (`load()` waits for it), the service worker caches it by content hash and fetches it in the background after the first visit, so the Daro rungs work offline. If the binary cannot be loaded, `load()` rejects with "Daro WebAssembly failed to load: ..." and the game shows the engine error with a retry. Its levels are calibrated from about 400 to 2350 on the engine scale (rechecked through the WebAssembly build in B1f, `src/lib/engines/daro/README.md`); the bot plays level `engineEloFor(label)`, so labels from about chess.com 100 to 1700 are in reach.
- `MaiaBot`: Maia-2 rapid in its own Web Worker, sampling from the policy (rule below). Plies 1 to 10 always come from the book or the moves database (see "Opening book"). Pass `opponentElo` (the player's rating) so Maia sees the real matchup.
- `StockfishBot`: the existing `UciEngine` wrapper on Stockfish 18 lite (WASM, one thread) with `UCI_LimitStrength` and `UCI_Elo`. It searches with `go movetime` (default 300 ms) instead of a fixed depth 16, so it answers quickly on phones. `UCI_Elo` is `engineEloFor(label)`, clamped to 1320 to 3190, which is chess.com 1020 to 2670 (`STOCKFISH_MIN_ELO`, `STOCKFISH_MAX_ELO`; the raw range is `STOCKFISH_MIN_UCI_ELO`, `STOCKFISH_MAX_UCI_ELO`). Custom games against Stockfish take chess.com labels too.

`createLadderBot(bot)` builds the right one for a ladder entry. All Maia bots share one worker and one copy of the model (`getSharedMaiaClient`, `disposeSharedMaiaClient`).

## Thinking delay

`thinking.ts` makes moves appear at a human pace, bounded to 0.25 to 7 s:

- Forced move: 0.3 to 0.6 s.
- Book or database move: 0.4 to 1.2 s, growing a little with the ply.
- Engine move: 0.8 s plus up to 3.2 s for complexity (legal moves, captures and checks available, being in check), 25% to 55% less when one move clearly dominates (Maia's top probability), 20% less in the first 16 plies, then a random factor of 0.7 to 1.4 and the bot's pace.

Compute time counts towards the delay, so a slow engine never waits twice. The model is injectable: `instantThinking()` computes delays but never sleeps, which is what the tests use.

## Opening book

`book.ts` holds 38 mainstream lines (Italian, Ruy Lopez, Scotch, Sicilians, French, Caro-Kann, Queen's Gambit, Slav, London, King's Indian, Nimzo, Grunfeld, English, Reti and others) with popularity weights. A bot plays from the book while the game follows a line, choosing by weight times its repertoire preference; lines outside its repertoire keep 25% of their weight (configurable) so it still answers other openings with theory. Each bot leaves the book after its own `bookMaxPly`. Every line is at least 10 plies long (a test checks it).

Maia bots follow a stricter opening rule (`opening.ts`, `openingPlies` and `openingExplorer` in `BotCommonOptions`), because Maia-2 was trained without the first 10 plies of each game and its opening moves are not human (1.Nf3 33%, 1.Nc3 24%, 1.Nh3 8% at 800, `docs/MAIA.md`):

- Plies 1 to 10: the book move (whatever the bot's `bookMaxPly`), else a move from the moves database (`public/explorer`, Lichess broadcast games, CC0) sampled in proportion to its games, moves under 2% of the position's games left out; Maia only when both have nothing. The database holds one rating band, 2200 to 2900 (`public/explorer/index.json`), which is therefore the band nearest every bot; `OpeningExplorer.lookup(fen, elo)` receives the bot's Elo so a source with several bands can pick the nearest one. If the database cannot be read the bot falls back to Maia.
- From ply 11: book while the bot's `bookMaxPly` allows, then Maia.

Checked in `opening.test.ts` with the real database and a stub model: 200 games between the three Maia rungs (their repertoires, seeds fixed) take all 2,000 moves of plies 1 to 10 from the book (here every move, since the rungs' lines cover each other) and never call Maia; 200 games against an opponent that plays any database move with equal chance take 479 bot moves from the book, 463 from the database and 58 from Maia, each of those 58 in a position the database does not hold.

## Maia-2

The app ships Maia-2 rapid (CSSLab, MIT, weights included) since item A15, replacing Maia-3 (AGPL-3.0). Model: `public/maia/maia2-rapid.onnx`, 93,246,338 bytes, SHA-256 `027ddb8c...ccfc9`. Licence: `public/maia/LICENSE-maia2.txt`, origin `public/maia/NOTICE.txt`. Interface, encoding and the go/no-go study: `docs/MAIA.md`.

### Encoding

`src/lib/bots/maia/encoding.ts`, written from the MIT `CSSLab/maia2` Python code (`maia2/utils.py`, `maia2/inference.py`) and `docs/MAIA.md`:

- The network always sees White to move. With Black to move the position is mirrored (ranks reversed, colours, castling rights and en passant square swapped) and the moves are mirrored back.
- `boards`: float32 `[batch, 18, 8, 8]`: 12 piece planes (`PNBRQKpnbrqk`, a1 = 0), side to move, four castling planes, en passant square.
- `elo_self` and `elo_oppo`: int64 `[batch]`, Elo buckets: 0 below 1100, one per 100 points from 1100 to 1999, 10 from 2000.
- `logits_maia`: 1880 moves, generated in code (queen and knight moves from every square, then the white promotions); castling is the king move (`e1g1`). `logits_value`: one value per position in about [-1, 1] for the side to move.
- Legal moves come from chess.js on the real position, mirrored for lookup, and the softmax runs over legal moves only.

`encoding.test.ts` checks the vocabulary against `get_all_possible_moves()` (hash of the full list), mirroring against chess.js on 60 random positions, and that every legal move of 200 random positions is in the vocabulary. `model.test.ts` runs the real model through onnxruntime-web and reproduces the Python reference (`scripts/maia/reference-maia2.py`, `maia2.reference.json`): 12 positions at 800, 1500 and 2200, top move identical in 36 of 36, largest probability difference 6.9e-7.

Cache: the model is stored as `chessdaro-maia-model-maia2-rapid-027ddb8c1a8b`, so a cached Maia-3 model (`chessdaro-maia-model-47172964fecd`) is never read; it is deleted the next time Maia loads.

### Sampling rule

`maia/sampling.ts`, applied in order:

1. Nucleus: keep the most likely moves until they hold 95% of the probability.
2. Floor: drop any remaining move under 2%. The top move is always kept.
3. Sample with weights `p^(1 / temperature)`. Temperature 1 is the human distribution; the ladder uses 0.85 to 1.15 per bot.

The rule removes only the one-in-fifty moves; the typical mistakes of a rating stay. Its effect was measured on Maia-3 (expected loss 195 against 197 centipawns at 600); `scripts/maia/validate-maia2.ts` measures it for Maia-2 (needs `STOCKFISH_PATH`, not run yet).

### Elo scale: measured for Maia-2 (A15d)

In this section "app Elo" is the engine scale (Stockfish UCI_Elo at 100 ms per move), the scale the Daro levels use; since C-elo the labels are chess.com rapid and `MaiaBot` asks for `maiaRatingFor(engineEloFor(label))` (see "Chess.com scale"). `maiaRatingFor(engineElo)` maps the engine scale to the rating requested from Maia-2.

Measured on 2026-12-16 with native Stockfish 17 (official Linux AVX2 build) as anchor at `UCI_LimitStrength` and `UCI_Elo`, 100 ms per move, 1 thread, the 20 fixed openings of `match.ts` with both colours, Maia-2 moves sampled with the bots' rule (`scripts/maia/calibratePredict.ts`, nucleus and floor, temperature 1; the book and explorer rule is not applied). First the documented 40 games per request (4 shards), then, because the games take about 6 s each, 160 more per request with other seeds; the table pools both, 200 games. Elo difference is from the score (`eloFromScore`), error bars are the 95% margin of `eloMargin` (trinomial). Raw games, with moves: `parity/a15d/` (40 games) and `parity/a15d/g160/` (160 games, plus the extra requests 1200 and 1800).

| Request | Anchor | W D L (200 games) | Score | Diff | App Elo | 40 games alone |
|---|---|---|---|---|---|---|
| 1100 | 1320 | 74 26 100 | 43.5% | -45 +-46 | 1275 +-46 | 41.3%, 1259 +-102 |
| 1200 | 1320 | 62 15 83 (160) | 43.4% | -46 +-52 | 1274 +-52 | not run |
| 1300 | 1320 | 100 20 80 | 55.0% | +35 +-46 | 1355 +-46 | 63.7%, 1418 +-112 |
| 1500 | 1320 | 97 16 87 | 52.5% | +17 +-47 | 1337 +-47 | 63.7%, 1418 +-112 |
| 1700 | 1500 | 74 21 105 | 42.2% | -54 +-46 | 1446 +-46 | 38.8%, 1420 +-110 |
| 1800 | 1500 | 69 6 85 (160) | 45.0% | -35 +-54 | 1465 +-54 | not run |
| 1900 | 1500 | 79 10 111 | 42.0% | -56 +-48 | 1444 +-48 | 30.0%, 1353 +-121 |
| 2000 | 1800 | 50 11 139 | 27.8% | -166 +-53 | 1634 +-53 | 23.8%, 1597 +-130 |

All scores are inside 20% to 80%, so no replay against another anchor was needed. The 40-game values alone have error bars of 100 to 130 and differ from the pooled ones by up to 90 (1900), which is within them; use the pooled column. Even pooled, each point is only good to about 50 and the series is not monotone (1500 below 1300, 1900 below 1800), so differences under about 70 between neighbouring requests are noise.

What it shows: Maia-2 plays far weaker than the rating it is asked for (about 450 below at 1700 to 1900, 640 below at 1500) and barely changes with the request. From 1100 to 1900 the seven points lie on app = 1001 + 0.247 x request (largest residual 34); the "2000 and up" bucket is a separate jump to about 1634. Maia-2 below 1100 (bucket 0) was not measured. Maia-2 therefore reaches only about 1275 to 1635 on the app's scale.

The map in `maiaBot.ts` (`MAIA_ELO_MAP`, `MAIA_MIN_RATING` 1100, `MAIA_MAX_RATING` 2000, linear between points, clamped at the ends):

| App Elo | 1272 | 1470 | 1552 |
|---|---|---|---|
| Request | 1100 | 1900 | 2000 |

It follows the line up to 1900 and steps to the 2000 bucket from 1552, halfway between the measured 1470 (request 1900) and 1634 (request 2000). Before C-elo the rungs asked for: Bruno (then 1300) 1213, Lucia (1450) 1819, Viktor (1600) 2000, each within 35 points of its label on this scale. Their chess.com labels and requests since C-elo are in "Chess.com scale".

Rung changes (A15d, labels of the time): Ines (1150) and Nadia (1800) are out of Maia-2's reach (1275 and 1634 at most, 125 and 166 away), so they play on Daro, whose levels are calibrated (1150: about 1225 +-76, 1800 in the Daro calibration tables). Their ids, names, Elo, repertoires and personalities are unchanged; `sampling` was dropped from both since it only applies to Maia. The ladder is now Daro (Pip, Mara, Theo, Ines), Maia-2 (Bruno, Lucia, Viktor), Daro (Nadia), Stockfish (Kasper, Sable). `ladder.test.ts` pins the shape.

Reproduce (a native Stockfish, development tool, not shipped; each match can be split with `--shard 0/4` to `--shard 3/4`):

```sh
export STOCKFISH_PATH=/path/to/stockfish
export MAIA_PREDICT=scripts/maia/calibratePredict.ts   # MAIA2_MODEL defaults to public/maia/maia2-rapid.onnx
C=src/lib/engines/daro/calibrate/calibrate.ts
npx tsx $C --a maia:1100 --b sf-elo:1320 --games 40 --out /tmp/maia2-1100.json
# ... likewise 1300 and 1500 against 1320, 1700 and 1900 against 1500, 2000 against 1800
npx tsx $C --summarize /tmp/maia2-*.json
```

## Chess.com scale (C-elo)

Since C-elo every rating the player sees is meant to read like a chess.com rapid rating: the ladder labels, the play rating (it starts from the player's chess.com rapid rating, `src/sections/ladder/seed.ts`) and the review's "played like" estimate (`src/lib/review/estimateElo.ts`). Before, the labels were on the engine scale and the estimate on the public "Elo from ACPL" curve; both read far above chess.com at club level.

### The review estimate

Data: 79 of the owner's rated chess.com rapid games (10 minutes), both players, so 154 rated player-games with at least 10 plies (ratings 760 to 1180, mean 930; 34 player-games have chess.com accuracies). No game, name or rating is stored in the repository; only the fitted constants below. Every position was evaluated by native Stockfish 17 at depth 14, MultiPV 3, one thread (the app reviews with Stockfish 18 Lite at depth 14), parsed with the app's `parseEvaluationResults`, and fed to the app's `computeAccuracy` and `computeEstimatedElo`.

Before (the public model, `3100 x e^(-0.01 x cpl)`, the known rating moved by `e^(-0.005 x deviation)`):

| Path | Bias (estimate minus chess.com rating) | MAE |
|---|---|---|
| With both ratings known (what the app does for imported games) | +299 | 305 |
| Without ratings | +729 | 740 |

Fit: the form is kept and only the slope is refitted. The ceiling (3100 for a game without loss) stays as the anchor at the top, because 154 players inside 760 to 1180 cannot identify a slope on their own (correlation of loss and rating inside that band: -0.10). The slope minimises the absolute error of the cpl-only estimate: `CPL_DECAY = -0.0183` (bootstrap over games, 95%: -0.0167 to -0.0222). The rating adjustment keeps its design, half the cpl slope (`-0.00915`), and the expected loss at a rating is the inverse of the curve. A typical game at 66 cpl now reads 926 (before: 1602).

After, leave-one-game-out cross-validation (the slope refitted without the game it predicts):

| Path | Bias | Median error | MAE | 10th to 90th percentile |
|---|---|---|---|---|
| With ratings | +17 | -22 | 200 | -287 to +338 |
| Without ratings | +99 | -43 | 414 | -485 to +803 |

The owner's games and their opponents' read alike (cpl-only bias +71 and +124). Expect one game's estimate to land within about 300 of the player's rating four times in five with ratings known, and to scatter twice as wide without them: one game is a small sample of moves. Outside 760 to 1180 the curve is an extrapolation. Games reviewed before this change keep their stored estimate until they are analysed again.

Accuracy (not changed): the app's accuracy (the Lichess formula) read 5.8 points above chess.com's on average over the 34 player-games that have both (MAE 6.3, correlation 0.87).

### Bot labels

Method: play quality, measured exactly as the review measures a person. Each Daro level, and Maia-2 at six requests, played itself 40 games (80 at 1300 and 1500) from the 20 openings of `match.ts`, like a chess.com pairing of two equal ratings. Native Stockfish 17 evaluated every position at depth 14, MultiPV 3 (`scripts/calibration/daroQuality.ts`). Each player's average loss over the moves played from positions within 10 pawns (`|eval| < 1000`) was read as `3100 x e^(-0.0179 x loss)`, the slope fitted the same way on the 154 chess.com players, and the level placed at the median over its players (`scripts/calibration/placeQuality.ts`; 95% bootstrap interval over players). Restricting to playable positions matters: Daro's weak levels play long won endgames to mate where every move loses nothing, while the chess.com games end near the decisive moment. Two other readings agree with it: cutting each game at the first position beyond 10 pawns gives values 0 to 70 lower, the whole game (the review's own number) 60 to 270 higher, most at the weak levels.

| Player | Engine scale | Chess.com (95%) |
|---|---|---|
| Daro 375 | 375 | 93 (74 to 104) |
| Daro 475 | 475 | 226 (153 to 249) |
| Daro 600 | 600 | 393 (311 to 430) |
| Daro 725 | 725 | 481 (438 to 562) |
| Daro 850 | 850 | 625 (492 to 740) |
| Daro 1000 | 1000 | 681 (631 to 758) |
| Daro 1150 | 1150 | 761 (657 to 842) |
| Daro 1300 (80 games) | 1300 | 948 (858 to 1022) |
| Daro 1500 (80 games) | 1500 | 1043 (985 to 1124) |
| Daro 1650 | 1650 | 1261 (1204 to 1377) |
| Daro 1800 | 1800 | 1388 (1301 to 1535) |
| Daro 2000 | 2000 | 1545 (1451 to 1664) |
| Maia-2 below 1100 | about 990 | 730 (654 to 842) |
| Maia-2 1100 | 1275 | 1072 (957 to 1170) |
| Maia-2 1300 | 1355 | 1075 (893 to 1167) |
| Maia-2 1500 | 1337 | 1183 (1012 to 1281) |
| Maia-2 1900 | 1444 | 1134 (951 to 1287) |
| Maia-2 2000 | 1634 | 1016 (927 to 1121) |

The engine-scale column is the level itself for Daro and the A15d match result for Maia-2. A line through four knots, fitted to all 18 points with equal weight, is the map in `scale.ts` (`CHESSCOM_ENGINE_MAP`, residual spread 80; Maia-2 sits 20 above it on average, Daro 10 below):

| Chess.com rapid | 100 | 375 | 1000 | 1480 | 2680 |
|---|---|---|---|---|---|
| Engine scale | 375 | 600 | 1300 | 2000 | 3200 |

Above engine 2000 nothing was measured; the last segment keeps the offset (slope 1), an assumption. The old Pip (Daro 600, labelled 600) played like about chess.com 390, the old Theo (1000) like 680: the weak rungs were 200 to 300 points weaker than their labels, which is what the owner felt.

Cross-checks:

- Lichess to chess.com. Maia-2 learned from Lichess ratings. The ChessGoals survey (chessgoals.com/rating-comparison) could not be fetched from this sandbox; secondhand summaries put Lichess rapid 300 to 400 above chess.com rapid at club level, the gap shrinking with rating. With 350, the request 1100 would be chess.com 750 and 1500 about 1150. Sampled with the bots' rule, Maia-2 1100 plays like about 1070 and 1500 like 1180: Maia-2 is flat (all requests from 1100 to 2000 within 1000 to 1200), as it is on the engine scale, so it serves only as a chess.com 1000 to 1200 player, not as a ladder of anchors.
- Two independent routes meet at the middle: Maia-2 1100 to 1500 beats Stockfish like engine 1275 to 1355 and plays like chess.com 1070 to 1180; Daro 1300 plays like 950. Both put engine 1300 at about chess.com 1000 to 1100.
- Consistency with the player: a player rated R on chess.com rapid starts the play rating at R and should score about 50% against the rung labelled R, more against the rungs below and less above. This could not be measured here; it follows from the scale above, and the play rating moves with the same numbers (the bots are rated opponents at their labels, deviation 60).

The ladder now (label, engine, what the engine is asked for):

| Bot | Label | Engine | Engine scale | Request |
|---|---|---|---|---|
| Pip | 600 | Daro | 852 | Daro level 852 |
| Mara | 800 | Daro | 1076 | level 1076 |
| Theo | 900 | Daro | 1188 | level 1188 |
| Ines | 1000 | Daro | 1300 | level 1300 |
| Bruno | 1050 | Maia-2 | 1373 | Maia 1508 (measured 1500: chess.com 1025 by match, 1183 by quality) |
| Lucia | 1125 | Maia-2 | 1482 | Maia 1915 (measured 1900: 1099 by match, 1134 by quality) |
| Viktor | 1200 | Maia-2 | 1592 | Maia 2000 (measured: 1229 by match, 1016 by quality) |
| Nadia | 1500 | Daro | 2020 | level 2020 |
| Kasper | 1800 | Stockfish | 2320 | UCI_Elo 2320 |
| Sable | 2200 | Stockfish | 2720 | UCI_Elo 2720 |

Ids, names, order, engines, repertoires and personalities are unchanged; the labels moved so Maia-2's rungs sit where it can play (chess.com 975 to 1230), and every Daro and Stockfish label now asks its engine for the matching strength. A Maia rung's stand-ins (Daro, or Stockfish from 1020) play the same label. `ladder.test.ts` pins the labels and `scale.test.ts` the map.

Error bars: each placement is good to about +-100 (95%), the map to about +-80 around the points, and the chess.com reading of a cpl rests on 154 players in one rating band; read the labels as +-150 below 700 and above 1300.

Compute: about 62 minutes on 4 cores (the review of the 79 games 5 minutes, 760 self-play games with Stockfish evaluation the rest). Raw games, with moves and evaluations, engine against engine only: `parity/c-elo/daro-quality/`, `parity/c-elo/maia-quality/`, and the summary `parity/c-elo/placement.json` (with the two other readings).

Reproduce:

```sh
export STOCKFISH_PATH=/path/to/stockfish
export MAIA_PREDICT=scripts/maia/calibratePredict.ts
npx tsx scripts/calibration/daroQuality.ts --elo 600 --games 40 --shard 0/4 --out q600-0.json
npx tsx scripts/calibration/daroQuality.ts --maia --elo 1500 --games 40 --shard 0/4 --out m1500-0.json
npx tsx scripts/calibration/placeQuality.ts q*.json m*.json
```

## Download and offline

- The model (93.2 MB) and the onnxruntime-web WebAssembly binary (14.8 MB), 108 MB together (`MAIA_DOWNLOAD_MB`), are downloaded only when a Maia bot is loaded, with progress, then stored with the Cache Storage API (`chessdaro-maia-model-<hash>` and `chessdaro-maia-ort-<version>`), so later loads work offline. Old caches are deleted when the model or runtime changes. `isMaiaCached()` tells the UI whether a download is needed and `MAIA_DOWNLOAD_MB` gives its size.
- Inference runs in a module Web Worker created with `new URL("./maia.worker.ts", import.meta.url)`, one thread, no proxy worker; the app has no cross-origin isolation.
- `npm run maia:ort` (`scripts/copy-ort.mjs`) copies the runtime from `node_modules/onnxruntime-web/dist` to `public/maia/ort`; it runs in `predev` and `prebuild` after the icons step.
- Checked in a minimal Next 16 static export with Turbopack and `basePath: "/sub"`: the worker downloaded both files, cached them, played legal moves, and the second visit loaded from the cache.

## The ladder

`ladder.ts` has ten opponents, labelled on the chess.com rapid scale ("Chess.com scale"). Daro plays the bottom four and Nadia; Maia-2 the middle three, where it can reach; Stockfish the top.

- Pip, 600, Daro: early queen sorties (Wayward Queen, Bc4 and Qf3), leaves the book at ply 4, fast.
- Mara, 800, Daro: Italian with the Ng5 attack on f7.
- Theo, 900, Daro: London System, Caro-Kann and Slav; slow and solid.
- Ines, 1000, Daro: King's Gambit, Vienna, Scandinavian, Dutch.
- Bruno, 1050, Maia-2 (0.85): Queen's Gambit, Caro-Kann, Slav; trades down.
- Lucia, 1125, Maia-2 (1.05): Dragon and King's Indian as Black, open games as White.
- Viktor, 1200, Maia-2 (0.9): Queen's Gambit, French, Nimzo; deliberate pace.
- Nadia, 1500, Daro: Ruy Lopez and Najdorf, long book (ply 16).
- Kasper, 1800, Stockfish (250 ms): English, Reti, King's Indian.
- Sable, 2200, Stockfish (400 ms): Najdorf, Grunfeld, Nimzo.

Each entry also has a one-line `description` and the `habit` the player has to beat. Ids are stored with every game: never rename them.

## Ladder rules

Pure functions in `match.ts`. Every ladder game stands alone:

- Winning one ladder game against the current bot beats it and unlocks the next. A draw or a loss unlocks nothing: the player meets the current bot again.
- Each bot keeps a record, `wins`, `draws` and `losses`, counted from every stored game against it (ladder and friendly games alike).
- Colours alternate game by game against each bot; the first game is with White.
- `deriveLadderState(records)` computes everything from the stored games, sorted by time then id, so two devices always agree: per bot `status` (`locked`, `current`, `beaten`), `playable`, `record`, `gameNumber` (the next game against the bot), `nextColor`, `beatenAt` (end of the first won game); plus `currentId`, `beaten` and `complete`.
- Games stored under the earlier best-of-three rules read the same way, with nothing migrated: a bot is beaten as soon as any stored game against it was won. Bots beaten then stay beaten, and a bot with an earlier win in an unfinished or lost match is now beaten too.

## Recording results

`recordLadderGame({ botId, playerColor, result, at?, reason?, plies?, gameUid?, id? })` writes one immutable record to `ladderGames` and one immutable `ratingEvents` record (kind `"play"`, source `"ladder"`, ref the game record id, opponent the bot's Elo with deviation 60). The event is built with `playRatingEvent` from the replayed play rating (`src/lib/bots/playRating.ts`: start deviation 200, 150 from chess.com, at most 40 points per game, provisional above 110; see docs/PLAY.md). It returns the rating before and after (for a repeat call, from the replay), whether the bot was newly beaten and the new ladder state. Pass a stable `id` (for example the saved game uid) to make it idempotent.

Hooks for the UI, re-rendering on sync, import and other tabs:

- `useLadderState()` returns `{ ladder, loading, error }`.
- `usePlayRating()` returns `{ rating, history, loading, error }` for the play rating (`replayPlayRating`, not `foldRatings`).

## Tests and scripts

- Random numbers: the bots (book choice, thinking delay, Maia sampling) use the seeded generator of `src/lib/rng.ts` (mulberry32), which moved there from the Daro folder when B1f removed the TypeScript engine; same sequence as before.

- `npx vitest run src/lib/bots`: every bot plays a legal move in 30 varied positions (Daro at three levels, in process on the committed WebAssembly build: `createInlineDaroEngine` in `testing.ts`, Stockfish through a fake engine, Maia through a stub session and, separately, the real model), encoding, masking, sampling, book, thinking delay, asset cache, worker client, ladder rules, recording with fake-indexeddb and the hooks.
- `scripts/maia/reference-maia2.py`: the Python reference from the MIT Maia-2 code (writes `src/lib/bots/maia/maia2.reference.json`).
- `scripts/maia/validate-maia2.ts`: legality, Stockfish loss by rating and timing over about 210 positions (needs `STOCKFISH_PATH`).
- `scripts/maia/calibratePredict.ts`: Maia as a player for the calibration script.

## Known limits

- The labels are chess.com-rapid-like, good to about ±100 to ±150 ("Chess.com scale"); the review's estimate for one game scatters about ±300 around the player's rating. Both rest on one player's games (chess.com rapid 760 to 1180) and are extrapolated outside that band; more games from other ratings would tighten them.
- The Stockfish rungs (1800, 2200) sit above every measured point; their UCI_Elo assumes the chess.com to engine offset stays constant up there.
- In production the service worker's runtime cache also stores same-origin files fetched from the Maia worker, so the model may be kept twice (once in the Maia cache, once in the service worker's). Excluding `maia/` from the service worker's runtime caching would avoid that.
- Turbopack also copies the onnxruntime WebAssembly file (14.8 MB) and the runtime bundle into `_next/static/media` because the runtime references them. They are never requested at run time but make the export larger.
- In vitest the StockfishBot runs on a fake engine. The real path (the existing `UciEngine` with its `getEngineNextMove(fen, elo, depth, { moveTimeMs, moves })` option) was checked in headless Chrome only: Kasper and Sable played legal moves in 250 and 410 ms from a static export under `/sub`, next to Theo on the Daro worker. Since B1f `scripts/parity/daro-play.ts --bot <id> [--offline]` plays Pip, Mara, Theo, Kasper and Sable in the served build, online or offline after one visit.
