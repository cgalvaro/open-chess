# Open Chess

Open Chess is a private-first, ad-free chess training app, MIT licensed. One goal: help its owner learn and improve fast. It began as a fork of [Chesskit](https://github.com/GuillaumeSD/Chesskit), but every derived file was replaced by a clean-room rewrite (`docs/cleanroom`), and Stockfish 18 Lite ships as a separate GPL-3.0 component. Everything runs client side and must work offline after the first load.

Work in progress is tracked in `docs/WORKLOG.md`: read it first when you start a session, follow its queue, and update it with every checkpoint.

Read `docs/AUDIT.md` before touching existing code. It documents the stack, the engine wrapper, the analysis model, review maths, storage and the lint rules that bite.

## Commands

- `npm run dev` starts Next on port 3000. To run a second server next to another one: `NEXT_DIST_DIR=.next-<name> npx next dev -p <port>`. If Next rewrites `tsconfig.json` to add that dist dir, restore the file afterwards.
- `npm run lint` runs eslint and `tsc --noEmit`. It must be clean.
- `npm test` runs vitest.
- `npm run build` produces the static export in `out/`.
- `npm run icons` regenerates `src/lib/icons.generated.ts`. It runs automatically before dev and build. Every icon is an Iconify id written as a plain quoted string such as `"mdi:home"`; never build icon ids dynamically, and only use prefixes whose `@iconify-json/*` package is installed.

## Stack

Next.js 16 pages router with static export, React 19 with the React Compiler, TypeScript strict, MUI 6 with Emotion, jotai, chess.js, react-chessboard v4, idb, recharts, vitest. Stockfish WASM builds live in `public/engines` and are single threaded.

## Routes

Static export only, so dynamic ids travel as query parameters, never as path segments.

- `/` Home, the training dashboard
- `/play` bot ladder, `/play/game` the game board
- `/puzzles`
- `/learn`, `/learn/lesson?id=...`
- `/coach` habits found in your reviewed games
- `/repertoire` opening repertoire, `?side=&view=&moves=`
- `/analysis` analysis board and game review, `?gameId=` loads a saved game, `&ply=` opens it at a move
- `/explorer` moves database
- `/games` saved games
- `/settings`

## Code layout

- `src/pages` thin route files. Logic lives in sections.
- `src/sections/<feature>` feature UI and feature state (jotai atoms in `states.ts`).
- `src/components` shared components. `src/components/ui` is the design system kit. `src/components/board` is the one board component every feature uses.
- `src/lib` framework-free logic (engine, chess helpers, storage, rating, sync). Pure logic gets vitest tests next to it as `*.test.ts`.
- `src/theme` design tokens and the MUI theme.
- `public/` static data and engines. Large generated data (puzzles, explorer, lessons) is chunked JSON loaded on demand.
- `scripts/` build-time data pipelines, run with `npx tsx`.
- Every URL of a file in `public/` goes through `assetPath()` from `src/lib/assetPath.ts`, so the app also works under a sub-path such as GitHub Pages. Never hardcode `/engines/...`, `/piece/...` or similar.
- New features go in their own folders so upstream Chesskit changes stay easy to merge.

## Design system

`design.md` at the repo root is the one description of the interface (tokens, type, spacing, the row and panel recipes, controls, figurine notation, chess rules): read it before building any screen. Tokens live in `src/theme/tokens.ts` (guarded by `tokens.test.ts`), the kit in `src/components/ui`, base rules in `src/theme/global.css`, and `/dev/ui` shows every component in both modes.

Non-negotiable:

- Colours and fonts only through the tokens (CSS variables or the MUI theme). No literal colour or font family in feature code.
- Light is the default mode; dark is derived from the same roles and fully designed. The accent is the chess green: the primary fill, the current selection and the "in" state.
- Old Standard at 400 for titles and large figures (never bold, never under 20 px); Libre Franklin for everything you read or press; IBM Plex Mono only for evaluations, clocks and codes. Moves always go through `MoveText` or `MoveSequence` (figurines or letters, per the setting).
- An open page, not a stack of cards: content sits on the paper, grouped by space, on one left edge. No rule beside or under a title, no coloured line at the side of an item to mark it, no phrase squeezed to one word per line. A photograph (`Scene`) opens each place; the board is the picture everywhere else. No cartoon art. One main action per screen, docked in `StickyActionBar` on phones.
- Movement comes from `src/theme/motion.css` and `src/lib/motion`, sounds from `src/lib/soundSynth.ts`.
- No gradients or glows, no italic or coloured words in headings, no tracked uppercase or eyebrow labels, no middle-dot meta strings, no emoji icons, no `transition: all`.
- Move quality and results never rely on colour alone: every state carries a glyph, letter or word.
- Every control has visible focus, hover, active and disabled states and a 44 px target; motion is state only, transform and opacity, with a reduced-motion fallback.
- Every region that loads data draws loading, empty and full states; never invent a number.
- Board workspaces (analysis, play) follow the "Board workspaces" section of `design.md`: board paired with the panel, moves in figurine rows.
- Must work from a 390 px phone to a wide desktop.

## Data and privacy

- No analytics, no trackers, no third-party requests at runtime. The only network calls allowed are user-initiated game imports and opt-in features that are off by default.
- Progress lives in IndexedDB through `src/lib/storage`. Do not open new IndexedDB databases or write feature data to localStorage directly; use the storage layer so export, import and sync keep working. See `docs/STORAGE.md`.
- Never commit secrets. Tokens the user enters stay in that browser only.
