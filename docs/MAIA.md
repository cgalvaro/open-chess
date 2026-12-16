# Maia in the browser

> **Status: the app ships Maia-2 rapid (MIT), since item A15 of `docs/RUST_MIGRATION.md`.** Model: `public/maia/maia2-rapid.onnx` (the file described below, SHA-256 checked), licence `public/maia/LICENSE-maia2.txt`, origin `public/maia/NOTICE.txt`. Maia-3 (AGPL-3.0) and every file taken from the GPL-3.0 maia-platform-frontend were removed. The encoding (`src/lib/bots/maia/encoding.ts`) was rewritten from the MIT `CSSLab/maia2` Python code and this document only, and reproduces that Python code run on the same file (see "Reference check" under "Test results"). Plies 1 to 10 of a Maia bot come from the opening book or the moves database (`src/lib/bots/opening.ts`). The Elo map in `maiaBot.ts` was refitted for Maia-2 in item A15d from games against native Stockfish; Maia-2 reaches only about 1275 to 1635 on the app's scale, so rungs outside that range play on Daro (`docs/BOTS.md`). The Maia-3 notes at the end are kept as the record of that choice.

Verdict: **GO.** The Maia-2 rapid model exists as a ready-made ONNX file, it is MIT licensed (weights included), it is downloadable from a host this sandbox reaches, and it runs correctly under onnxruntime-web on a single WebAssembly thread in about 45 to 60 ms per position. It was run end to end on 12 positions at three Elo levels with correct, legal and sensible output.

Two limits shape how it should be used:

- It was trained without the first 10 plies of every game, so its opening moves are unreliable (it prefers 1.Nf3, 1.Nc3 and even 1.Nh3 over 1.e4). Use the opening book for the first 10 plies and Maia-2 afterwards.
- Its Elo conditioning has only 11 buckets: everything below 1100 is one bucket and everything from 2000 up is one bucket. Bots weaker than about 1100 need the app's own weak engine or extra handicapping.

## Sources read

- `CSSLab/maia-platform-frontend`, HEAD `6f89d2011a4c29eb1112a9b3a1891bfc0eb91a7d` (2026-12-13). The current site no longer ships Maia-2: since commit `24b3e96` (2026-03-27) it uses Maia-3. The Maia-2 client code was read at `66bae69974c37769135946ea236175b63203fb17` (the parent of `24b3e96`):
  - `src/lib/engine/tensor.ts` (board encoding, Elo buckets, FEN and move mirroring)
  - `src/lib/engine/maia.ts` (tensor names, dtypes, shapes, output post-processing)
  - `src/lib/engine/data/all_moves.json` and `all_moves_reversed.json` (move vocabulary)
  - `src/contexts/MaiaEngineContext.tsx` (model URL)
  - The model itself: `public/maia2/maia_rapid.onnx`, added in commit `ea5496c` (2025-01-19), removed from the tree in `c956db4` (2026-02-21).
- `CSSLab/maia2`, HEAD `f2a55e6d616907c092aad73cde7db9fbcb863515` (2026-12-02): `README.md` (licence section), `LICENSE`, `maia2/utils.py` (`board_to_tensor`, `create_elo_dict`, `map_to_category`, `get_all_possible_moves`, `mirror_move`), `maia2/inference.py` (masking, value head), `maia2/main.py` (training data filter, model class), `maia2/model.py` (weight URLs), `maia2/configs/maia2-training-rapid.yaml`.
- For comparison only: Maia-3 in the current frontend (`public/maia3/maia3_simplified.onnx`, `public/maia-worker.js`) and the licence of `CSSLab/maia3`.

## Weights: where, size, licence

ONNX file (what we ship):

- URL: `https://raw.githubusercontent.com/CSSLab/maia-platform-frontend/e23a50e/public/maia2/maia_rapid.onnx`. This is the exact URL the Maia site used for Maia-2. raw.githubusercontent.com is reachable from here and serves `Access-Control-Allow-Origin: *`.
- Size: 93,246,338 bytes (89 MiB). gzip only brings it to 86.6 MB, so do not count on transfer compression.
- SHA-256: `027ddb8c1a8b7235b6e51827cffe325f9cb95fd4523dce65a131547c034ccfc9`. The git history copy (`ea5496c`) and the raw download are byte-identical.
- Opset 11, ops are plain Conv, MatMul, Add, Gather and similar. Loads with onnxruntime-web 1.31.1 and onnxruntime-node 1.31.1.
- The later locations named in frontend commits (a GitHub release `models-v1` and an orphan `models` branch) return 404 now. Only the commit-pinned URL above works.

