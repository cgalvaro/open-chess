# Storage, export, sync and offline

This is the reference for storing progress data in Open Chess. Read it before adding a feature that remembers anything. All code lives in `src/lib/storage`, `src/lib/rating`, `src/lib/sync` and `src/lib/offline`.

The rule in one line: features store progress as records through `src/lib/storage`, never in their own IndexedDB database or in localStorage. That is what makes export, import and GitHub sync work without extra code.

## The record model

Every piece of progress is a record in a named collection:

```ts
interface StoredRecord<T> {
  collection: string; // "puzzleAttempts"
  id: string;         // unique inside the collection
  data: T;            // your JSON data
  updatedAt: string;  // ISO time of the last write, set by the storage layer
  deviceId: string;   // browser that made the last write, set by the storage layer
  deleted?: boolean;  // tombstone
}
```

Records live in one IndexedDB database, `chessdaro`, store `records`, keyed by `[collection, id]` with an index on `collection`. One connection is opened on first use and shared by the whole page. Nothing touches `window` or `indexedDB` at import time, so pages prerender safely.

Each browser gets a random device id once (`localStorage` key `chessdaro-device-id`).

## The merge rule

Two copies of the data (two devices, or local data and an export file) are merged record by record. For each `(collection, id)` the winner is:

1. the version with the later `updatedAt`;
2. on a tie, the tombstone (a delete is not undone by a write in the same millisecond);
3. then the greater `deviceId`;
4. then the greater JSON of `data`.

The rule is deterministic, commutative and idempotent, so every device ends with the same data whatever the order of syncs. A local write always gets a timestamp later than the version it replaces, even if the clock went backwards.

Deletes are tombstones: `deleteRecord` keeps the id with `deleted: true` and `data: null`, so the delete reaches the other devices. Reads skip tombstones.

### Model history as many small immutable records

Last write wins is per record. If two devices both change the same record offline, one change is lost. Design data so that this never matters:

- History is a list of immutable records with unique ids: one record per puzzle attempt, per finished ladder game, per rating change, per training day. Use `collection.add(data)` (it calls `newId()`). Merging two devices is then a plain union and nothing is lost.
- Never keep a running total, a counter or a list inside one record that several devices update. Store the events and compute the total when reading.
- Ratings are stored as deltas (see below), so the rating is the sum of all events from all devices.
- Mutable state that is naturally "latest wins" (an SRS card's schedule, a lesson's progress, a settings group) can be one record per item. Keep those records small and specific, so a conflict only touches one item.

## API

Import from `@/lib/storage` (or the specific module). All functions are async unless noted.

Typed collections are the usual entry point:

```ts
import { defineCollection, COLLECTIONS, nowIso } from "@/lib/storage";

type PuzzleAttempt = { puzzleId: string; solved: boolean; ms: number; at: string };
export const puzzleAttempts = defineCollection<PuzzleAttempt>(COLLECTIONS.puzzleAttempts);

await puzzleAttempts.add({ puzzleId: "00sHx", solved: true, ms: 8400, at: nowIso() });
const all = await puzzleAttempts.list();          // StoredRecord<PuzzleAttempt>[]
await puzzleAttempts.put("fixed-id", data);       // create or replace by id
await puzzleAttempts.get("fixed-id");             // undefined when missing or deleted
await puzzleAttempts.remove("fixed-id");          // tombstone
const stop = puzzleAttempts.subscribe((change) => {}); // returns unsubscribe
```

The same operations as plain functions:

- `getRecord<T>(collection, id)`
- `putRecord<T>(collection, id, data)`
- `putRecords<T>(collection, [{ id, data }])` writes a batch in one transaction
- `deleteRecord(collection, id)`
- `listRecords<T>(collection, { includeDeleted? })`
- `listAllRecords()` every record of every collection, tombstones included
- `putMany(records, origin?)` merges complete records from elsewhere with the merge rule and returns counts; sync and import use it
- `subscribeRecords(listener, collection?)` change events `{ collection, ids, origin }` where origin is `local`, `sync`, `import` or `erase`. Events also reach other tabs through a BroadcastChannel.

React hooks re-render on any change, including sync, import and other tabs:

```tsx
import { useRecords, useRecord } from "@/lib/storage";

const { records, loading, error } = useRecords(puzzleAttempts); // or useRecords("puzzleAttempts")
const { data, record, loading } = useRecord(srsCards, cardId);
```

Helpers: `newId()` (UUID, works on plain http too), `nowIso()`, `getDeviceId()`, `mergeRecordSets(a, b)`, `compareVersions(a, b)`.

