# Daro

Daro is the app's own chess engine. It powers the weakest, most human-feeling bots of the ladder (below the 1320 floor of Stockfish's `UCI_Elo`) and works as an instant opponent: a 330 kB WebAssembly download, cached for offline use, and answers in milliseconds.

It was written in TypeScript and ported to Rust in Phase B of `docs/RUST_MIGRATION.md` (B1a to B1d, every result identical to the TypeScript engine). Since B1f the Rust build is the only engine: `rust/daro-core` (the engine), `rust/daro-wasm` (the bindings), compiled to `public/engines/daro/daro_bg.wasm`. Rebuild, versions and the parity record: `rust/README.md`. This folder holds the TypeScript side: the Web Worker, its client, the request and result types, and the Node helpers for tests and calibration.

## Using it

In the browser, through the Web Worker client:

```ts
import { createDaroEngine } from "@/lib/engines/daro";

const daro = createDaroEngine();
await daro.isReady(); // loads the WebAssembly build
const { move, evaluation } = await daro.getMove({
  fen: startFen, // optional, defaults to the standard start
  moves: ["e2e4", "e7e5"], // optional, UCI moves played from fen
  elo: 800,
  seed: 42, // optional, makes the move reproducible
  moveTimeMs: 1000, // optional, thinking time at full strength
});
daro.stop(); // cancels a running search (rejects it with DaroStoppedError)
daro.terminate();
```

- `move` is a UCI string such as `"g1f3"` or `"e7e8q"`, or `null` when the game is already over.
- `evaluation` is `{ cp }` or `{ mate }`, from White's point of view like the rest of the app. `mate: 0` means the side to move is mated.
- `elo` is clamped to `[DARO_MIN_ELO, DARO_MAX_ELO]` (currently 375 and 2350). `DARO_MAX_ELO` is full strength.
- Pass the game as `fen` plus `moves` rather than only the current FEN, so threefold repetition is seen.
- Requests run one at a time, in order. The search is synchronous inside the worker, so `stop()` terminates the worker and the next call starts a fresh one (a few milliseconds). Weak levels answer in a few milliseconds anyway; full strength is bounded by `moveTimeMs` (default 1000).
- The worker is created with `new Worker(new URL("./daro.worker.ts", import.meta.url), { type: "module" })`. The bundler emits it as its own chunk, so it works in the static export and under a base path. The client sends the binary's URL (`assetPath("/engines/daro/daro_bg.wasm")` plus `?v=` and the first 12 hex digits of its sha256, `wasm/url.ts`) with every request; the worker instantiates it once.
- Load failure: if the binary cannot be fetched or instantiated, the worker answers that request (the `isReady()` ping included) with an error starting with `WASM_LOAD_ERROR` ("Daro WebAssembly failed to load: ..."), so `isReady()` and `getMove()` reject instead of hanging; the next request tries the load again.
- Offline: the service worker keys the binary by its content hash and fetches it in the background after the first visit, with the default Stockfish build (`scripts/generate-sw.mjs`, `DEFAULT_ENGINE_FILES`), so the Daro rungs also work offline when no game was played online first.
- A UI should still add its own "thinking" delay for weak bots: they answer almost instantly.

In Node (tests, scripts), load the committed binary from disk and call the engine synchronously:

```ts
import { loadDaroWasmNode } from "@/lib/engines/daro/wasm/node";
import { getDaroMoveWasm } from "@/lib/engines/daro/wasm/loader";
loadDaroWasmNode();
const result = getDaroMoveWasm({ moves: ["e2e4"], elo: 1000, seed: 1 });
```

The generated glue also exports `DaroBoard` (board, rules and evaluation), `search`, `scoreRootMoves`, `perft` and `benchSearch`; see `rust/README.md`.

## Files

