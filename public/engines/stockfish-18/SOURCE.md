# Stockfish 18 Lite: source and licence

This folder is a separately licensed component of Open Chess. It is GPL-3.0; the rest of the app is under its own licence (see `LICENCE` and `COPYING.md` at the repository root). The full GPL-3.0 text is in `LICENSE-GPL-3.0.txt` next to this file.

Files:

- `stockfish-18-lite-single.js`: the loader and worker script (single threaded, WebAssembly).
- `stockfish-18-lite-single.wasm`: the engine and its small ("lite") NNUE network, about 7 MB.

Origin, as far as the repository tells:

- Upstream project: Stockfish, https://github.com/official-stockfish/Stockfish (T. Romstad, M. Costalba, J. Kiiski, G. Linscott and other contributors), GPL-3.0.
- Version: Stockfish 18, lite single-thread build.
- Build: Stockfish.js 18 (c) 2026, Chess.com, LLC, a WebAssembly port by Chris Mrugg (nmrugg), https://github.com/nmrugg/stockfish.js, GPL-3.0. This is stated in the header comment of `stockfish-18-lite-single.js`.
- Network: by Linmiao Xu (linrock), https://tests.stockfishchess.org/nns?network_name=nn-9067e33176e (from the same header comment).
- How this exact build reached the repository: copied unchanged from the Chesskit repository (https://github.com/GuillaumeSD/Chesskit) when this project was forked (fork point `9622d50`). Whether Chesskit built it itself or took it from the nmrugg release is not recorded here.

Unknown (not recorded in the repository):

- Exact upstream tag or commit of Stockfish 18 and of stockfish.js the files were built from.
- Build flags and the toolchain version.
- Checksums published by the upstream release to compare against.

Corresponding source: the upstream repositories above at the matching release. When the exact commits are confirmed, record them here.