In tests, `import "fake-indexeddb/auto"` and call `resetStorageForTests()` from `@/lib/storage/testing` in `beforeEach`. `createMemoryStorage()` from the same file stands in for `localStorage` in node tests.

## Reserved collections

These names are reserved in `COLLECTIONS` for the feature agents:

- `ratingEvents`: play and puzzle rating changes, one immutable record per change, data `RatingEvent` from `@/lib/rating`.
- `ladderGames`: one record per finished ladder game (result, bot, date, link to the saved game uid if any).
- `puzzleAttempts`: one record per puzzle attempt.
- `srsCards`: one record per spaced repetition card, id derived from the card content, latest wins. Repertoire cards have `kind: "repertoire"` and the id `repertoire:<move id>`.
- `repertoire`: one mutable record per prepared move, id `side:positionKey:uci`, latest wins (`src/lib/repertoire`, `docs/REPERTOIRE.md`).
- `lessonProgress`: two kinds of record, told apart by `data.kind`. Completions (`kind: "lesson"` or `"recall"`) are immutable, one per finished lesson run or recall quiz, added with `add()`; see `docs/LESSON_SCHEMA.md`. Resume records (`kind: "position"`, `LessonPosition` in `src/lib/lessons/learnPlan.ts`) are mutable, one per lesson with id `position:<lessonId>`, written by `saveLessonPosition` after each step so "Continue" reopens the lesson where it stopped; latest wins under the merge rule, so two devices resume at the most recent step either reached. Every reader of the collection filters by kind.
- `activity`: one record per training day for the streak, id is the local date `YYYY-MM-DD`, data `{ v: 1, date, kinds }` built by `mergeActivityDay` in `src/lib/puzzles/attempts.ts`. Each feature adds its kind once a day: `puzzles`, `lessons`, `play`, `repertoire`, and `review` (a finished game review, `src/sections/analysis/reviewActivity.ts`). If two devices write the same day, latest wins and one kind may drop, but the day itself still counts for the streak.
- `settings`: synced user settings, one record per settings group. Two groups exist, both mirrored from localStorage by `src/sections/settings/syncedSettings.ts` (started by `AppServices`): `accounts` (`{ v: 1, kind: "accounts", chesscom, lichess }`, the owner's usernames, which tell every feature which side is "me") and `appearance` (`{ v: 1, kind: "appearance", values }`, the raw localStorage values of theme, board colours, piece set, board hue and notation). localStorage stays the working copy the app reads synchronously. A record this browser has not seen yet (import, sync, another tab) is applied to localStorage; the first time a browser meets a group it merges instead (the record wins where both have a value), so a name set before the first sync survives. A local change is written back (Settings saves, the appearance page, export, and when the tab is hidden). A browser with nothing set never writes a record, so a fresh device cannot erase names synced by others; clearing every name after sharing them writes an explicit empty record. The GitHub token, the sync configuration and the chess.com import status never go into a settings record.

- `playSession`: the Play game in progress, one mutable record with id `current` (`PlaySession` in `src/sections/play/session.ts`), written after every move so a reload or another device resumes it. Latest wins under the merge rule; when the game ends the record is deleted (a tombstone), so a finished game is not resumed elsewhere. The finished game itself goes to the games store, `ladderGames` and `ratingEvents`.

`games` is also reserved: it is the change channel for saved games and is not a record collection.

### Conventions

- Collection names are camelCase, start with a letter, and match `^[a-zA-Z][a-zA-Z0-9_-]{0,63}$`.
- Ids are strings. Use `newId()` for history records. Use natural ids (lesson id, date, card key) only for "one record per thing" data.
- `data` must be plain JSON. Store times as ISO strings. Keep records small (a few hundred bytes is typical).
- Never edit a history record after writing it. To correct one, add a new record.
- Version the data shape inside `data` if it may change (for example `v: 1`) and read old shapes gracefully: old records come back from other devices and export files.

## Ratings

`@/lib/rating` is pure and tested. It implements Glicko-2 (Glickman's paper, tau 0.5, defaults 1500 / 350 / 0.06, deviation kept between 30 and 350).

- `rateGame(player, opponent, score)` and `updateRating(player, results)` do one Glicko-2 update. Scores are 1, 0.5 or 0. A puzzle counts as a game against the puzzle's rating.
- `foldRatings(events, kind)` gives a rating as the defaults plus the sum of every event's delta, with games count, last time and a provisional flag. Neither app rating reads this way any more: both are replays (`replayRatings` in `src/lib/rating/replay.ts`, see "Play rating" and "Puzzle rating").
- `ratingSeries(events, kind)` gives `{ at, rating, deviation }` points for charts.
- `createRatingEvent(current, { kind, opponent, score, at?, source?, ref? })` returns the immutable `event` to store and the `after` rating to show. The deviation grows with the time since the last result (rating period of 7 days by default).
- `ratingEvents` is a ready typed collection.

```ts
import { ratingEvents } from "@/lib/rating";
import { puzzleRating, puzzleRatingEvent } from "@/lib/puzzles";

const current = puzzleRating(await ratingEvents.list()); // the replay
const { event, after } = puzzleRatingEvent(current, puzzle, solved, at);
await ratingEvents.add(event);
```

Events recorded offline on two devices merge as a union of records. Both app ratings replay the stored results rather than summing deltas, so the merged rating is exactly what a single device would have computed playing those results in time order.

### Play rating

The play rating does not sum deltas: `replayPlayRating` (`src/lib/bots/playRating.ts`) takes the start from the `play-seed` record and scores every stored play result (opponent, score, time) again, oldest first, ties by record id: start deviation 200 (150 from chess.com rapid, or the seed's own if lower), at most 40 points per game, provisional above 110. Stored events are never rewritten; their `before` and `delta` stay as the recording device saw them. The rating is a pure function of the set of records, so two devices converge exactly, and earlier games were re-scored when these rules came in (2026-12-17). Read the play rating only through `playRating`, `replayPlayRating` or `usePlayRating`, never `foldRatings(events, "play")`.

### Puzzle rating

`src/lib/puzzles/rating.ts`: starts at 1000 with deviation 200 and volatility 0.045, one puzzle moves it at most 32 points (`maxRatingChange` option of `createRatingEvent`), the deviation never drops below 56 (`PUZZLE_MIN_DEVIATION`; the play rating keeps Glicko's 30), and it is shown as provisional ("1150?") while the deviation is above 110. Puzzles count as opponents at their Lichess rating with deviation 80. Early puzzles move the rating by up to 32 points; once settled (deviation at the floor of 56, reached after roughly 60 to 70 puzzles; after about 25 it is near 70 and a puzzle moves 10 to 20 points), a puzzle at the owner's own level moves it about 8.7 points either way. At Glicko's usual volatility 0.06 the deviation would settle near 61 by itself (about 10.5 points a puzzle), and with a floor of 30 under summed deltas it once stuck at 30 (about 2 points), which is why both values are the puzzle rating's own.

When the linked chess.com account has a tactics rating (`summary.tactics`) and the owner has fewer than 10 rated puzzles, `seedPuzzleRating` (`src/sections/puzzles/seed.ts`, called by the chess.com sync) writes one `ratingEvents` record with id `puzzle-seed`, source `seed`: rating 75% of the way from the lowest to the highest tactics rating (highest minus 100 if only that is known), deviation 150. The seed is not counted as a rated puzzle. Puzzle attempts and retry cards never store rating 0: the owner's own mistakes have no rating, so the field is absent; old records with 0 are read as unrated.

The puzzle rating is a replay, not a sum of stored deltas (since 2026-12-17). `replayPuzzleRating` starts from the `puzzle-seed` record (its rating, deviation 150) or, without one, from 1000 / 200, then scores every stored puzzle result (puzzle rating, deviation 80, score, time) again with Glicko-2 under the rules above, oldest first, ties by record id. Results that cannot be rated (no puzzle rating, an old rating of 0, no valid score) are left out entirely. Stored records are never rewritten; their `before` and `delta` stay as the recording device saw them and are never read. The rating is a pure function of the set of records, so two devices converge exactly, and results recorded under earlier rules (start deviation 350) are re-scored. Summing those old deltas on the 200 base had pushed the deviation under the floor, so it clamped to 30 and each puzzle moved the rating about 2 points. Every reader goes through the replay: `puzzleRating` and `usePuzzleProgress` (rating panel, chip, the "?" flag, the training target "near N"), `puzzleRatingHistory` (sparkline), `puzzleRatingChangeSince` (the 30-day change on Home), and `recordPuzzleResult`, which builds each new event from the replayed rating with `puzzleRatingEvent`. Never read the puzzle rating with `foldRatings(events, "puzzle")`.

## Saved games

Saved games stay in the original Chesskit IndexedDB database `games`, now version 2, through `src/lib/storage/games.ts`. `useGameDatabase()` keeps its API (`addGame` with an optional PGN that keeps variations, `setGameEval`, `getGame`, `deleteGame`, `games`, `isReady`, `gameFromUrl`) and uses one shared connection.

- Every game has a `uid` (UUID, stable across devices) and `updatedAt`. Rows saved before version 2 get them lazily the first time the database opens.
- The local numeric `id` still drives `?gameId=` links but never leaves the browser.
- The evaluation has its own `evalUpdatedAt`; the game and the evaluation are merged separately, so a copy without an evaluation never erases a local one.
- Deleting a game keeps a tombstone (`deleted: true`, empty PGN) so the delete syncs. The tombstone keeps only the game's source `url` (from the game, its PGN `Link` header, or a Lichess game URL in its `Site` header) and `chessComUuid`, so the chess.com import never brings back a deleted game however it was first saved.
- Adding a game is idempotent per site game: `findStoredGame` (`src/sections/loadGame/duplicates.ts`, used by Add game and Save) matches a PGN against saved games and tombstones by `identityKeys` (`src/lib/chesscom/mapGame.ts`): the chess.com uuid and game id, and the 8-character Lichess game id (case-sensitive) from the game's `url` or `site` or the PGN's `Site` or `Link` header (`lichessGameIdFromUrl` in `src/lib/lichess/gameId.ts`). Picking the same Lichess game twice saves it once. A PGN with no site link never matches. `listGames()` and the hook skip tombstones.
- Functions: `listGames`, `getGameById`, `getGameByUid`, `addGame`, `setGameEval`, `setGamePgn` (the analysis board saves variations and comments into an existing game), `deleteGame`, `mergeGames`, `subscribeGames`, `toPortableGame`.

## Export and import

Settings, Data has Export and Import.

The export file is JSON:

```json
{
  "format": "chess.daro-export",
  "schemaVersion": 1,
  "exportedAt": "2026-12-15T10:00:00.000Z",
  "deviceId": "…",
  "records": [ /* every record of every collection, tombstones included */ ],
  "games": [ /* every saved game without its local id, with evaluations */ ]
}
```

Import merges with the merge rule; it never overwrites newer local data and never deletes anything that the file does not delete. The user sees a summary such as "Added 3 records and 1 game. Updated 2 records." Files with a higher `schemaVersion` are refused with a clear message. The export never contains localStorage itself, so it never contains the GitHub token; the usernames and appearance choices travel as `settings` records (Export reconciles them first, Import applies them right after). API: `buildExport`, `serialiseExport`, `parseExport`, `importExport`, `describeImport`.

## GitHub sync

Opt-in and off by default. The owner creates a fine-grained personal access token limited to one repository with Contents read and write, and enters owner, repository, branch (default `main`), folder (default `open-chess`) and the token in Settings. The token and settings are stored only in this browser (`localStorage` key `chessdaro-sync-config`); they are never exported, synced or logged, and Disconnect removes them.

### Repository layout

Inside the folder:

- `records/<collection>.json`: every record of one collection, one record per line, sorted by id: `{"format":"chess.daro-records","schemaVersion":1,"collection":"…","records":[…]}`.
- `games/<uid>.json`: one saved game: `{"format":"chess.daro-game","schemaVersion":1,"game":{…}}` with PGN and metadata always, and the engine evaluation only when "Also sync engine evaluations" is on.

The branch is created from the default branch if missing, and the folder appears with the first write. An empty repository works: the first write creates the branch. The layout and file formats do not depend on how files are committed, so devices on older versions read them unchanged.

### How a sync runs

`runSync(remote, local, state, options)` in `src/lib/sync/engine.ts` is a pure function over two interfaces, `SyncRemote` (list, read, and `commit(changes, message)` that writes a batch of files in one commit) and `SyncLocal` (list and apply records and games). A run has two phases.

Prepare, per file and in parallel:

1. If the remote sha and the local content are what the last run saw, skip it (no request).
2. Otherwise read the remote file, merge it with local data, apply remote wins locally through `putMany` and `mergeGames`.
3. If the merged content differs from the remote, queue a write that carries the sha that was read (null for a new file).

Commit: every queued write goes to the remote in as few commits as possible, one for most runs, with the message `Sync <n> files from device <id>`. Batches are split at 300 files or about 3 MB of content per commit (`maxFilesPerCommit`, `maxBytesPerCommit`), committed one after another. A commit is all or nothing. If any of its files changed on the remote since it was read, nothing is written and the remote names the stale files: those are read and merged again and the rest are carried over unchanged into the next commit. A file that stays stale after 4 attempts is reported and retried next run. Because the merge rule is deterministic, commutative and idempotent, re-reading and re-merging always ends in the same state whatever the order of devices.

One file failing (unreadable content) does not stop the others; a commit that fails for another non-fatal reason (server error) reports each of its files, and all of them are retried next time. Bad token, missing repository, missing permission, rate limit and offline stop the run with a clear message. Local data is never deleted and a remote file is never written without first reading and merging it. The engine never deletes remote files: deletes are tombstones, written like any other change.

The GitHub client (`src/lib/sync/github.ts`) calls the REST API with `fetch`: `Accept: application/vnd.github+json`, `X-GitHub-Api-Version: 2022-11-28`, `Authorization: Bearer <token>`, UTF-8 safe base64.

- Reads: the branch ref, its commit, then Git trees (walking down to the folder, then one recursive listing; for a truncated tree, the Contents API on `records/` and `games/`). Files are read with the Contents API, and through the blob API when over 1 MB.
- Writes use the Git Data API, which a fine-grained token with Contents read and write may use. One commit: read the branch ref and its commit; check that every change's sha still matches the file at that head (skipped when the head is the one this client last listed or committed); create one tree with `base_tree` set to the head's tree, text files up to 512 KB inline as `content` and bigger ones uploaded first with `POST /git/blobs`; create one commit with the head as parent; move the branch with `PATCH /git/refs/heads/<branch>` and `force: false`. If the branch moved in between, GitHub refuses the update (not a fast forward); the client reads the new head, checks the shas again and rebuilds the commit on it, up to 5 times, then reports a conflict. New file shas are the git blob shas computed locally (SHA-1 of `blob <size>\0<bytes>`), which is what GitHub stores for inline content.
- An empty repository has no branch, and GitHub refuses the Git Data API there, so the first file goes through the Contents API (`PUT /contents/...`, which creates the branch) and the rest of the batch follows in one Git Data commit. `list()` on an empty repository returns no files.
- Commits run one at a time through a queue. A 403 or 429 rate limit that says how long to wait (`retry-after`, or `x-ratelimit-reset` with no requests left) is waited out and retried twice when the wait is at most a minute; a longer one stops the run as "rate limited".

A whole import of 1,000 games is about four commits of a few requests each, instead of 1,000 Contents API commits that would run into GitHub's limits on content creation.

Safety rules the layers enforce: collection names must match `^[a-zA-Z][a-zA-Z0-9_-]{0,63}$` and game uids `^[A-Za-z0-9_-]{1,80}$`, because both become file names in the repository; records and games that break this are counted as invalid on import and sync. A device that does not sync evaluations keeps the evaluation already present in a remote game file instead of stripping it. Records without a `deviceId` (older exports) are accepted with an empty one.

The service (`src/lib/sync/service.ts`, started by `AppServices`) pulls and merges on app start when online, pushes about 8 seconds after local changes, syncs again when the browser comes back online or the tab becomes visible after 5 minutes, and offers `syncNow()` for the Sync now button. Status (`off`, `idle`, `syncing`, `ok`, `error`, `offline`, last sync time and message) is available through `subscribeSyncStatus` and `appStatusAtom`.

## App status for the layout

`src/sections/appServices/states.ts` exports `appStatusAtom` (`{ online, offlineReady, sync }`) and `describeAppStatus(status)` for a one-line footer such as "Online, synced 5 min ago". `<AppServices />` keeps it up to date, asks for persistent storage once, registers the service worker in production builds and starts sync. It renders nothing and never throws.

## Offline

`npm run build` runs `scripts/generate-sw.mjs` as `postbuild`. It lists `out/`, precaches route HTML, JS, CSS, fonts, classification icons, the photographs (after the first visit), the featured piece sets and Stockfish 18 Lite, and writes `out/sw.js` from `scripts/sw-template.js`. The cache name carries a hash of the precached files, so each build replaces old files; engine files live in their own cache and files no longer shipped are removed on activation. Navigations are network first with a short timeout and fall back to the cached route HTML (`/play` maps to `play.html`). Static files are cache first; other engines, piece sets and data chunks are cached on first use. Other origins (api.github.com, lichess.org, chess.com) and non-GET requests are never touched. Registration happens only in production and respects the base path.

## Checklist for a new collection

1. Pick a name and add it to `COLLECTIONS` in `src/lib/storage/collections.ts` and to the reserved list above.
2. Define the data type and a typed handle with `defineCollection<T>(name)` in your feature's `lib` folder.
3. Decide the shape: immutable history records with `add()`, or one small record per item with `put(id, …)`. No shared counters.
4. Read with `useRecords` or `useRecord` in components, or `list()` in logic. Compute totals from records.
5. Write pure functions over `StoredRecord<T>[]` for anything derived and test them with vitest, including a merge of two devices' records with `mergeRecordSets`.
6. Nothing else: export, import and sync pick the collection up automatically.
