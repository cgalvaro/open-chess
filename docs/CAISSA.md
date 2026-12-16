# Caissa in the browser

Verdict: **reject for now and keep Stockfish 18 Lite (GPL-3.0, compatible with our AGPL-3.0).** Caissa builds to WebAssembly with two small patches, runs in a Web Worker, plays at the same level as Stockfish 18 Lite at short time controls and reviews games almost as fast. But its only network is 84 MB (55 MB with brotli), ten times the whole Stockfish Lite download. Its review verdicts also disagree with the current ones far more than a deeper Stockfish search does, and it has no `UCI_Elo` and no way to stop a running search. None of this is a licence problem. Replacing the engine would cost download size and changed verdicts, and the app gains nothing in return.

If an MIT engine becomes a hard requirement later, look first at an engine with a small network (Altair or another small-NNUE engine) before Caissa. The conditions under which Caissa could still work are at the end.

Measured on 2026-12-15 in a 4-core Linux container: Node 22.23 for most numbers, and headless Chromium 158 through Playwright for the Web Worker check. All work happened in a scratch folder. No repository file other than this one was changed.

## What was built

- Caissa `f5b4b272b842961a3262ac50973a492d7e279874` (version 2.0.22, MIT), from https://github.com/Witek902/Caissa.
- Network `eval-ti-2-120B-permuted.pnn` (the default of that commit, MIT), from the Caissa-Nets release of the same name. 84,150,848 bytes, SHA-256 starts with `41da7d5a07a7b8c5`.
- Emscripten 7.0.5 (emsdk `latest`). The download from storage.googleapis.com was not blocked, so no fallback was needed.
- Two builds, both single-threaded, with no pthreads and no SharedArrayBuffer:
  - **scalar**: no SIMD (Caissa's portable code path).
  - **simd**: wasm SIMD128, with Caissa's SSE4 code path compiled through Emscripten's SSE-to-SIMD128 headers. The current Stockfish 18 Lite wasm already contains about 3,900 SIMD128 instructions, so it needs SIMD too. The SIMD build adds no new browser requirement (Chrome 91+, Firefox 89+, Safari 16.4+).
- The network is not embedded. Caissa's `INCBIN` uses the assembler's `.incbin`, which does not exist for wasm. The JS glue writes the network into Emscripten's in-memory file system as `/caissa.pnn` before init.

### Source patches (minimal, guarded by `__EMSCRIPTEN__`)

1. `src/frontend/UCI.cpp`:
   - Do not start the search thread.
   - In `Command_Go`, call `DoSearch()` directly, so the search runs synchronously.
   - Do not join the thread in `StopSearchThread`.
   - Replace `main` with two exported functions: `caissa_init()` (`InitEngine()` plus `new UniversalChessInterface()`) and `caissa_command(const char*)` (`ExecuteCommand` then `fflush(stdout)`).
2. `src/backend/Common.cpp`: skip `#include <immintrin.h>` and the `_MM_SET_DENORMALS_ZERO_MODE` / `_MM_SET_FLUSH_ZERO_MODE` calls. Emscripten has no MXCSR, and wasm has no denormal control.

Both builds give the same node count on the same search (startpos, depth 14, MultiPV 3: 303,691 nodes), so the SIMD path computes the same evaluations as the scalar one.

### Reproducible steps

```bash
S=/path/to/scratch && cd $S
git clone --depth 1 https://github.com/emscripten-core/emsdk && (cd emsdk && ./emsdk install latest && ./emsdk activate latest)
git clone https://github.com/Witek902/Caissa && git -C Caissa checkout f5b4b272b842961a3262ac50973a492d7e279874
mkdir -p Caissa/data/neuralNets && curl -fsSL -o Caissa/data/neuralNets/eval-ti-2-120B-permuted.pnn \
  https://github.com/Witek902/Caissa-Nets/releases/download/eval-ti-2-120B-permuted/eval-ti-2-120B-permuted.pnn
# apply the two patches above, then:
source emsdk/emsdk_env.sh
FLAGS=(-O3 -std=c++20 -fno-rtti -fno-exceptions -fno-math-errno -DCONFIGURATION_FINAL -DNDEBUG
  '-DCAISSA_VERSION="2.0.22"' '-DCAISSA_DEFAULT_EVALFILE="caissa.pnn"'
  -Wno-switch -Wno-attributes -Wno-multichar -Wno-nontrivial-memcall)
FLAGS+=(-msimd128 -msse4.1 -DUSE_SSE -DUSE_SSE2 -DUSE_SSE4 -DUSE_POPCNT)   # leave out for the scalar build
cd Caissa/src && mkdir -p obj
for f in backend/*.cpp frontend/*.cpp backend/syzygy/tbprobe.cpp; do em++ "${FLAGS[@]}" -c $f -o obj/$(echo $f | tr / _).o; done
em++ "${FLAGS[@]}" obj/*.o -o caissa.js \
  -sALLOW_MEMORY_GROWTH=1 -sINITIAL_MEMORY=64MB -sMAXIMUM_MEMORY=1GB -sSTACK_SIZE=4MB \
  -sMODULARIZE=1 -sEXPORT_NAME=CaissaModule -sENVIRONMENT=web,worker,node \
  -sFORCE_FILESYSTEM=1 -sEXPORTED_FUNCTIONS=_caissa_init,_caissa_command \
  -sEXPORTED_RUNTIME_METHODS=ccall,FS -sEXIT_RUNTIME=0 -sINVOKE_RUN=0
```

Web Worker shim. It uses the same message protocol as the Stockfish build: one UCI line in per `postMessage`, one output line out per message. `UciEngine` could use it unchanged.

```js
importScripts("caissa.js");
const queue = []; let engine = null;
(async () => {
  const net = new Uint8Array(await (await fetch("caissa.pnn")).arrayBuffer());
  const M = await CaissaModule({ print: (l) => postMessage(l), printErr: () => {} });
  M.FS.writeFile("/caissa.pnn", net); M.FS.chdir("/");
  M.ccall("caissa_init", null, [], []);
  engine = (cmd) => M.ccall("caissa_command", "number", ["string"], [cmd]);
  while (queue.length) engine(queue.shift());
})();
onmessage = (e) => (engine ? engine(e.data) : queue.push(e.data));
```

In Chromium 158 (headless, Playwright) this worker answered `uci` 448 ms after it was created; that time includes fetching the 84 MB network from localhost. It then ran `go depth 14` with MultiPV 3 from the start position at 656k nodes/s.

In Node, the same module is driven by a short wrapper: `require("caissa.js")`, `FS.writeFile` the network, then `ccall` per line. A child-process UCI client was written for the measurements below. Stockfish 18 Lite ran from `public/engines/stockfish-18/stockfish-18-lite-single.js` under Node, which is the same wasm the browser runs. Both engines used Hash 16.

## Numbers

### a. Speed

Ten fixed positions: opening, middlegame and endgame, with no immediate mates. One thread each.

| | nodes/s, 2 s per position | total time, depth 14 with MultiPV 3 (the review setting) |
|---|---|---|
| Stockfish 18 Lite wasm | 1,166,000 | 3.27 s (3.87 M nodes) |
| Caissa wasm SIMD | 660,000 | 4.73 s (3.65 M nodes) |
| Caissa wasm scalar | 161,000 | not run (about 4 times slower than SIMD) |

Caissa evaluates at about 57 % of Stockfish Lite's node rate and needs a similar node count to reach depth 14. A review would take about 1.45 times as long. The scalar build is only usable as a curiosity.

### b. Strength

Caissa SIMD against Stockfish 18 Lite, both wasm. 20 balanced 6-ply openings, each played with both colours. There was no adjudication, only a 400-ply cap, which no game reached.

| Time per move | Caissa W / D / L | Score | Elo difference (95 % interval) |
|---|---|---|---|
| 100 ms | 6 / 26 / 8 | 47.5 % | -17 (-82 to +46) |
| 300 ms | 5 / 30 / 5 | 50.0 % | 0 (-54 to +54) |

The two engines are equal within the error bars. Both are far stronger than anyone this app is for, so strength is not a reason to switch either way.

### c. Review verdict agreement

Eight games, 587 classified moves:

- The two repository fixtures: `src/lib/tree/fixtures/lichess-export.pgn` and the Opera game.
- Six invented amateur-level games, played by Stockfish 18 Lite at `UCI_Elo` 1320 to 1600 against itself at 50 ms per move.

Every position was evaluated as `UciEngine.evaluateGame` does it: `ucinewgame`, then `position fen` and `go depth 14` with MultiPV 3, and the app's own handling of checkmate and stalemate. The moves were classified with the app's `getMovesClassification` and `computeAccuracy`, run read-only from a copy of `src`.

To tell engine disagreement from ordinary search noise, the same games were also run with Stockfish 18 Lite at depth 14 against Stockfish 18 Lite at depth 18.

| Compared with Stockfish Lite at depth 14 | Caissa, depth 14 | Stockfish Lite, depth 18 (baseline) |
|---|---|---|
| Identical classification | 55.5 % | 72.4 % |
| Identical, with best, perfect and splendid merged | 57.6 % | 73.8 % |
| Same best move | 61.2 % | 70.7 % |
| Moves flagged mistake or blunder (the reference flags 50) | 53, of which 42 are among the reference's 50 | 52, of which 47 are among the reference's 50 |
| Median and 90th percentile absolute win % difference | 2.2 / 7.3 | 1.0 / 3.1 |
| Large disagreements (one engine says mistake or blunder, the other two or more grades better) | 4 | 2 |

Caissa's scores are on a different scale. The win-% curve in `winPercentage.ts` is calibrated for Stockfish centipawns, so Caissa grades the middle of the scale more kindly: 203 "excellent" against Stockfish's 138, and 80 "okay" against 123. At the bad end it is harsher: 26 blunders against 16. Per-player accuracy moved by up to 9 points (lichess fixture, Black: 80.3 against 71.2).

The large disagreements:

- Two of them are the same pair of moves (`d1d5`, then `a8f8`), which Stockfish at depth 18 also disagrees on. That is a hard position, not an engine fault.
- `e3d4` (Stockfish: okay, Caissa: mistake).
- `g6f4` (Stockfish: inaccuracy, Caissa: blunder).

Accepting Caissa would therefore change roughly one verdict in three beyond normal search noise. Stored reviews would no longer match fresh ones, and the classification thresholds would need retuning for Caissa's scale.

### d. Download size and memory

| File | Raw | gzip -9 | brotli 11 |
|---|---|---|---|
| `stockfish-18-lite-single.wasm` | 7,295,411 | 5,614,117 | 5,289,925 |
| `stockfish-18-lite-single.js` | 20,670 | 7,911 | 7,107 |
| **Stockfish 18 Lite total** | **7.3 MB** | **5.6 MB** | **5.3 MB** |
| `caissa.wasm` (SIMD) | 285,111 | 118,668 | 94,362 |
| `caissa.wasm` (scalar) | 264,800 | 114,368 | 91,459 |
| `caissa.js` | 61,571 | 17,274 | 15,386 |
| `eval-ti-2-120B-permuted.pnn` | 84,150,848 | 58,228,632 | 54,657,435 |
| **Caissa SIMD total** | **84.5 MB** | **58.4 MB** | **54.8 MB** |

- xz -9 only brings the network to 55.3 MB. It is incompressible quantised weights, and no current Caissa network is smaller: the other Caissa-Nets releases checked are 50 to 76 MB (eval-75, eval-84, eval-ml-11a, eval-ml-14), and older networks were made for older network architectures, which this commit was not tested with.
- The engine code itself is tiny (0.1 MB). All of the weight is the network.
- In memory, the Node process peaked at 294 MB RSS with Caissa against 159 MB with Stockfish Lite. The network sits in the wasm heap and, during load, also in the file system and in a JS buffer. Freeing those copies after init would help, but each worker still holds the full 84 MB network in its heap, which is a risk on low-memory phones, especially with several review workers.

## Problems met

- **No way to stop a search.** Without threads the search runs inside `caissa_command`, so a `stop` sent later is only read after the search ends, and `go infinite` never returns. Stockfish 18 Lite honours `stop` mid-search (measured: `bestmove` 1,007 ms after `go infinite` with `stop` at 1,000 ms). The app sends `stop` whenever the live analysis position changes. Fixes would be one of:
  - Emscripten ASYNCIFY, yielding in Caissa's time check (larger wasm, slower).
  - A SharedArrayBuffer stop flag, which needs COOP/COEP headers that GitHub Pages cannot set.
  - Terminating and recreating the worker, which re-parses the 84 MB network each time.
- **No `UCI_LimitStrength` / `UCI_Elo`.** Caissa offers only `EvalRandomization`. `stockfishBot.ts` and `UciEngine.getEngineNextMove` depend on `UCI_Elo`, so the Stockfish bots could not move to Caissa without a new strength model.
- **`INCBIN` does not work for wasm.** The network has to ship as a separate file, which is easy to handle but adds a 55 MB fetch before first use.
- **`GetNumLogicalProcessors` and the NUMA code** compile unchanged. Caissa's "Threads" option must stay at 1.
- **Measurements not made:** speed on a real phone, and a match long enough for an Elo error bar under ±50. Neither would change the decision, which rests on size and verdicts.

## Recommendation

**Keep Stockfish 18 Lite** (fallback a). Its GPL-3.0 licence is compatible with the app's AGPL-3.0, so there is no licence pressure to replace it. Compared with it, Caissa would cost:

- 10 times the download (55 MB against 5.3 MB compressed), on the path to the first game review;
- about 1.45 times the review time and about twice the memory;
- review verdicts that move by roughly one in three beyond normal search noise, plus retuning of the thresholds;
- missing `stop` and `UCI_Elo`.

It would gain nothing measurable in strength.

If an MIT engine is ever needed, evaluate a small-network engine such as Altair the same way first. Caissa would only make sense under three conditions:

1. It is an optional, opt-in download, never the default.
2. Stopping is solved (ASYNCIFY or worker restart).
3. The classification thresholds are recalibrated against Caissa's score scale.

Altair has since been tested the same way; see [Altair](#altair) below (rejected too, but the better fallback of the two).

# Altair

Verdict: **reject, keep Stockfish 18 Lite.** Altair is a much better browser engine than Caissa: one 3.6 MB file (brotli) with its network built in, less memory than Stockfish Lite, MultiPV, and a working `stop` after a small patch. But it fails two adoption criteria of A7. It plays about 200 Elo below Stockfish 18 Lite at 100 and 300 ms per move, and only 60 % of its review verdicts match Stockfish's depth-14 verdicts, against 72.4 % for Stockfish's own depth noise. A review also takes 2.7 times as long, and it has no `UCI_Elo`.

Measured on 2026-12-16 in the same 4-core Linux container, with the same toolchain, harnesses, positions, openings and games as the Caissa test above. Node 22.23 for most numbers, headless Chromium 158 through Playwright for the Web Worker check. The Stockfish 18 Lite numbers are reused from the Caissa test; only its depth-14 time was checked again (3.19 s today, against 3.27 s). All work happened in a scratch folder. No repository file other than this one was changed.

## Licence

- Repository: https://github.com/Alex2262/AltairChessEngine (Alexander Tian, "Alex2262"), linked from the README badge and the `id author` UCI line.
- `LICENSE` at the repository root: MIT, "Copyright (c) 2023 Alex2262".
- The network is not a separate download. `src/ceres-net.bin` (7,899,200 bytes, SHA-256 starts with `fea2165b059921b2`) is committed in the same repository and covered by the same MIT licence; there is no separate network licence file. The README says the networks are trained only on Altair's own self-play data, starting from zero knowledge (no Stockfish or Lc0 data). The README still describes the older "Europa" network (768 hidden); the changelog shows `ceres-net.bin` is the newer 1024-hidden "Ceres" network, which is what the code embeds.

## What was built

- Altair `b2447b825bfc05d80010e4405881ba463448c4ed` (version 7.2.1, 2026-04-18), network `ceres-net.bin` from the same commit.
- Emscripten 7.0.5, from the emsdk installed for the Caissa test.
- Single-threaded builds, no pthreads, no SharedArrayBuffer, no cross-origin isolation (`crossOriginIsolated` was `false` in the browser test):
  - **simd-async**: wasm SIMD128 plus ASYNCIFY, so `stop` works. This is the build that would ship.
  - **simd**: SIMD128 without ASYNCIFY, as a speed reference. `stop` does not work.
  - **scalar** (with and without ASYNCIFY): no SIMD.
- The network is embedded in the wasm with C `#embed`, so the engine is one `.wasm` file plus its JS glue. No file system, no separate fetch.
- Correctness check: a native g++ build of the same source and the wasm builds give the same search, node for node (start position, depth 14, MultiPV 3: 471,011 nodes, same scores and PVs). All four wasm builds give the same node count on the ten speed positions (7,095,819 nodes at depth 14, MultiPV 3). So the SIMD path and the embedded network are right.

### Source patches (67 added lines, 5 removed; all but one guarded by `__EMSCRIPTEN__` or a build flag)

1. `src/simd.h`: a `__wasm_simd128__` branch next to AVX2, AVX-512 and NEON, with 8 lanes of 16 bits. It needs one intrinsic per helper; `_mm256_madd_epi16` maps to `wasm_i32x4_dot_i16x8`. Without it Altair falls back to its scalar output layer.
2. `src/nnue.cpp`: under `__EMSCRIPTEN__`, `#embed "ceres-net.bin"` into an aligned `gnnueData` array instead of `INCBIN`, because wasm has no `.incbin` (the same problem as Caissa).
3. `src/uci.cpp`, `src/uci.h`: the body of `uci_loop` moved into `bool UCI::execute(const std::string&)`, so the host can feed one line at a time. Under `__EMSCRIPTEN__`, `go` calls `search()` on the calling thread instead of starting a `std::thread`. Also, `go` now resets `max_depth` when no depth is given: upstream keeps the depth of an earlier `go depth N` for every later `go movetime` or `go infinite`, because `max_depth` is never reset (found by reading the code; it affects native builds too).
4. `src/search.cpp`, only with `-DALTAIR_WASM_YIELD=50`: `Engine::check_time()`, which runs every 2,048 nodes, calls `emscripten_sleep(0)` at most every 50 ms and returns "stop" if the flag was set meanwhile. With `-sASYNCIFY` this suspends the search and returns to the worker's event loop, so a `stop` message can run.
5. `src/useful.cpp`: `#include <iterator>`, missing for `std::back_inserter` (libc++ is stricter than libstdc++). Not guarded; harmless everywhere.
6. New `src/wasm_api.cpp` replacing `main.cpp`: exported `altair_init()`, `altair_command(const char*)` and `altair_stop()`, the last of which only sets `engine->stopped`.

### Reproducible steps

```bash
S=/path/to/scratch && cd $S
git clone https://github.com/Alex2262/AltairChessEngine && git -C AltairChessEngine checkout b2447b825bfc05d80010e4405881ba463448c4ed
# apply the patches above, then (emsdk from the Caissa steps):
source emsdk/emsdk_env.sh && cd AltairChessEngine/src && mkdir -p obj
FLAGS=(-O3 -std=c++20 -DNDEBUG -msimd128 -DALTAIR_WASM_YIELD=50 -Wno-c23-extensions)   # drop -msimd128 for scalar, the yield flag for no ASYNCIFY
for f in evaluation_classic move perft position search useful uci bench see bitboard move_ordering datagen nnue timeman wasm_api; do
  em++ "${FLAGS[@]}" -c $f.cpp -o obj/$f.o; done
em++ "${FLAGS[@]}" obj/*.o -o altair.js -sASYNCIFY=1 -sASYNCIFY_STACK_SIZE=65536 \
  -sALLOW_MEMORY_GROWTH=1 -sINITIAL_MEMORY=64MB -sMAXIMUM_MEMORY=1GB -sSTACK_SIZE=4MB \
  -sMODULARIZE=1 -sEXPORT_NAME=AltairModule -sENVIRONMENT=web,worker,node \
  -sEXPORTED_FUNCTIONS=_altair_init,_altair_command,_altair_stop -sEXPORTED_RUNTIME_METHODS=ccall,cwrap \
  -sEXIT_RUNTIME=0 -sINVOKE_RUN=0
```

Web Worker shim, with the same one-line-per-message protocol as the Stockfish build, so `UciEngine` could use it unchanged. Lines that arrive during a search wait in a queue, except `stop`, which runs at once.

```js
importScripts("altair.js");
let M = null, busy = false; const queue = [];
const pump = async () => {
  if (busy || !M) return; busy = true;
  while (queue.length) await M.ccall("altair_command", "number", ["string"], [queue.shift()], { async: true });
  busy = false;
};
AltairModule({ print: (l) => postMessage(l), printErr: () => {} }).then((m) => { M = m; M.ccall("altair_init", null, [], []); pump(); });
onmessage = (e) => { if (busy && e.data === "stop") { M.ccall("altair_stop", null, [], []); return; } queue.push(e.data); pump(); };
```

## Numbers

### a. Speed

Same ten positions and settings as for Caissa, one thread each.

| | nodes/s, 2 s per position | total time, depth 14 with MultiPV 3 (the review setting) |
|---|---|---|
| Stockfish 18 Lite wasm (Caissa test) | 1,166,000 | 3.27 s (3.87 M nodes); 3.19 s today |
| Altair wasm SIMD + ASYNCIFY | 857,000 | 8.55 s (7.10 M nodes) |
| Altair wasm SIMD, no ASYNCIFY | 936,000 | 7.85 s (7.10 M nodes) |
| Altair wasm scalar | 190,000 | about 31 s |

Altair evaluates at about 75 % of Stockfish Lite's node rate but needs 1.8 times the nodes to reach depth 14 with three lines: it searches each extra MultiPV line with a full window at every depth. A review at the current setting would take about 2.7 times as long. ASYNCIFY costs about 8 % of speed.

In Chromium 158 the worker answered `uci` 98 ms after it was created, including the 7.6 MB wasm fetch from localhost. From the start position, depth 14 with MultiPV 3 took 597 ms at 789k nodes/s, against 251 ms at 932k nodes/s for Stockfish 18 Lite in the same page.

### b. Strength

Altair SIMD + ASYNCIFY against Stockfish 18 Lite, both wasm, same 20 openings with colours swapped, no adjudication, 400-ply cap. The match was played twice: the first run shared the machine with a stray process (a search left running by the stop test, so three of four cores were free), the second ran on an idle machine. Both runs agree.

| Time per move | Run 1 W / D / L | Run 2 W / D / L | Both runs: score | Elo difference (95 % interval) |
|---|---|---|---|---|
| 100 ms | 1 / 14 / 25 | 2 / 15 / 23 | 21.9 % of 80 games | -221 (-292 to -163) |
| 300 ms | 3 / 16 / 21 | 1 / 14 / 25 | 23.7 % of 80 games | -203 (-272 to -145) |

Part of this is time use: for `go movetime`, Altair stops at about 80 % of the given time (77 ms of 100, 249 ms of 300), while Stockfish uses all of it. That is worth a few tens of Elo, not 200. The rest is the lower node rate in wasm and a weaker engine. Altair is still far stronger than any human the app is for, but it misses the criterion of "not worse than about 150 Elo below".

### c. Review verdict agreement

Same 8 games and 587 classified moves, same method (`ucinewgame`, then `position fen` and `go depth 14` with MultiPV 3, the app's mate and stalemate handling, then `getMovesClassification` and `computeAccuracy` from a read-only copy of `src`). The Stockfish depth-14 reference and the depth-18 baseline are the Caissa test's files, reused unchanged.

| Compared with Stockfish Lite at depth 14 | Altair, depth 14 | Caissa, depth 14 | Stockfish Lite, depth 18 (noise yardstick) |
|---|---|---|---|
| Identical classification | 60.0 % | 55.5 % | 72.4 % |
| Identical, with best, perfect and splendid merged | 62.4 % | 57.6 % | 73.8 % |
| Same best move | 66.8 % | 61.2 % | 70.7 % |
| Moves flagged mistake or blunder (the reference flags 50) | 60, of which 43 are among the reference's 50 | 53, of which 42 | 52, of which 47 |
| Median and 90th percentile absolute win % difference | 3.5 / 9.3 | 2.2 / 7.3 | 1.0 / 3.1 |
| Large disagreements (one says mistake or blunder, the other two or more grades better) | 5 | 4 | 2 |

Against the strict 80 % target Altair misses by 20 points; against Stockfish's own depth noise (72.4 %) it misses by 12. Altair grades the bad end more harshly: it finds more blunders (27 against Stockfish's 16) and fewer "okay" moves (107 against 123). Per-player accuracy fell in 13 of 16 cases, by up to 6.9 points (lichess fixture, Black: 73.4 against 80.3). The large disagreements are `a8f8` (the same hard position that also split Caissa and Stockfish at depth 18), `b8d7` in the Opera game (Stockfish: best, Altair: mistake), `c3d2` (inaccuracy against blunder), `c3d5` (okay against mistake) and `b7d5` (mistake against okay).

### d. Download size and memory

| File | Raw | gzip -9 | brotli 11 |
|---|---|---|---|
| **Stockfish 18 Lite total** (Caissa test) | **7.3 MB** | **5.6 MB** | **5.3 MB** |
| `altair.wasm`, SIMD + ASYNCIFY, network inside | 7,551,494 | 4,118,446 | 3,592,463 |
| `altair.js` (ASYNCIFY glue) | 65,152 | 18,725 | 16,592 |
| **Altair total, the build that would ship** | **7.6 MB** | **4.1 MB** | **3.6 MB** |
| `altair.wasm`, SIMD, no ASYNCIFY | 7,353,396 | 4,072,348 | 3,561,691 |
| `altair.wasm`, scalar + ASYNCIFY | 7,548,322 | 4,117,331 | 3,587,671 |
| `ceres-net.bin` alone, for reference | 7,899,200 | 3,967,517 | 3,438,543 |

- The wasm is smaller than the raw network because the linker drops zero runs from the data segment. Almost all of the download is the network; the engine code is about 0.15 MB compressed.
- Well inside the 64 MB limit, and about a third smaller than Stockfish 18 Lite over the wire.
- Peak resident memory of the Node process after `go depth 14` with MultiPV 3 and Hash 16, both read from `VmHWM`: 129 MB for Altair, 166 MB for Stockfish 18 Lite measured the same way. The network sits once in the wasm data segment, with no file-system or JS copy.

### e. Stop, MultiPV and strength limit

- **Stop works with the ASYNCIFY build.** `go infinite`, then `stop` 1,000 ms later: `bestmove` arrived after 1,012 to 1,021 ms in Node (Stockfish 18 Lite: 1,037 ms), and 35 ms after `stop` in a Chromium Web Worker (Stockfish: 40 ms). A following `isready` answered at once. Without the yield patch the search runs inside `altair_command`, and `go infinite` never returned in 10 s, as with Caissa.
- **MultiPV**: supported, 1 to 256. Each line is printed as a standard `info multipv N depth D ... score cp|mate ... pv ...` line, which `parseEvaluationResults` reads unchanged. Scores are normalised so that 100 cp means about 50 % to win, as Stockfish does.
- **No `UCI_LimitStrength` / `UCI_Elo`**, no skill level. Its options are Hash, Threads, UCI_Chess960, UCI_ShowWDL, UseNNUE, MultiPV and Move Overhead. The only levers for weaker play are `go nodes` (supported) and `UseNNUE false`, so the Stockfish bots would need a new strength model.

## Against the A7 criteria

| Criterion | Result |
|---|---|
| UCI in single-thread wasm without cross-origin isolation | Pass, with six small patches |
| Engine plus network 64 MB or less | Pass: 7.6 MB raw, 3.6 MB brotli |
| Review agreement close to Stockfish's depth noise (80 % target, 72.4 % yardstick) | Fail: 60.0 % |
| Not worse than about 150 Elo below Stockfish 18 Lite | Fail: -221 at 100 ms, -203 at 300 ms; both 95 % intervals lie below -140 |
| Working `stop` | Pass, with the ASYNCIFY patch |
| MultiPV | Pass |

Also against it, though not criteria: reviews about 2.7 times slower, and no `UCI_Elo`.

## Recommendation

**Reject Altair as the app's engine and keep Stockfish 18 Lite.** Stockfish's GPL-3.0 is compatible with the app's AGPL-3.0, so nothing forces a change, and Altair would make reviews slower, verdicts different and play weaker.

If an MIT engine ever becomes a hard requirement, Altair is the first choice, ahead of Caissa: it is small, uses less memory, stops and supports MultiPV. It would then need:

1. The six patches above, carried as a fork, with the ASYNCIFY build.
2. Classification thresholds recalibrated against Altair's scores, and new review goldens, with the change in verdicts accepted.
3. Faster reviews: a lower review depth or MultiPV 1 for most positions, measured again for agreement.
4. A new strength model for the bots built on `go nodes`, because there is no `UCI_Elo`.
5. Accepting about 200 Elo less at the top level, which no human user of the app would notice.

Not measured: speed on a real phone, and a longer match. Neither would change the verdict.