PyTorch weights (not needed): `rapid_model.pt` and `blitz_model.pt` are on Google Drive (`maia2/model.py`, ids `1gbC1-c7c0EQOPPAVpGWubezeEW8grVwc` and `1X-Z4J3PX3MQFJoa8gRt3aL8CIH0PWoyt`). drive.google.com is blocked here, so I could not compare the ONNX file to the PyTorch model directly. The encoding check below makes me confident the ONNX file is the real rapid model, but an exact parity check was not possible.

Licence:

- `CSSLab/maia2/LICENSE` is MIT ("Copyright (c) 2024 CSSLab").
- `CSSLab/maia2/README.md`, section "License": "The Maia-2 code and the released model weights (`rapid_model.pt` and `blitz_model.pt`) are covered by the MIT License. Commercial use is permitted. You may run the models on your own server, or ship the weights or a converted copy (for example, ONNX) inside an application. If you redistribute the code or weights, retain the copyright notice and license text."
- So: ship the ONNX file with a copy of the Maia-2 MIT notice, for example `public/maia/LICENSE-maia2.txt`, and credit Maia-2 in the About page.
- The frontend repo itself is GPL-3.0 (`LICENSE` at its root). We copy no code from it; the TypeScript below is a fresh write-up of the encoding, which is also defined by the MIT Python code.
- Maia-3 is AGPL-3.0, weights included (`CSSLab/maia3/LICENSE`, and stated in the Maia-2 README). See "Upgrade path" below.

## Model interface

Inputs:

- `boards`: float32, shape `[batch, 18, 8, 8]`
- `elo_self`: int64, shape `[batch]`, Elo bucket of the player to move
- `elo_oppo`: int64, shape `[batch]`, Elo bucket of the opponent

Outputs:

- `logits_maia`: float32 `[batch, 1880]`, policy logits over the move vocabulary
- `logits_side_info`: float32 `[batch, 2021]`, auxiliary training head, ignore it
- `logits_value`: float32 `[batch]`, value for the side to move, roughly in [-1, 1]

Batch size is dynamic.

## Encoding

### Side-to-move mirroring

The model always sees White to move. If the FEN has Black to move, mirror it first, then map the predicted moves back by mirroring them again. Mirroring a FEN:

- reverse the order of the 8 ranks and swap the case of every piece letter
- swap the side to move (so it becomes `w`)
- castling rights: `K`<->`k`, `Q`<->`q`, then write them in the order `KQkq` (or `-`)
- en passant square: keep the file, rank becomes `9 - rank` (e.g. `e3` <-> `e6`)
- keep the move counters

Mirroring a UCI move: keep files, replace each rank r by 9 - r, keep the promotion letter. Example: Black plays `e7e5`; on the mirrored board the model predicts `e2e4`.

### Board planes

18 planes of 64 squares, flattened as `plane * 64 + rank * 8 + file`, where rank 0 is the first rank and file 0 is the a-file (so square index = python-chess square index, a1 = 0, h8 = 63).

- planes 0 to 5: white pawn, knight, bishop, rook, queen, king
- planes 6 to 11: black pawn, knight, bishop, rook, queen, king
- plane 12: side to move, all ones if White to move (after mirroring this is always ones)
- planes 13 to 16: castling rights White O-O, White O-O-O, Black O-O, Black O-O-O, each a full plane of ones if the right exists
- plane 17: a single one on the en passant target square, if any

I confirmed this layout empirically: with it, all six highest unmasked logits in the start position are legal moves; with a flipped rank order or swapped rank and file the unmasked top moves are illegal nonsense.

### Elo buckets

From `create_elo_dict` and `map_to_category` (both repos agree):

- 0: below 1100
- 1: 1100 to 1199, 2: 1200 to 1299, and so on up to 9: 1900 to 1999
- 10: 2000 and above

In code: `elo < 1100 ? 0 : elo >= 2000 ? 10 : 1 + Math.floor((elo - 1100) / 100)`. `elo_self` is the bot's rating and `elo_oppo` is the human's rating. The Maia site exposed Maia-2 only for 1100 to 1900.

### Move vocabulary

