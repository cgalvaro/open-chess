import {
  compareGameVersions,
  mergeGameVersions,
  PortableGame,
} from "@/lib/storage/games";
import { compareVersions, mergeRecordSets } from "@/lib/storage/merge";
import { StoredRecord } from "@/lib/storage/types";
import { hashString } from "./encoding";
import {
  collectionFromPath,
  gamePath,
  parseGameFile,
  parseRecordsFile,
  recordsPath,
  serialiseGameFile,
  serialiseRecordsFile,
  uidFromPath,
} from "./layout";
import {
  describeSyncError,
  isFatalSyncError,
  SyncError,
  SyncRemote,
} from "./remote";

/** Local side of the sync, implemented over the storage layer (see service.ts). */
export interface SyncLocal {
  /** Every record, tombstones included. */
  listRecords(): Promise<StoredRecord[]>;
  /** Merges records that came from the remote (never blind overwrite). */
  applyRecords(records: StoredRecord[]): Promise<void>;
  /** Every saved game with its evaluation, tombstones included. */
  listGames(): Promise<PortableGame[]>;
  applyGames(games: PortableGame[]): Promise<void>;
}

/** What the engine remembers between runs: per file, the last sha and content hash seen. */
export interface SyncState {
  files: Record<string, { sha: string; hash: string }>;
}

export const emptySyncState = (): SyncState => ({ files: {} });

export interface SyncOptions {
  /** Include engine evaluations in game files. */
  includeEvals: boolean;
  /** Short label used in commit messages. */
  deviceLabel?: string;
  /** Attempts per file when the remote changed underneath (sha conflict). */
  maxAttempts?: number;
  /** Most files written in one commit. */
  maxFilesPerCommit?: number;
  /** Rough cap on the characters written in one commit. */
  maxBytesPerCommit?: number;
  /** Parallel file operations. */
  concurrency?: number;
}

export interface SyncFileError {
  path: string;
  message: string;
}

export interface SyncResult {
  state: SyncState;
  /** Local records or games changed by remote data. */
  pulled: number;
  /** Files written to the remote. */
  pushed: number;
  /** Files that failed; they are retried on the next run. */
  errors: SyncFileError[];
}

interface FileJob<T> {
  path: string;
  local: T[];
  parse(content: string): T[];
  merge(local: T[], remote: T[]): T[];
  /**
   * `remote` is what the remote file held when it was read (empty when it was
   * not read), so a job can keep content it does not produce itself.
   */
  serialise(items: T[], remote?: T[]): string;
  /** Items in `merged` that are newer than the local ones; returns how many were applied. */
  applyIncoming(merged: T[], local: T[]): Promise<number>;
}

const timeOf = (iso?: string) => (iso ? Date.parse(iso) || 0 : 0);

/** True when `a` carries a newer game part or a newer evaluation than `b`. */
const isNewerGame = (a: PortableGame, b: PortableGame) =>
  compareGameVersions(a, b) > 0 ||
  (!!a.eval && !a.deleted && timeOf(a.evalUpdatedAt) > timeOf(b.evalUpdatedAt));

/** Defaults that keep one commit request a reasonable size. */
export const MAX_FILES_PER_COMMIT = 300;
export const MAX_BYTES_PER_COMMIT = 3_000_000;

/** Splits writes into commits of at most `maxFiles` files and about `maxBytes` characters. */
export const chunkWrites = <T extends { content: string }>(
  writes: T[],
  maxFiles: number,
  maxBytes: number
): T[][] => {
  const chunks: T[][] = [];
  let current: T[] = [];
  let bytes = 0;
  for (const w of writes) {
    if (
      current.length &&
      (current.length >= maxFiles || bytes + w.content.length > maxBytes)
    ) {
      chunks.push(current);
      current = [];
      bytes = 0;
    }
    current.push(w);
    bytes += w.content.length;
  }
  if (current.length) chunks.push(current);
  return chunks;
};

