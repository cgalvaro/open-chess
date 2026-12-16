# Data sources for Open Chess

Three datasets ship with the app, all built from CC0 data by scripts in `scripts/` and committed as static files:

- Puzzles: 50,000 Lichess puzzles in `public/puzzles/` (5.6 MB).
- Opening names: ECO code and name for 3,865 positions in `src/data/openings.ts`, plus named lines by family in `public/openings/lines.json` (0.3 MB).
- Opening explorer: move statistics for 113,016 positions from 259,401 strong over-the-board games in `public/explorer/` (9.7 MB).

Everything is read client side, with no server and no third-party request. All URLs go through `assetPath()`. All source data is CC0 (public domain dedication), so redistribution is fine.

Raw inputs are never committed. The builds below were run against files in a scratch folder; any folder works because the scripts take the path as an argument.

## Common helpers

- `scripts/data/stream.ts` streams a `.zst` or plain file line by line. Node 22 has `zlib.createZstdDecompress`, but it rejects the skippable frames that Lichess dumps start with (`Unknown frame descriptor`). The helper walks those frames and decodes one frame at a time (about 32 MiB decoded each), so a dump never sits in memory. No dependency was added.
- `src/lib/explorer/key.ts` defines the position key (the first four FEN fields, with an en passant square dropped when no pawn can capture) and the hashing that addresses explorer chunks. The scripts and the browser import the same file, so they cannot disagree.

## A. Puzzles

Source: the official Lichess puzzle database, https://database.lichess.org/lichess_db_puzzle.csv.zst (CC0).

Input file as built:

- `lichess_db_puzzle.csv.zst`, 311,006,374 bytes, sha256 `5ca83388981ff2f480ebc2e18f532bef820ec89312ec0583cd5c19a9d52ef12a`. Lichess does not publish a checksum for this file, so the value only identifies the copy used.
- 6,217,718 rows, 11 columns: PuzzleId, FEN, Moves, Rating, RatingDeviation, Popularity, NbPlays, Themes, GameUrl, OpeningTags, DailyDate.
- The FEN is the position before the opponent's move. The first move in `Moves` is the opponent's; the solution starts at the second move.

Selection (`scripts/build-puzzles.ts`):

