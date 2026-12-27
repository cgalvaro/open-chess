# Open Chess

A private, offline-first chess trainer for one player. It has no ads, no accounts and no server: everything runs in the browser, progress stays on the device, and after the first visit the app keeps working without a network.

**Use it:** https://cgalvaro.github.io/open-chess/ (deployed to GitHub Pages from `main` by `.github/workflows/pages.yml`).

## What it does

| Route | What you find there |
|---|---|
| `/` | The training dashboard: today's plan, a key moment from a reviewed game, recent games. |
| `/play` | The bot ladder: the next opponent, the match so far, the play rating. Custom games against any bot or Stockfish. |
| `/play/game` | The game board against a bot. A reload resumes the game. |
| `/puzzles` | Tactics from 50,000 Lichess puzzles, rated from 600 to 2399, with a retry queue for the ones you miss. |
| `/learn` | Courses of pre-written lessons played on the board, with spaced review of the lines. `/learn/lesson?id=...` opens one lesson. |
| `/coach` | What your reviewed games have in common: the habit that costs you most, when and where it happens, and your own positions to fix it. Reviews your games in the background if you ask it to. |
| `/repertoire` | Your openings for White and Black: build them on the board, import them as PGN, and train them with spaced review. |
| `/analysis` | The analysis board and game review: engine lines, move verdicts, accuracy and the evaluation graph. `?gameId=...` loads a saved game. |
| `/explorer` | The moves database: what strong players played in a position (259,401 games rated 2200 to 2900) next to what you played. |
| `/games` | Saved games, imported from chess.com or Lichess, pasted as PGN or played here. |
| `/settings` | Accounts, board look, engine options, export and import, optional GitHub sync, and the credits. |

Ctrl K (Cmd K) opens a search over pages, lessons, puzzle themes and your games.

The bots come in three kinds (see `docs/BOTS.md`): the app's own engine for the low rungs, human-like Maia-2 bots, and Stockfish 18 Lite with a strength limit. The analysis engine is Stockfish 18 Lite, single threaded, in a Web Worker.

The Maia bots need a one-time download of about 108 MB (the Maia-2 model, 93 MB, plus the ONNX Runtime WebAssembly files). It happens the first time you play one and is then stored for offline use.

## Running it

Requires Node.js (22 is what the project is developed on) and npm.

```sh
npm ci            # install exactly what package-lock.json lists
npm run dev       # development server on http://localhost:3000
npm run lint      # eslint and the TypeScript check; must be clean
npm test          # unit tests (vitest)
npm run build     # static export in out/, with the service worker
npm run licences  # licence scan of the packages that reach the bundle
```

`npm run build` writes a static site to `out/`. To serve it under a sub-path such as `/sub` (for example a GitHub Pages project site), build with the base path set:

```sh
NEXT_PUBLIC_BASE_PATH=/sub npm run build
```

Set `NEXT_PUBLIC_SITE_URL` (for example `https://example.com`, no trailing slash) at build time to make the share image URL in the Open Graph and Twitter meta tags absolute; `npx tsx scripts/build-og-image.ts` redraws `public/og-image.png`.

Every file under `public/` is addressed through `assetPath()`, so the engine, the pieces, the data and the service worker follow the base path.

`CLAUDE.md` describes the code layout and the rules; `design.md` describes the interface; `docs/` holds the notes per feature.

## Data and privacy

- No analytics, no trackers, no ads and no third-party requests while you use the app.
- The app only talks to other sites when you ask it to: importing games from chess.com or Lichess, and opt-in features that are off by default (Lichess cloud evaluations, chess.com avatars, GitHub sync).
- Progress lives in IndexedDB on this device, through `src/lib/storage` (`docs/STORAGE.md`). Settings has export and import of everything as one file.
- GitHub sync, when you set it up, writes your progress as JSON files to a repository you choose, using a token you enter. The token stays in this browser only; it is never exported, synced or logged.

## Hosting

The build is plain static files, so any static host works: copy `out/` to the server, or publish it on GitHub Pages with the matching `NEXT_PUBLIC_BASE_PATH`. Nothing needs to run on the server. Large data (puzzles, explorer, lessons, the Maia model) is split into files that load on demand, and a service worker precaches the routes and the engine so the app works offline after the first load.

When you host the build for anyone else, you are distributing Stockfish too: keep `public/engines/stockfish-18/` with its licence and source note (see `COPYING.md`).

## Credits

- Started as a fork of [Chesskit](https://github.com/GuillaumeSD/Chesskit) by GuillaumeSD. Every file derived from it has since been replaced by a clean-room rewrite (`docs/cleanroom/`).
- [Stockfish](https://stockfishchess.org) 18 Lite, the analysis and bot engine, GPL-3.0, shipped as a separate component.
- [Maia-2](https://github.com/CSSLab/maia2) by CSSLab, University of Toronto, MIT, run with ONNX Runtime Web (MIT).
- Puzzles, explorer games and opening names from the [Lichess open database](https://database.lichess.org) and `lichess-org/chess-openings`, CC0.
- Old Standard TT, Libre Franklin and IBM Plex Mono fonts (SIL OFL-1.1), Material Design Icons (Apache-2.0), piece sets by their authors under their own licences.

## Licence

The application code is under the MIT License (`LICENCE`). Stockfish 18 Lite is GPL-3.0 and other bundled components keep their own licences. `COPYING.md` says what is licensed how, and `THIRD_PARTY_NOTICES.md` lists every third-party component with its author and licence.