- `protocol.ts`: the request and result types (`DaroMoveRequest`, `DaroMoveResult`), the strength constants, the worker messages and the handler the worker runs.
- `daro.worker.ts`, `client.ts`: the Web Worker and its typed client.
- `wasm/`: `loader.ts` (loads the binary in the worker or in Node and calls it), `url.ts` (its public URL), `node.ts` (loads it from disk, tests and scripts only) and the generated glue (`daro_wasm.js`, `daro_wasm.d.ts`, `build.ts`; written by `npm run wasm`, do not edit).
- `index.ts`: public exports.
- `match.ts`: game and match helpers for tests and calibration (games are refereed by `DaroBoard`).
- `calibrate/calibrate.ts`: the calibration match runner.
- Tests: `client.test.ts` (client and worker protocol, load failure), `search.test.ts` (full strength), `levels.test.ts` (the human model's levels), `wasm/wasm.test.ts` (the binary: perft, legality against chess.js, contracts). The board rules, perft to full depth, the evaluation and the knob profile are tested natively in `rust/daro-core/tests`; the comparison with the former TypeScript engine is the frozen parity goldens (`npm run parity -- b1a b1b b1c b1d`).

The rules and algorithms below are those of `rust/daro-core` (file names given where useful); they are unchanged from the TypeScript engine they were ported from.

## Board and rules

- 0x88 mailbox board, moves packed into one integer, make and unmake with an undo stack (`board.rs`).
- Full rules: castling (not out of, through or into check), en passant, all promotions, check, checkmate, stalemate, fifty-move rule, threefold repetition by Zobrist hash, insufficient material (same rules as chess.js: lone minor, or only bishops on one square colour).
- FEN in and out. The en passant square is written only when a pawn can take, like chess.js.
- UCI moves in and out. `e1h1` (king takes rook) is accepted as castling.
- chess.js is not used by the engine. It is only the oracle in tests.

Verification:

- Perft matches the Chess Programming Wiki reference counts: start position to depth 4 (197,281), Kiwipete to depth 4 (4,085,603), position 3 to depth 5 (674,624), position 4 and its mirror to depth 4 (422,333), positions 5 and 6 to depth 3 (native tests). Deeper runs done once by hand also match: start position depth 5 (4,865,609), position 5 depth 4 (2,103,487), position 6 depth 4 (3,894,594).
- Fuzz (`npm run parity -- b1a`): 80 random playouts of up to 200 plies (about 12,000 positions), biased towards captures so endgames are reached. At every position the legal move list, FEN (except the en passant field), check, checkmate, stalemate, insufficient material and threefold repetition agree with chess.js. A second fuzz loads 2,400 random FENs and compares legal moves.
- Perft speed: about 18 million leaf nodes per second for the WebAssembly build in Node (the TypeScript engine did about 5 to 7.8 million).

## Search

- Iterative deepening negamax with principal variation search (`search.rs`).
- Quiescence search on captures and queen promotions; when in check it searches every evasion, so mates at the horizon are seen.
- Transposition table: 2^19 entries (about 6 MB), Zobrist keys in two 32-bit halves (one indexes, the other verifies), mate scores stored relative to the node.
- Move ordering: TT move, MVV-LVA captures, queen promotions, two killer moves per ply, history heuristic.
- Check extension, null-move pruning (R = 2 or 3, not in check, not with pawns only), reverse futility pruning at depth 3 and below, a mild late move reduction for quiet moves.
- Draw by repetition (one repeat inside the search) and by the fifty-move rule. Mate distance pruning.
- Limits: depth, nodes and time, checked every 1024 nodes. Depth 1 always completes so there is always a move. (A running search is stopped by terminating the worker.)
- Mate scores are reported as `mate` in moves.

Speed (`npm run bench:daro`, 50 FX-POS positions, 100,000-node cap, B1f measurement on this sandbox's 4-core 2.1 GHz Xeon): 1.67 million nodes per second in Node 22 and 1.77 million in Chromium 158, 2.56 and 2.77 times the TypeScript engine measured in the same session (`parity/b1f/daro-bench.json`). Full strength thinks for `moveTimeMs` (it does not start an iteration it is unlikely to finish, so it often returns after about half the budget), so it now searches deeper in the same time than the TypeScript engine did (depth 8 to 9 in the middlegame at 1000 ms). Weak levels are limited by nodes and answer in a few milliseconds.

## Evaluation

Centipawns from the side to move:

- PeSTO piece values and piece-square tables (Ronald Friederich, published on the Chess Programming Wiki), tapered between middlegame and endgame by remaining material.
- Mobility of knights, bishops, rooks and queens.
- Doubled, isolated and passed pawns (passed bonus grows with rank).
- King shelter: pawns in front of a king on its first two ranks, and a malus for open files next to it.
- Bishop pair.

## Strength levels (the human model)

A weak human does not play random moves. They look a move or two ahead, judge positions roughly, sometimes fall for a move and miss the reply, and in the opening they mostly play normal moves. Below full strength Daro scores every legal move with a small search, then picks the move with the best "perceived" score. Six knobs shape the perception:

- `depth`: plies searched for every candidate, plus captures in quiescence. A fractional depth is rounded up with that probability.
- `nodes`: node budget for the whole move.
- `noise`: standard deviation, in centipawns, of Gaussian noise added to each candidate's score. It starts at 30% in the first move and reaches full size by move 10, because even weak players know a few opening moves.
- `overlook`: probability, per candidate, of missing the opponent's best reply. The candidate is then judged by a shallow look whenever that looks better than the real score.
- `hang`: share of those overlooks with no reply considered at all (the position right after the move). This is how pieces get hung. The rest look one ply ahead plus captures, so they see recaptures but miss forks and quiet threats.
- `openingBias`: weight of a bonus for natural opening moves (develop knights and bishops towards the centre, central pawns, castling) and a malus for odd ones (early queen moves, king walks, flank and f-pawn pushes, rook moves before castling, moving a developed piece again). It fades out between moves 8 and 12.

Plus a rule: from `MATE_GUARD_ELO` (500) up, a mate in one is always played. Below that, a mating move can be overlooked too, half as often as other moves (about one time in three at 375).

One `elo` number maps to all knobs. The anchors are in `ANCHORS` in `rust/daro-core/src/human.rs`; every knob is interpolated linearly between them. Between the strongest anchor (1750) and `DARO_MAX_ELO` the handicaps fade out; at `DARO_MAX_ELO` it is a plain best-move search with no noise.

Some anchors, weakest to strongest:

- 375: depth 1, noise 420, overlook 0.70, hang 1.0
- 575: depth 1, noise 170, overlook 0.35, hang 1.0
- 850: depth 2, noise 80, overlook 0.17, hang 0.5
- 1150: depth 2.5, noise 45, overlook 0.10, hang 0.15
- 1400: depth 3.15, noise 32, overlook 0.06, hang 0.035
- 1750: depth 4.5, noise 15, overlook 0.02, hang 0
- 2350: full strength

All randomness comes from a seeded generator mixed with the position, so the same seed, position and Elo give the same move. Weak levels are limited by nodes, not time, and start from an empty transposition table, so the result does not depend on the machine or on earlier searches. Without a seed the choice is random.

## Calibration

Scale: the labels aim at the scale of Stockfish's `UCI_Elo`, because the ladder hands over to Stockfish at 1320. That scale comes from engine rating lists, not from human pools, so a "1000" here is not a promise about any particular website's 1000. See the caveats below.

Tools:

- `calibrate/calibrate.ts` plays matches in Node between Daro levels, native Stockfish 17 (`UCI_LimitStrength` with `UCI_Elo`, or `Skill Level`, at 100 ms per move, 1 thread, 16 MB hash) and, optionally, Maia-2 rapid with moves sampled from its policy for a rating bucket (a human-like reference, needs the model and an inference module, see the header of the script).
- Every match uses 20 fixed short openings (`OPENINGS` in `match.ts`), each played with both colours. 40 or 80 games per match. Full-strength Daro played at 200 ms per move.
- Elo differences come from the score, with a 95% margin from the win, draw and loss frequencies. With 40 to 80 games the margins are wide (about 75 to 140 Elo), so every number below is rough.

Run it with, for example:

```sh
STOCKFISH_PATH=/path/to/stockfish npx tsx src/lib/engines/daro/calibrate/calibrate.ts \
  --a daro:1000 --b sf-elo:1320 --games 40 --shard 0/4 --out r0.json
npx tsx src/lib/engines/daro/calibrate/calibrate.ts --summarize r*.json
```

Method:

1. Stockfish anchors. `UCI_Elo` cannot go below 1320, and `Skill Level 0` turned out to be the same strength (Skill 0 vs `UCI_Elo` 1320: 46% over 40 games, -26 +-107), so Skill Levels 0 to 5 give no weaker anchors. Stockfish only anchors the top half of the scale.
2. Maia anchors for the bottom half. Maia-2 sampled at its lowest bucket ("below 1100") and at 1500 was placed on the Stockfish scale: Maia 1500 vs `UCI_Elo` 1320 scored 43.8% over 80 games (so about 1275), Maia "below 1100" vs Maia 1500 scored 16.3% (so about 990). Maia buckets close together barely differ when sampled (1100 vs 1300: 44.4%), so Maia is used only as two fixed opponents, not as a ladder.
3. Daro levels against those foreign opponents (no self-play inflation), then adjacent Daro levels against each other to fill the gaps.
4. Self-play exaggerates differences: where both were measured, adjacent Daro levels were about twice as far apart against each other as against Maia or Stockfish (ratio 0.47 to 0.57). Self-play gaps were halved when used.
5. The anchor labels were set to the measured values, smoothed to be monotonic, then spot-checked at interpolated points.

Results with the internal levels that became the final anchors (label then measurement):

- Full strength at 200 ms per move: vs `UCI_Elo` 2400, 45.0% over 40 games, so about 2365 +-112. Earlier, vs 2000: 92.5%, vs 1700: 95%. Label 2350. At the default 1000 ms it is stronger.
- 1750: vs `UCI_Elo` 1700, 58.8% over 40 games, about 1760 +-112.
- 1550: vs `UCI_Elo` 1500, 68.8% over 40 games, about 1635 +-121 (adjacent self-play puts it level with the 1600 anchor).
- 1250: vs `UCI_Elo` 1320, 36.3% over 40 games (about 1220 +-112); vs Maia 1500, 58.8% over 80 games (about 1335 +-76).
- 1150: vs Maia 1500, 42.5% over 80 games, about 1225 +-76.
- 1000: vs Maia 1500, 23.1% over 80 games, about 1065 +-88.
- 850: vs Maia "below 1100", 35.0% over 80 games, about 880 +-73.
- 575 and weaker: vs Maia "below 1100", 6 to 7.5% over 80 games each (the 575, 475 and 375 levels), about 530 to 555 +-130. At such scores the measurement saturates, so the 375 to 575 labels come from the self-play chain, halved. Raw self-play gaps over 40 games each: 375 to 425: 89, 425 to 475: 137, 475 to 525: 61, 525 to 575: 80, 575 to 675: 191, 675 to 850: 512.

Spot checks at interpolated labels after setting the anchors:

- Label 700 vs Maia "below 1100": 13.8% over 80 games, about 670 +-102.
- Label 1000 (first labelling) vs Maia "below 1100": 39.4%, about 915 +-73, and label 1320 vs `UCI_Elo` 1320: 38.1% over 80 games, about 1235 +-78. Both read about 85 high, so the anchors from 850 to 1400 were lowered by 25 to 50.
- After that change, label 1000 vs Maia "below 1100": 40.0% over 80 games, about 920 +-77 (the same internal level measured about 1065 against Maia 1500, so the label sits between the two), and label 1500 vs `UCI_Elo` 1500: 50.6% over 80 games, about 1505 +-77.

Recheck through the WebAssembly build (B1f, 2026-12-16). The plan asks for 40 games at 600, 1200 and 2000 against the same anchors, each within the TS result's error bars. Each match was played twice with the same seeds, once with the TypeScript engine (restored from the last commit that had it) and once with the Rust build, against native Stockfish 17 (official Linux AVX2 build, 100 ms per move, 1 thread, 16 MB hash) and, at 600, against Maia-2 "below 1100" (`maia:1000`), because `UCI_Elo` cannot go below 1320. The two engines of each match ran at the same time on the same machine. Files: `parity/b1f/calibration/` (every game with its moves).

| Level | Anchor | TypeScript | WebAssembly |
|---|---|---|---|
| 600 | Maia-2 below 1100 | 5.0 % (+0 =4 -36), -512 +-205 | 5.0 % (+0 =4 -36), -512 +-205: the same 40 games move for move |
| 1200 | `UCI_Elo` 1320 | 35.0 % (+14 =0 -26), -108 +-118 | 42.5 % (+17 =0 -23), -53 +-113 |
| 2000 | `UCI_Elo` 2000 | 72.5 % (+29 =0 -11), +168 +-130 | 73.8 % (+29 =1 -10), +179 +-130; a second run of 40: 75.0 %, +191 +-136; both 80: 74.4 %, +185 +-90 |

Every WebAssembly result is inside the TypeScript result's error bars. The levels are node limited (the 5 s time cap is never reached), so a faster search changes nothing: the moves are the same for the same position and seed (`b1d`). Against Maia, whose sampling is seeded, the 40 games are identical. Against Stockfish, whose `movetime` search depends on the clock, games differ, but in all 80 games at 1200 and 2000 the first move that differs between the TypeScript and the WebAssembly game is a Stockfish move, never a Daro move. Full strength (2350) is time limited and plays deeper in the same time since B1f (2.6 to 2.8 times the nodes), so it is now somewhat stronger than its label; it is not used by the ladder (Pip, Mara and Theo play 600, 800 and 1000). Side note: label 2000 scores about 73 % against `UCI_Elo` 2000 with both engines, about 170 to 190 above the label at 100 ms per move (see the caveat on `UCI_Elo` at short time controls below).

Caveats:

- Within about 150 Elo means within the margins above, on this scale. The bottom labels (375 to 575) are an extrapolation from self-play and the least certain.
- Stockfish's `UCI_Elo` was measured at a much longer time control by its authors; at 100 ms per move it may play weaker than its label, which would make every Daro label here too high by the same amount.
- Human rating pools (Lichess, Chess.com, FIDE) do not match each other or the engine scale, especially at the bottom. The ladder labels are chess.com rapid ratings since C-elo: `src/lib/bots/scale.ts` converts them to these engine levels (measured by play quality against chess.com rapid games, `docs/BOTS.md` "Chess.com scale"; level 600 plays like about chess.com 390, 1300 like 950, 2000 like 1545). The levels here keep their engine-scale numbers.
- Weak levels mostly lose by hanging material and missing mates in two, and win by catching hung pieces. That matches beginners, but their games have more checkmates and fewer resignations than human games.
