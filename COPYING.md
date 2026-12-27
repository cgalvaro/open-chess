# Copying Open Chess

This file says which licence covers which part of this repository. It is a summary written for the owner, not legal advice. Before publishing or sharing the app, have a lawyer read it together with `THIRD_PARTY_NOTICES.md` and `docs/cleanroom/`.

## The application

The application code (everything under `src/`, `scripts/`, `parity/`, the configuration files at the root) and the documentation are under the MIT License, `Copyright (c) 2026 the Open Chess authors`. The full text is in `LICENCE`.

The lessons in `public/lessons` are under the same MIT License unless a lesson file says otherwise.

## Components under their own licences

These parts are not covered by `LICENCE`. Each keeps its own licence, and `THIRD_PARTY_NOTICES.md` lists the author, the licence and where the licence was read for every one of them.

| Part | Where | Licence |
|---|---|---|
| Stockfish 18 Lite engine | `public/engines/stockfish-18/` | GPL-3.0, separate program (below) |
| Maia-2 rapid model | `public/maia/maia2-rapid.onnx` | MIT, CSSLab; text in `public/maia/LICENSE-maia2.txt`, origin in `public/maia/NOTICE.txt` |
| ONNX Runtime Web | `public/maia/ort`, copied from `onnxruntime-web` at build | MIT, Microsoft |
| Piece sets | `public/piece/*` | Apache-2.0, MIT, CC0 1.0 and CC BY 4.0, per set |
| Fonts: Old Standard TT, Libre Franklin, IBM Plex Mono | from `@fontsource` packages | SIL OFL-1.1 |
| Icons: Material Design Icons | inlined into `src/lib/icons.generated.ts` from `@iconify-json/mdi` | Apache-2.0 |
| Puzzles, explorer games, opening names | `public/puzzles`, `public/explorer`, `public/openings`, built from Lichess data | CC0 1.0 |
| npm packages in the bundle | `node_modules`, compiled into `out/` | their own permissive licences; `npm run licences` lists them |

The board sounds are synthesised in code at run time (`src/lib/soundSynth.ts`); there are no sound files.

## Stockfish 18 Lite is a separate program

The analysis engine and the Stockfish bot run Stockfish 18 Lite, a WebAssembly build of Stockfish (GPL-3.0). It lives in its own folder, `public/engines/stockfish-18/`, with its own licence text (`LICENSE-GPL-3.0.txt`) and a note on its origin and corresponding source (`SOURCE.md`). The app starts it as a separate Web Worker and talks to it only through the UCI text protocol.

The MIT License of the application does not change the licence of the engine. Whoever distributes the app, including the built `out/` folder, distributes Stockfish too, and must follow the GPL-3.0 for that component: keep its licence text with it and offer its corresponding source. The decision to keep Stockfish rather than an MIT engine is D1 in `docs/RUST_MIGRATION.md`.

## History

Open Chess started as a fork of [Chesskit](https://github.com/GuillaumeSD/Chesskit) by GuillaumeSD, which is under the GNU Affero General Public License v3.0 (AGPL-3.0). During Phase A of `docs/RUST_MIGRATION.md`, every file derived from Chesskit was either deleted or replaced by a clean-room rewrite written from behaviour specifications, without access to the derived source. The rules, the specifications and the per-item logs are in `docs/cleanroom/`. The application code is under the MIT License.

This repository starts from a clean tree with no Chesskit code in its history. Earlier development happened in a private repository whose older commits contained Chesskit code under AGPL-3.0; that repository is not part of this one, and anything already shared from it under the AGPL stays under the AGPL for the people who received it.

## Not legal advice

This summary records the project's own understanding of its licences. It is not legal advice, and it cannot guarantee how a court would read the clean-room process or the separation of the engine (see section 8 of `docs/RUST_MIGRATION.md`).