- Filter: Popularity at least 80, NbPlays at least 500, RatingDeviation at most 90, rating 600 to 2399. 2,376,980 rows pass.
- Candidates per 100 point band, from 600 upwards: 8,808; 22,054; 44,014; 124,167; 111,114; 245,732; 173,457; 221,079; 221,692; 218,514; 209,007; 164,730; 143,667; 148,895; 124,273; 92,381; 62,310; 41,086. The thinnest band still holds three times its quota.
- Sample: 50,000 puzzles over 18 bands, 2,778 in each of the first eight bands and 2,777 in the rest. The sample is a deterministic weighted draw (seed `chess-daro-puzzles-1`, hash of seed and puzzle id). Inside a band every puzzle is weighted by the rarity of its rarest tactical theme (weight is the inverse square root of the theme's share in that band). Length and phase tags such as `short` or `endgame` do not count as rare. Rare themes are therefore well represented, for example 146 underpromotion and 155 castling puzzles overall.
- Validation: every selected puzzle is replayed with chess.js (FEN loads, every move legal in order). 0 of the candidates drawn were rejected on the current file; the script replaces any rejected puzzle with the next candidate.

Output in `public/puzzles/`:

- `index.json`: build date, source, filters, total (50,000), the bands with counts and file names, 73 themes with counts and 951 opening tags with counts. Band files refer to themes and tags by position in these two lists.
- `b600.json` to `b2300.json`: one file per band, 281 KB to 329 KB each. A record is `[id, fen, moves, rating, themeIdx[], openingIdx[]]`. The FEN keeps only the first four fields (the app restores `0 1` counters), moves are one space separated UCI string.
- Total size 5,562,719 bytes (about 2.2 MB gzipped).

Library: `src/lib/puzzles` (see the file header comments). The loader fetches the index and only the bands it needs, near a rating.

Rebuild:

```sh
curl -LO https://database.lichess.org/lichess_db_puzzle.csv.zst
sha256sum lichess_db_puzzle.csv.zst
npx tsx scripts/build-puzzles.ts lichess_db_puzzle.csv.zst
```

The script takes about a minute (two streaming passes) and also accepts an unpacked `.csv`. Options: `--out`, `--total`, `--seed`, `--max-rd`. A newer database gives a different sample; keep the seed and input to get the same one.

## B. Opening names

Source: https://github.com/lichess-org/chess-openings (CC0), the files `a.tsv` to `e.tsv`. Columns: eco, name, pgn.

Input files as built (3,865 rows, 3,177 distinct names, no row reaches the same position as another):

- a.tsv: 67,257 bytes, sha256 `3282e4c9155289a29224f9a85fba0decb46efa35c2fa5e39662d2ac48fb0f793`
- b.tsv: 78,137 bytes, sha256 `2744a3890879bd9dce79093147fe5b6c3a9d9d42a3388af698e67b6829be1c48`
- c.tsv: 132,304 bytes, sha256 `447bbd4b15d68067b150faf12bf66aa14b18582cf80d736aaa7c0081131806ef`
- d.tsv: 73,318 bytes, sha256 `1cf4057a8aece94f27bb3f278ad410ee2844831a642364eeceaafa091dbcceda`
- e.tsv: 44,061 bytes, sha256 `48c6f6645b031a5937c8386839debab0e2e48837251687ba1afb6369677f8546`

What `scripts/build-openings.ts` makes:

- `src/data/openings.ts` (generated, 476 KB): `OPENING_ROWS`, a list of `[position key, ECO, name]`, and the legacy `openings` array (`{ name, fen }` with the board placement only) that older code imported.
- `public/openings/lines.json` (303 KB): the 3,865 named lines in 149 families (the part of the name before the first colon). A line is `[eco, variation, SAN moves]`. Loaded on demand by `loadOpeningLines()` for the Learn and Explorer features.
- Each line is replayed with chess.js to get its position. When several lines reach one position the longest wins.

Lookups: `findOpening(fen)` in `src/lib/openings` is a single Map read keyed by the position key. It replaced the linear `openings.find` in `useCurrentPosition.ts` and `moveClassification.ts` (the "current opening name" feature and the opening classification of moves). The legacy `openings` export is still there for anything else.

Rebuild:

```sh
for f in a b c d e; do curl -LO https://raw.githubusercontent.com/lichess-org/chess-openings/master/$f.tsv; done
npx tsx scripts/build-openings.ts <folder with the tsv files>
```

## C. Opening explorer

Source: the Lichess broadcast database, https://database.lichess.org/#broadcasts (CC0). These are the games of official over-the-board events relayed on Lichess, with FIDE style ratings in the `WhiteElo` and `BlackElo` tags.

Input as built: 82 monthly files, `lichess_db_broadcast_2020-02.pgn.zst` to `lichess_db_broadcast_2026-11.pgn.zst`, 789,206,553 bytes in total. The month 2020-01 listed on the site was not on disk, so it is not included. The sha256 of every input file is in `public/explorer/SOURCES.sha256`; the 81 files that exist in Lichess's `sha256sums.txt` all matched.

Filters (`scripts/build-explorer.ts`):

- Standard chess only (no Variant tag other than Standard, no custom start position).
- Both players rated 2200 to 2900. This drops the engine events above 3000.
- At least 20 plies, and a result of 1-0, 0-1 or 1/2-1/2.
- Identical games are removed (same players, result and moves).
- The first 30 plies of each game are indexed.

Counts:

- 1,334,928 games read, 261,045 passed the filters, 259,401 after removing 1,644 duplicates. 19 of them were dropped because a move was illegal in chess.js.
- 2,764,546 distinct positions were reached in the first 30 plies. 113,016 were reached by at least 5 games and are kept, with 291,073 move entries. Positions are keyed by the first four FEN fields, so transpositions merge.
- For every move the file stores games, white wins, draws, black wins, average rating of the two players and the year of the most recent game.

Output in `public/explorer/`:

- `index.json`: build date, source, filters, counts, and the chunk layout.
- `c/00.json` to `c/ff.json`: 256 chunks. A position lives in chunk `hash(key) mod 256`, and inside the chunk under a 53 bit hash of its key. A chunk is a JSON object from position id to a list of `[uci, games, white, draws, black, avgRating, lastYear]`, most played move first.
- Sizes: 9,724,863 bytes of chunks (9.7 MB in total with the index and the checksum file, about 3.2 MB gzipped), 38 KB median chunk, 42.6 KB largest. A lookup fetches one chunk and the 0.5 KB index.
- Threshold choice: 5 games gives 9.7 MB. A threshold of 3 gives 211,853 positions and 15.9 MB (largest chunk 68 KB), still inside the 20 MB target, if more depth is wanted: pass `--min-games 3`.

How it runs: pass 1 scans the dumps on up to 4 worker threads and writes one work file per month (about a minute for all 82 files, resumable, `--force` rescans). Pass 2 removes duplicates, sorts games by move text and replays each shared opening prefix once (a trie walk), then prunes, hashes and writes chunks. It takes about 4 minutes on four cores and needs several GB of heap, hence the flag in the rebuild command. Progress is printed every few seconds. Use `--scan-only` to stop after pass 1.

The user's own statistics come from `buildUserExplorer` in `src/lib/explorer`, computed in the browser from the saved games, with results from the user's point of view.

Rebuild:

```sh
mkdir broadcast && cd broadcast
curl -O https://database.lichess.org/broadcast/sha256sums.txt
curl -s https://database.lichess.org/broadcast/list.txt | xargs -n1 curl -O
sha256sum -c sha256sums.txt
cd ..
npx tsx --max-old-space-size=6144 scripts/build-explorer.ts broadcast --work /tmp/explorer-work
```

Options: `--out` (default `public/explorer`), `--min-games` (5), `--max-ply` (30), `--workers`, `--chunk-bytes`, `--force`, `--scan-only`. A newer dump set gives different numbers.

## D. Not built

- Evaluation database (`lichess_db_eval.jsonl.zst`, about 395 million positions): too large to ship and not needed. The puzzle themes and the engine cover the use cases.
- Polyglot opening books: they carry weights, not game counts or results, so they cannot drive the explorer. They are not used.
- Lichess rated standard games: not used. The broadcast set was chosen because it is over-the-board strength play with real ratings, is small enough to process in minutes, and is CC0.
