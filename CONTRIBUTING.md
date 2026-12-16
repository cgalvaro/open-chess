# Contributing

Open Chess is an MIT-licensed project with one maintainer. These notes are for whoever works on it, people or agents.

## Before you start

Read `CLAUDE.md` (layout, commands, rules), `docs/WORKLOG.md` (what is in progress and what comes next), `docs/AUDIT.md` before touching existing code, and `design.md` before building or changing any screen.

## Branches and commits

- Work on the branch named in `docs/WORKLOG.md`; do not open pull requests unless the owner asks.
- Keep commits small and about one thing, with a message that says what changed and why in plain sentences.
- Update `docs/WORKLOG.md` with every checkpoint so the next session can continue.
- Never commit secrets: no tokens, passwords or personal account data, not even in tests or fixtures.

## Checks

Run these before every commit; all must pass:

```sh
npm run lint      # eslint and tsc --noEmit, clean
npm test          # vitest
npm run build     # static export in out/
npm run licences  # no copyleft licence among the packages that reach the bundle
```

Pure logic in `src/lib` gets vitest tests next to it (`*.test.ts`). When a change touches behaviour covered by `parity/`, run `npm run parity` too.

## Design

`design.md` is the authority for the interface: tokens, type, spacing, rows and panels, controls, move notation. Use the kit in `src/components/ui` and the tokens in `src/theme/tokens.ts`; no literal colours or font families in feature code. Check new components in both modes at `/dev/ui`, and every screen from 390 px to a wide desktop.

## Data and privacy

No analytics, trackers or runtime requests to third parties. Store progress only through `src/lib/storage` (`docs/STORAGE.md`). Every URL of a file in `public/` goes through `assetPath()`.

## Licences and the clean-room rule

The code is MIT (`LICENCE`, `COPYING.md`). Keep it that way:

- Do not copy, translate or closely paraphrase code from sources under a copyleft licence (GPL, AGPL, LGPL, MPL and similar), including Chesskit, the project this one started from.
- If a feature needs behaviour that only such a source documents, follow the clean-room process in `docs/cleanroom/README.md`: one session writes a behaviour specification (no code), a different session that never saw the source implements it from the specification alone, and the reads are logged in `docs/cleanroom/log/`.
- New third-party assets, data or packages need a permissive licence that is checked from the source, and a row in `THIRD_PARTY_NOTICES.md`. Stockfish 18 Lite stays a separate GPL-3.0 component in `public/engines/stockfish-18/`; do not merge it into the app code.
