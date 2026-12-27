# Third-party notices

Open Chess bundles the components below. Each licence was read from the installed package or from a file in this repository (the source is named per row). Piece set and data licences are the ones recorded, with the author and the licence link per set, in the `COPYING.md` that came with the fork (in the repository history before the licence switch, item A17); this file now carries those records, and the repository holds no separate licence file per set.

## Piece sets (`public/piece`)

Only sets with a permissive licence are kept. The house set is chessnut. Credit must stay with the sets that require attribution (Apache-2.0, MIT, CC BY 4.0).

| Folder | Author | Licence | Evidence |
|---|---|---|---|
| `public/piece/chessnut` | Alexis Luengas, https://github.com/LexLuengas/chessnut-pieces | Apache-2.0 | former `COPYING.md` row; licence link https://github.com/LexLuengas/chessnut-pieces/blob/master/LICENSE.txt |
| `public/piece/fantasy` | Maurizio Monge, https://github.com/maurimo/chess-art | MIT | former `COPYING.md` row; https://github.com/maurimo/chess-art/blob/main/LICENSE |
| `public/piece/spatial` | Maurizio Monge, https://github.com/maurimo/chess-art | MIT | same |
| `public/piece/celtic` | Maurizio Monge, https://github.com/maurimo/chess-art | MIT | same |
| `public/piece/rhosgfx` | RhosGFX, https://rhosgfx.itch.io/ | CC0 1.0 | former `COPYING.md` row |
| `public/piece/kiwen-suwi` | neverRare, https://github.com/neverRare | CC BY 4.0 | former `COPYING.md` row; attribution required: pieces by neverRare, https://creativecommons.org/licenses/by/4.0/ |
| `public/piece/firi` | James Faure, https://github.com/jfaure/Firi-pieceset | CC BY 4.0 | former `COPYING.md` row; attribution required: pieces by James Faure, https://creativecommons.org/licenses/by/4.0/ |

The MIT sets are copyright Maurizio Monge, the Apache-2.0 set is copyright Alexis Luengas; use is under the terms of those licences (full texts at the links above). The pieces are shipped unchanged.

Removed on purpose: every other set that came with the fork. Those with copyleft or non-commercial terms (cburnett GPLv2+, merida GPLv2+, the CC BY-NC-SA sets, the AGPL sets, mpchess GPLv3+) and those with no or unclear terms (alpha, chess7, companion, leipzig, reillycraig, symmetric, riohacha, governor, kosal, the CC BY-SA `shapes`). `chicago`, `iowa` and `oslo` (Benjamin Friedrich, CC BY-ND 4.0, verbatim redistribution allowed) were also removed because the owner was not asked; they can come back unchanged if the owner wants them.

## Sounds

The board sounds are synthesised at run time with the Web Audio API in `src/lib/soundSynth.ts`. There are no sound files, and no third-party recordings.

## Photographs

The pictures in `public/scenes` are rendered by our own code in `scripts/scenes`. They contain no third-party model, texture or photograph.

## Fonts

| Font | Package | Licence | Evidence |
|---|---|---|---|
| Old Standard TT | `@fontsource/old-standard-tt` | SIL OFL-1.1 | package `license` field and `LICENSE` file |
| Libre Franklin (variable) | `@fontsource-variable/libre-franklin` | SIL OFL-1.1 | package `license` field and `LICENSE` file |
| IBM Plex Mono | `@fontsource/ibm-plex-mono` 5.3.2, copyright 2017 IBM Corp. | SIL OFL-1.1 | package `license` field and `LICENSE` file |

## Icons

| Component | Licence | Evidence |
|---|---|---|
| Material Design Icons, `@iconify-json/mdi` 1.2.3 (Pictogrammers and contributors; icons are inlined into `src/lib/icons.generated.ts` at build time) | Apache-2.0 | package `license` field |

## Libraries

| Component | Licence | Evidence |
|---|---|---|
| onnxruntime-web 1.31.1, Microsoft; the runtime files in `public/maia/ort` are copied from it at build | MIT | package `license` field |
| chess.js 1.2.0, Copyright (c) 2025 Jeff Hlywa | BSD-2-Clause | package `license` field and `LICENSE` file |

Other npm packages compiled into the bundle keep their own permissive licences (MIT, ISC, BSD, Apache-2.0, 0BSD). `npm run licences` (`scripts/licences/scan.mjs`) lists every package that reaches the production build with its licence and fails on any copyleft licence. The only copyleft parts in that graph are the optional libvips binaries of `sharp` (LGPL-3.0), an image tool Next.js can use at build time; images are not optimised, so nothing from it is in `out/`.

## Data

| Component | Licence | Evidence |
|---|---|---|
| Lichess puzzle database, broadcast games and `lichess-org/chess-openings`, processed into `public/puzzles`, `public/explorer` and `public/openings` | CC0 1.0 | former `COPYING.md` row; Lichess database page https://database.lichess.org |

## Engine (separate component)

Stockfish 18 Lite (`public/engines/stockfish-18/`) is GPL-3.0, by the Stockfish developers (https://github.com/official-stockfish/Stockfish). It runs as a separate WebAssembly worker. The licence text is `public/engines/stockfish-18/LICENSE-GPL-3.0.txt` and the origin is in `public/engines/stockfish-18/SOURCE.md`.

## Maia model

`public/maia/maia2-rapid.onnx` is the Maia-2 rapid human move prediction network by CSSLab, University of Toronto (https://github.com/CSSLab/maia2), under the MIT License, weights included: Copyright (c) 2024 CSSLab. The licence text is `public/maia/LICENSE-maia2.txt` and the origin and SHA-256 are in `public/maia/NOTICE.txt`. The encoding in `src/lib/bots/maia/encoding.ts` was written from the MIT Maia-2 Python code. No Maia-3 (AGPL-3.0) or maia-platform-frontend (GPL-3.0) file or code is shipped (replaced in item A15).

## fdlibm (`rust/daro-core/src/fdlibm.rs`)

The Rust port of Daro reproduces V8's `Math.log` and `Math.cos` with the fdlibm algorithms so that the human model gives bit-identical moves. fdlibm: Copyright (C) 1993 by Sun Microsystems, Inc. Permission to use, copy, modify, and distribute this software is freely granted, provided that this notice is preserved. The notice is kept in the source file.