1880 UCI strings, from `get_all_possible_moves()` in `maia2/utils.py`:

1. For rank 0 to 7, for file 0 to 7 (square = rank * 8 + file): put a lone white queen on an empty board and append its legal moves in python-chess order, then do the same for a lone white knight.
2. Append white promotions from the 7th rank: for each file a to h, the straight push with `q r b n`, then the capture to the left file with `q r b n` (not on the a-file), then the capture to the right file (not on the h-file).

Index i of the policy output is the i-th string. Castling is in the vocabulary as the king move (`e1g1`, `e1c1`), which is also what chess.js produces as `from + to`. Because the board is always mirrored to White to move, only white promotions exist. Every legal move of every position I tested was found in the vocabulary.

The app generates the list in code (`maia2Moves()` in `encoding.ts`): for a lone queen or knight on an empty board python-chess lists the targets from the highest square index down, so the TypeScript sorts each piece's targets in descending square order. The result was checked against `get_all_possible_moves()` run with python-chess 1.11.2, index for index (SHA-256 of the moves joined by newlines: `35df6667cd1fed1747a4b52b3f76a4662e7241c827d01980e14a88cd60cd4e40`, checked by `encoding.test.ts`). No JSON vocabulary is shipped.

### Output post-processing

- Legal move masking: generate legal moves on the mirrored board with chess.js, look up their indices, take a softmax over only those logits. Every other logit is ignored.
- Map each index back to UCI, and mirror it if the original position had Black to move.
- Value: `p = clamp(v / 2 + 0.5, 0, 1)` is the win probability of the side to move. For White's view, use `1 - p` when Black is to move.

### Move selection

The Maia frontend does no client-side sampling. Its play mode calls a server (`play/get_move` with a `sample_moves` flag), whose code is not public, and its client-side Maia is used for analysis only. My recommendation for our bots:

- Sample from the masked softmax with temperature 1 by default. That reproduces the human move distribution, mistakes included, which is the point of a human-like bot.
- Argmax (always the top move) plays noticeably stronger than the requested level. Use it only for hints such as "what would a 1500 player play here".
- Optional temperature T: divide logits by T before the softmax. T below 1 makes the bot more solid, T above 1 more erratic.

## Test results

Run with the scratch reference script (`reference.mjs --suite`), Elo 800, 1500 and 2200 for both inputs. All top-5 moves were legal in all 36 runs. Highlights:

- Black to move after 1.e4, castling for both colours, both colours promoting, en passant, mate in one and a hanging queen all produce correct moves in the correct orientation: `e8g8` and `e8c8` for Black castling, `h2h1q` for a Black promotion, `a7a8q` for White, `e5d6` en passant, `f3f7` Qxf7#, `c3d5` capturing the queen.
- Underpromotion is present and plausible: Black `h2h1r` 3.9% at 800, 22.8% at 2200.
- Elo changes the distribution. Mean total variation distance between the 800 and 2000 policies over 7 middlegame positions was 0.26. Example: in a Giuoco Piano middlegame the 800 bot plays h3 37% and Nd5 17%, the 2000 bot Nd5 55% and h3 38%. In forced positions (a single good recapture) the levels agree, as expected.
- The opening weakness is real. Start position: Nf3 33%, Nc3 24%, Nh3 8%, Na3 8%, d4 6%, with e4 below 5%. This comes from `first_n_moves: 10` in the training config: positions from the first 10 plies were never trained on.
- Speed: onnxruntime-web 1.31.1, wasm, 1 thread, in Node 22 on a 2.3 GHz Xeon: 45 to 60 ms per position. onnxruntime-node is similar. Browser speed on phones was not measured; expect it to be several times slower but still well under a second.
- Memory: process RSS after loading the session and one inference was about 540 MB with the fp32 model in Node. Some of that is Node itself and the file buffer; the browser tab cost was not measured.

### Reference check (A15)