const runPool = async <T>(
  items: T[],
  concurrency: number,
  worker: (item: T) => Promise<void>
) => {
  let next = 0;
  const runners = Array.from(
    { length: Math.max(1, Math.min(concurrency, items.length)) },
    async () => {
      while (next < items.length) {
        const item = items[next++];
        await worker(item);
      }
    }
  );
  await Promise.all(runners);
};

/**
 * One full sync: pull, merge, apply locally, push. Pure with respect to its
 * inputs: all I/O goes through `remote` and `local`. Never deletes local data;
 * deletes travel as tombstones. Remote data is never overwritten without
 * first reading and merging it, and every write carries the sha it replaces,
 * so a concurrent change on another device causes a re-read, merge and retry.
 * All the writes of a run go to the remote as a few batched commits (one for
 * most runs) instead of one commit per file.
 */
export const runSync = async (
  remote: SyncRemote,
  local: SyncLocal,
  previous: SyncState,
  options: SyncOptions
): Promise<SyncResult> => {
  const maxAttempts = options.maxAttempts ?? 4;
  const concurrency = options.concurrency ?? 4;
  const maxFiles = options.maxFilesPerCommit ?? MAX_FILES_PER_COMMIT;
  const maxBytes = options.maxBytesPerCommit ?? MAX_BYTES_PER_COMMIT;
  const state: SyncState = { files: { ...previous.files } };
  const result: SyncResult = { state, pulled: 0, pushed: 0, errors: [] };
  const label = options.deviceLabel ? ` from ${options.deviceLabel}` : "";

  const listing = await remote.list();
  const [localRecords, localGames] = await Promise.all([
    local.listRecords(),
    local.listGames(),
  ]);

  // Records, one file per collection.
  const byCollection = new Map<string, StoredRecord[]>();
  for (const r of localRecords) {
    byCollection.set(r.collection, [
      ...(byCollection.get(r.collection) ?? []),
      r,
    ]);
  }
  for (const path of listing.keys()) {
    const collection = collectionFromPath(path);
    if (collection && !byCollection.has(collection))
      byCollection.set(collection, []);
  }

  const recordJobs: FileJob<StoredRecord>[] = [...byCollection].map(
    ([collection, records]) => ({
      path: recordsPath(collection),
      local: records,
      parse: (content) => parseRecordsFile(collection, content),
      merge: (a, b) => mergeRecordSets(a, b),
      serialise: (items) => serialiseRecordsFile(collection, items),
      applyIncoming: async (merged, localItems) => {
        const localByKey = new Map(localItems.map((r) => [r.id, r]));
        const incoming = merged.filter((r) => {
          const l = localByKey.get(r.id);
          return !l || compareVersions(r, l) > 0;
        });
        if (incoming.length) await local.applyRecords(incoming);
        return incoming.length;
      },
    })
  );

  // Games, one file per game.
  const gamesByUid = new Map(localGames.map((g) => [g.uid, g]));
  const uids = new Set(gamesByUid.keys());
  for (const path of listing.keys()) {
    const uid = uidFromPath(path);
    if (uid) uids.add(uid);
  }
  const gameJobs: FileJob<PortableGame>[] = [...uids].map((uid) => {
    const localGame = gamesByUid.get(uid);
    return {
      path: gamePath(uid),
      local: localGame ? [localGame] : [],
      parse: (content) => [parseGameFile(uid, content)],
      merge: (a, b) => {
        const all = [...a, ...b];
        return all.length
          ? [all.reduce((x, y) => mergeGameVersions(x, y))]
          : [];
      },
      // A device that does not sync evaluations must not strip the ones
      // another device already put in the remote file.
      serialise: (items, remote = []) =>
        items.length
          ? serialiseGameFile(
              items[0],
              options.includeEvals || remote.some((g) => !!g.eval)
            )
          : "",
      applyIncoming: async (merged, localItems) => {
        const before = localItems[0];
        const after = merged[0];
        if (!after || (before && !isNewerGame(after, before))) return 0;
        await local.applyGames([after]);
        return 1;
      },
    };
  });

  interface PendingWrite {
    job: FileJob<unknown>;
    path: string;
    content: string;
    /** Sha the merge was based on; null when the file did not exist. */
    sha: string | null;
    /** Hash remembered after the write (see below). */
    localForm: string;
  }

  /**
   * Reads (when needed) and merges one file, applies remote wins locally and
   * returns the write it needs, or null when the remote is already right.
   */
  const prepareFile = async <T>(
    job: FileJob<T>,
    forceRead: boolean
  ): Promise<PendingWrite | null> => {
    const localItems = job.local;
    const knownSha = forceRead ? null : (listing.get(job.path) ?? null);
    const remembered = state.files[job.path];
    const localHash = hashString(job.serialise(localItems));

    // Nothing changed on either side since the last run.
    if (
      !forceRead &&
      knownSha &&
      remembered?.sha === knownSha &&
      remembered.hash === localHash
    ) {
      return null;
    }
    if (!knownSha && !forceRead && localItems.length === 0) return null;

    let remoteItems: T[] = [];
    let remoteHash: string | null = null;
    let sha: string | null = null;
    if (knownSha || forceRead) {
      const file = await remote.read(job.path);
      if (file) {
        sha = file.sha;
        remoteItems = job.parse(file.content);
        remoteHash = hashString(file.content);
      }
    }

    const merged = job.merge(localItems, remoteItems);
    const applied = await job.applyIncoming(merged, localItems);
    result.pulled += applied;
    job.local = merged;

    const content = job.serialise(merged, remoteItems);
    // The remembered hash is the one the pre-read check computes, which
    // does not know about the remote file.
    const localForm = hashString(job.serialise(merged));
    if (sha && hashString(content) === remoteHash) {
      state.files[job.path] = { sha, hash: localForm };
      return null;
    }
    if (merged.length === 0) return null;
    return {
      job: job as FileJob<unknown>,
      path: job.path,
      content,
      sha,
      localForm,
    };
  };

  const jobs = [...recordJobs, ...gameJobs] as FileJob<unknown>[];
  const attempts = new Map<string, number>();
  let todo = jobs.map((job) => ({ job, forceRead: false }));
  let carried: PendingWrite[] = [];

  // Each round prepares the files still to do, then commits every pending
  // write in as few commits as possible. A commit that finds stale shas
  // writes nothing; its stale files are read and merged again next round and
  // the others are carried over unchanged.
  while (todo.length || carried.length) {
    const writes = carried;
    carried = [];
    let fatal: unknown = null;
    await runPool(todo, concurrency, async ({ job, forceRead }) => {
      if (fatal) return;
      try {
        const write = await prepareFile(job, forceRead);
        if (write) writes.push(write);
      } catch (error) {
        if (isFatalSyncError(error)) {
          fatal = fatal ?? error;
          return;
        }
        result.errors.push({
          path: job.path,
          message: describeSyncError(error),
        });
      }
    });
    if (fatal) throw fatal;
    todo = [];

    writes.sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0));
    for (const chunk of chunkWrites(writes, maxFiles, maxBytes)) {
      const n = chunk.length;
      try {
        const shas = await remote.commit(
          chunk.map(({ path, content, sha }) => ({ path, content, sha })),
          `Sync ${n} file${n === 1 ? "" : "s"}${label}`
        );
        for (const w of chunk) {
          const sha = shas.get(w.path);
          if (sha) state.files[w.path] = { sha, hash: w.localForm };
          result.pushed++;
        }
      } catch (error) {
        if (isFatalSyncError(error)) throw error;
        if (error instanceof SyncError && error.kind === "conflict") {
          const stale = new Set(error.paths ?? chunk.map((w) => w.path));
          for (const w of chunk) {
            if (!stale.has(w.path)) {
              carried.push(w);
              continue;
            }
            const n = (attempts.get(w.path) ?? 1) + 1;
            attempts.set(w.path, n);
            if (n > maxAttempts) {
              result.errors.push({
                path: w.path,
                message: `${w.path} kept changing on the remote; will retry later.`,
              });
            } else {
              todo.push({ job: w.job, forceRead: true });
            }
          }
          continue;
        }
        const message = describeSyncError(error);
        for (const w of chunk) result.errors.push({ path: w.path, message });
      }
    }
  }
  return result;
};
