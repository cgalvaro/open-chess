# chess.com account link

The app can pull the owner's latest chess.com games on its own, and the GitHub repository can archive them on a schedule. Both use the public chess.com API, which needs no key. Games are stored with a stable id, so the same game imported by the app, by the manual dialog or by the scheduled workflow is one record.

## In the app

The username is entered in Settings and read from the accounts store (`getAccountUsername("chesscom")` in `src/sections/settings/accountsStore.ts`). It is never hardcoded.

Settings, Accounts, shows the username field (a plain name or a pasted profile link such as `https://www.chess.com/member/<name>`) and, once a name is linked:

- Sync now: the newest games. The first automatic run reads the newest 100 games; later runs the last 14 days. After the first run the status says older games can be imported with "Import full history".
- Import full history: `importFullChessComHistory()` in `src/sections/appServices/chessComSync.ts` runs `syncChessComGames` with no `sinceDays` and `limit: 1000`, reading monthly archives one request at a time. It shares the run slot of Sync now (only one import at a time, and the button is disabled while another runs or when offline), shows the "Importing" state, offers Cancel (nothing is saved from a cancelled run), and ends with "Added N games, M already saved." Failures show a plain sentence for each `ChessComError` code. Games already saved or deleted are skipped, so it is safe to repeat.

Library, `src/lib/chesscom` (import from `@/lib/chesscom`):

- `syncChessComGames({ username, sinceDays?, limit?, fetch?, signal?, store? })` reads the newest monthly archives, one request at a time, and stores the games that are new. It returns `{ added, addedUids, skippedExisting, skippedDeleted, skippedVariant, fetched, monthsFetched, username }`. Default limit is 100 games, at most 1000.
- `getChessComAccountSummary({ username })` reads `/stats` and returns `{ ratings, best, record, suggestedPlayRating, suggestedFrom }`. Ratings are per time class (`rapid`, `blitz`, `daily`, `bullet`). The suggestion is rapid first, then blitz, daily and bullet, and is undefined without rated games. Use it to seed the starting play rating.
- `mapChessComGame(raw, owner)`, `importChessComGames(games, store?)`, `fetchRecentGames(options)` and `chessComUid(raw)` are the building blocks.
- Errors are `ChessComError` with a `code`: `invalid-username`, `not-found`, `rate-limited`, `http`, `network`, `invalid-response`.

Network code takes an injectable `fetch` (and `sleep`), so tests run offline. No custom headers are sent from the browser, so no CORS preflight is needed. A 429 or 5xx answer is retried with backoff and `Retry-After` is honoured. The app only contacts chess.com when the owner has entered a username and a sync is started by the user or by the app's own opt-in setting.

### What is stored

Each game is a normal saved game (PGN, white, black, result, date, time control) with the uid `chesscom-<uuid>` and `updatedAt` set to the end time, plus:

- `source: "chesscom"`, `url`, `chessComUuid`, `timeClass`, `rated`, `endTime`, `eco`, `ecoUrl`
- `ownerColor` (`white` or `black`), `ownerResult` (`win`, `loss` or `draw`), `ownerRating`, `opponentRating`
- `accuracies` and `ownerAccuracy` when chess.com reports them

Only standard chess is kept. Variants such as Chess960 and games without a PGN are skipped. Daily games are kept and get a time control such as `2d`.

### Duplicates and deletes

A game counts as already stored when its uid, chess.com uuid or game URL matches a saved game. The PGN `Link` header is also checked, so games saved earlier by the manual import dialog are not added again. The dialog should save with `uid: chessComUid(game)` from now on.

A deleted game leaves a tombstone with the same uid. The importer never brings it back. A game that was deleted before it got a chess.com uid cannot be recognised after deletion, because the tombstone has no data.

## Scheduled archive in GitHub

`.github/workflows/sync-chesscom.yml` runs `scripts/fetch-chesscom.mjs` every 6 hours (minute 37) and on manual dispatch. The script is dependency-free and needs Node 20.

To turn it on:

1. In the repository, open Settings, Secrets and variables, Actions, Variables.
2. Create the variable `CHESSCOM_USERNAME` with the chess.com username. Without it the workflow does nothing.
3. Optional variables: `CHESSCOM_SYNC_BRANCH` (default `main`) and `CHESSCOM_SYNC_FOLDER` (default `progress`). Keep them equal to the branch and folder in the app's GitHub sync settings.
4. Optional: run the workflow once by hand (Actions, Sync chess.com games, Run workflow) with `months` set to a larger number, for example 12, to backfill older games. The scheduled runs read the 2 newest months.

Where the files land: `<folder>/games/<uid>.json` on the target branch, in the format described under "GitHub sync" in `docs/STORAGE.md`. If the branch does not exist it is created from the default branch. The workflow commits only when there are new files, with the message "Archive N new chess.com game(s)", and pushes with its own `GITHUB_TOKEN` (permission `contents: write`).

How it meets the app's sync:

- The script creates a file only when it does not exist. Edits, evaluations and tombstones written by the app are never overwritten, and a game deleted in the app is not recreated.
- On the next sync the app sees the new files and merges them like any other game.
- If the app pushes at the same moment, the workflow's push is rejected. It then resets to the remote branch, runs the script again (it skips files that now exist) and pushes again, up to 5 attempts. Runs of the workflow never overlap.
- Commits made with `GITHUB_TOKEN` do not start other workflows.

Limits to know:

- Scheduled workflows run only from the default branch, so the workflow file must be merged there. The target branch can be another one: the workflow copies `scripts/fetch-chesscom.mjs` from the default branch before switching, so the target branch does not need the script.
- An account with no games yet has no archive list on chess.com; the run then ends with "Nothing to do" instead of failing. A username that does not exist still fails the run, so a typo shows up.
- On private repositories the runs use Actions minutes. Each run takes under a minute. On public repositories GitHub disables scheduled workflows after 60 days without repository activity; re-enable the workflow in the Actions tab if it stops.
- The script reads the newest months only, so games older than that need a manual backfill run.
- It does not use ETags: it reads two small monthly files per run, which is well within the API's limits.

Run it locally:

    CHESSCOM_USERNAME=<name> SYNC_ROOT=/tmp/out node scripts/fetch-chesscom.mjs

Other settings: `SYNC_FOLDER`, `CHESSCOM_MONTHS`, `CHESSCOM_MAX_GAMES`. `scripts/fetch-chesscom.mjs` repeats the mapping of `src/lib/chesscom/mapGame.ts` because it cannot import TypeScript; a test checks that both produce identical records and files.

## Privacy

Games on chess.com are public data. The archive branch is as private as the repository: on a private repository only people with access can read the games, and on a public one anyone can. The username is stored in the browser and, for the workflow, as a repository variable, which is visible to people with access to the repository settings. No token or secret is needed or stored.