`scripts/maia/reference-maia2.py` runs the MIT Maia-2 code itself (`board_to_tensor`, `get_all_possible_moves`, `create_elo_dict`, `map_to_category` and `mirror_move` from `maia2/utils.py` at `f2a55e6`, the masked softmax and value mapping of `maia2/inference.py`) with onnxruntime 1.29.0 for Python on `public/maia/maia2-rapid.onnx`, over 12 positions at 800, 1500 and 2200, and writes `src/lib/bots/maia/maia2.reference.json`. The 12 positions are the cases listed above: the start, Black to move after 1.e4, castling both ways for White and for Black, a White and a Black promotion, en passant for each colour, a mate in one (Qxf7#), a hanging queen (Nxd5), a Giuoco Piano middlegame and a Black middlegame. `src/lib/bots/maia/model.test.ts` runs the app's TypeScript path (onnxruntime-web 1.31.1, WebAssembly, one thread) on the same 36 cases:

- top move identical in 36 of 36
- largest difference of any legal move's probability: 6.9e-7 (the fixture rounds to 7 decimals); of the value: 5.0e-7
- about 72 ms per position in Node

Some numbers from the reference: start position at 800, Nf3 33.1%, Nc3 23.5%, Nh3 8.2% (the opening weakness above); Black castles queen side 67.7% at 800; `h2h1q` 90.4% at 800 with `h2h1r` 4.7%, `h2h1r` 19.2% at 2200; `f3f7` mate 89% to 91%; `c3d5` takes the queen 88% to 94%; Giuoco Piano: Bg5 55% at 800, h3 44% at 2200.

Int8 option (not recommended yet): dynamic quantization of MatMul and Gemm with onnxruntime's Python tools gives a 41.4 MB file (34 MB gzipped) and about 325 MB RSS, but its top move differed from fp32 in 6 of 30 position and Elo pairs (mean total variation 0.045). That is a noticeable drift for a model whose value is its calibration. Ship fp32 first; revisit int8 only if size becomes a problem.

## Integration spec

### Files

- `public/maia/maia2-rapid.onnx` (the 93 MB file above, renamed to carry a version; committed as one file, under GitHub's 100 MB limit)
- no vocabulary file: the 1880 moves are generated in code (see "Move vocabulary")
- `public/maia/LICENSE-maia2.txt` (MIT text from `CSSLab/maia2/LICENSE`) and `public/maia/NOTICE.txt`
- `public/maia/ort/ort-wasm-simd-threaded.wasm` and `public/maia/ort/ort-wasm-simd-threaded.mjs`, copied from `node_modules/onnxruntime-web/dist/` (14.8 MB wasm for 1.31.1). Copy them with a small script that runs before `dev` and `build`, so they always match the installed version.

The model is under GitHub's 100 MB hard limit but over its 50 MB warning, and the repo already carries 384 MB of engines. Either commit it (simplest, matches how the engines are handled) or add `scripts/fetch-maia.mjs` that downloads it from the pinned raw URL, checks the SHA-256 and writes it into `public/maia/` before build, with the file gitignored. The fetch script keeps git lean; committing makes offline builds trivial. Either is fine; pick one and record the SHA-256 in code.

### Runtime setup (static export, no COOP/COEP)

- Add `onnxruntime-web` as a dependency and import the wasm-only entry `onnxruntime-web/wasm` inside a dedicated Web Worker, never on the main thread. Model creation and inference both block for tens of ms.
- In the worker, before creating the session:
  - `ort.env.wasm.wasmPaths = '/maia/ort/'` (absolute, works with a static export because `public/` is served as is)
  - `ort.env.wasm.numThreads = 1`. Without cross-origin isolation there is no SharedArrayBuffer, so multithreading is impossible anyway; setting 1 avoids a failed attempt and a console warning.
  - `ort.env.wasm.proxy = false` (we are already in a worker)
- Create the session from an ArrayBuffer: `InferenceSession.create(bytes, { executionProviders: ['wasm'], graphOptimizationLevel: 'all' })`. Drop the reference to `bytes` afterwards so it can be collected.
- Worker creation: `new Worker(new URL('./maia.worker.ts', import.meta.url), { type: 'module' })` is the pattern both webpack and Turbopack bundle. Not verified in this repo's Next 16 build; if it fails, build the worker as a plain file under `public/maia/` the way the Stockfish engines are served.

### Loading and caching

- Lazy: do nothing until a feature that needs Maia is opened (bot game against a Maia bot, or a "human move" panel). Show an explicit one-time download prompt with the size (89 MB) and a progress bar driven by `Content-Length`.
- Cache: store the bytes with the Cache Storage API (`caches.open('maia-v1')`, key = versioned URL) or in IndexedDB through `idb`, which the app already uses. Call `navigator.storage.persist()` after the first successful download. On load, verify the stored byte length, and on a mismatch delete and re-download.
- Version the file name (`maia2-rapid.onnx`, later `maia2-rapid-v2.onnx`) so a changed model never collides with a cached one, and delete old keys on startup.
- If the app uses a service worker, keep the model out of the precache list (it would force 89 MB on every first visit) and let the explicit download populate the cache.
- After first load everything works offline.

### Worker API

Messages in: `{ type: 'init' }`, `{ type: 'predict', id, fen, eloSelf, eloOppo }`. Messages out: `{ type: 'progress', loaded, total }`, `{ type: 'ready' }`, `{ type: 'result', id, policy: [uci, p][], whiteWin }`, `{ type: 'error', id?, message }`. Batch several FENs in one `run` when doing whole-game analysis; the batch dimension is dynamic.

### TypeScript reference

A sketch from the go/no-go study. The shipped code (`src/lib/bots/maia/encoding.ts`, `predict.ts`, `maia.worker.ts`) differs: it generates the vocabulary in code, batches positions and uses graph optimisation level "basic".

```ts
import * as ort from "onnxruntime-web/wasm";
import { Chess } from "chess.js";
import MOVES from "./all_moves.json"; // Record<string, number>, 1880 entries

const MOVES_REV: string[] = [];
for (const [uci, i] of Object.entries(MOVES as Record<string, number>)) MOVES_REV[i] = uci;

export const eloBucket = (elo: number) =>
  elo < 1100 ? 0 : elo >= 2000 ? 10 : 1 + Math.floor((elo - 1100) / 100);

const mirrorSquare = (sq: string) => sq[0] + String(9 - Number(sq[1]));
export const mirrorMove = (uci: string) =>
  mirrorSquare(uci.slice(0, 2)) + mirrorSquare(uci.slice(2, 4)) + uci.slice(4);
const swapCase = (s: string) =>
  s.replace(/[a-zA-Z]/g, (c) => (c === c.toUpperCase() ? c.toLowerCase() : c.toUpperCase()));

export function mirrorFen(fen: string): string {
  const [pos, turn, castling, ep, half = "0", full = "1"] = fen.split(" ");
  const p = pos.split("/").reverse().map(swapCase).join("/");
  const sw = castling === "-" ? "" : swapCase(castling);
  const c = ["K", "Q", "k", "q"].filter((x) => sw.includes(x)).join("") || "-";
  return `${p} ${turn === "w" ? "b" : "w"} ${c} ${ep === "-" ? "-" : mirrorSquare(ep)} ${half} ${full}`;
}

export function boardPlanes(fen: string): Float32Array {
  const [pos, turn, castling, ep] = fen.split(" ");
  const t = new Float32Array(18 * 64);
  const order = "PNBRQKpnbrqk";
  pos.split("/").forEach((row, i) => {
    const rank = 7 - i;
    let file = 0;
    for (const ch of row) {
      if (ch >= "1" && ch <= "8") file += Number(ch);
      else t[order.indexOf(ch) * 64 + rank * 8 + file++] = 1;
    }
  });
  if (turn === "w") t.fill(1, 12 * 64, 13 * 64);
  ["K", "Q", "k", "q"].forEach((r, i) => {
    if (castling.includes(r)) t.fill(1, (13 + i) * 64, (14 + i) * 64);
  });
  if (ep !== "-") t[17 * 64 + (Number(ep[1]) - 1) * 8 + (ep.charCodeAt(0) - 97)] = 1;
  return t;
}

export async function predict(session: ort.InferenceSession, fen: string, eloSelf: number, eloOppo: number) {
  const black = fen.split(" ")[1] === "b";
  const f = black ? mirrorFen(fen) : fen;
  const legal = new Chess(f).moves({ verbose: true }).map((m) => m.from + m.to + (m.promotion ?? ""));
  const out = await session.run({
    boards: new ort.Tensor("float32", boardPlanes(f), [1, 18, 8, 8]),
    elo_self: new ort.Tensor("int64", BigInt64Array.from([BigInt(eloBucket(eloSelf))]), [1]),
    elo_oppo: new ort.Tensor("int64", BigInt64Array.from([BigInt(eloBucket(eloOppo))]), [1]),
  });
  const logits = out.logits_maia.data as Float32Array;
  const idx = legal.map((m) => (MOVES as Record<string, number>)[m]);
  const max = Math.max(...idx.map((i) => logits[i]));
  const ex = idx.map((i) => Math.exp(logits[i] - max));
  const sum = ex.reduce((a, b) => a + b, 0);
  const policy = idx
    .map((i, k) => ({ uci: black ? mirrorMove(MOVES_REV[i]) : MOVES_REV[i], p: ex[k] / sum }))
    .sort((a, b) => b.p - a.p);
  const stm = Math.min(1, Math.max(0, (out.logits_value.data as Float32Array)[0] / 2 + 0.5));
  return { policy, whiteWin: black ? 1 - stm : stm };
}

export function sampleMove(policy: { uci: string; p: number }[], temperature = 1): string {
  const w = policy.map((m) => Math.pow(m.p, 1 / temperature));
  let r = Math.random() * w.reduce((a, b) => a + b, 0);
  for (let i = 0; i < policy.length; i++) if ((r -= w[i]) <= 0) return policy[i].uci;
  return policy[0].uci;
}
```

Notes for the implementer:

- chess.js validates FENs. A mirrored FEN with an en passant square is still valid; if chess.js ever rejects one, drop the en passant field for legality only, but keep it in the planes.
- A position with no legal moves (mate or stalemate) must not reach the model.
- Treat the game as a human would see it: never feed the 50-move or repetition state; the model has no history input.

### How bots should use it

- Plies 1 to 10: take the move from the opening book or the moves database (weighted by game counts at a rating close to the bot's), not from Maia-2. Fall back to Maia-2 only if the book has nothing.
- From ply 11: sample from Maia-2 with `eloSelf` = bot rating and `eloOppo` = owner's rating.
- Bot ladder mapping: Maia-2 covers 1100 to 2000 in 100-point steps. For bots below 1100, use the app's own weak engine or add handicaps on top of Maia's bucket 0 (for example a higher temperature or occasional random legal moves). For bots above 2000, bucket 10 plus a low temperature, or Stockfish with limits.
- Training data had more than 30 seconds on the clock, so the model imitates normal-time play, not time-scramble blunders.

## Fallback if this were NO-GO

Not needed now, but recorded for completeness. If the model cannot be shipped (licence change, size, performance on the owner's devices), the bot ladder falls back to the planned own lightweight engine for weak levels and limited Stockfish for strong levels, with opening moves from the moves database. If the pinned raw URL ever disappears, the same file is recoverable from git history: `git clone https://github.com/CSSLab/maia-platform-frontend`, then `git show ea5496c:public/maia2/maia_rapid.onnx > maia_rapid.onnx`, and check the SHA-256 above. The original PyTorch weights can also be downloaded on the owner's machine with `pip install maia2` and `from maia2 import model; model.from_pretrained(type="rapid", device="cpu")` and exported with `torch.onnx.export` using the input and output names listed above.

## Upgrade path: Maia-3 (shipped until A15, then removed)

The Maia site now uses Maia-3 (`public/maia3/maia3_simplified.onnx` in the frontend, 45.7 MB). I loaded and ran it with onnxruntime-web 1.31.1 (onnxruntime-node 1.31.1 crashed with a segfault on it). Quick findings, not a full evaluation:

- Inputs: `tokens` float32 `[batch, 64, 12]` (one-hot piece per square, square = rank * 8 + file, same piece order, no castling, en passant or turn planes; Black to move is mirrored the same way), `elo_self` and `elo_oppo` as raw float32 ratings, not buckets. Outputs: `logits_move` `[batch, 4352]` with its own vocabulary file `all_moves_maia3.json`, `logits_value` `[batch, 3]` (loss, draw, win), and `repr` `[batch, 512]`.
- Range 600 to 2600 with continuous conditioning, and it handles openings: start position e4 62% and d4 23% at 700, e4 47%, d4 34% at 2400; after 1.e4 the 700 player answers e5 56% while the 2400 player prefers c5. About 100 ms per position, single thread.
- Licence: AGPL-3.0, weights included. When this was written the app's package.json said GPL-3.0-only (the LICENCE file was already AGPL-3.0; both now say AGPL-3.0), and GPLv3 section 13 allows combining with AGPLv3 code, but the AGPL network clause would then apply to the Maia-3 part if the app is offered to others over a network. For a private personal app this is workable but it is a licensing decision for the owner, not a technical one. I am not giving legal advice here.

If the owner accepts AGPL, Maia-3 is the better model for this app (smaller, wider rating range, good openings). Maia-2 is the safe MIT choice and is enough to ship the bot ladder now.
