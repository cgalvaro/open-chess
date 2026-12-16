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
 */
export const runSync = async (
  remote: SyncRemote,
  local: SyncLocal,
  previous: SyncState,
  options: SyncOptions
): Promise<SyncResult> => {
  const maxAttempts = options.maxAttempts ?? 4;
  const concurrency = options.concurrency ?? 4;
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

  const syncFile = async <T>(job: FileJob<T>) => {
    let localItems = job.local;
    let knownSha: string | null = listing.get(job.path) ?? null;
    let forceRead = false;

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      const remembered = state.files[job.path];
      const localContent = job.serialise(localItems);
      const localHash = hashString(localContent);

      // Nothing changed on either side since the last run.
      if (
        !forceRead &&
        knownSha &&
        remembered?.sha === knownSha &&
        remembered.hash === localHash
      ) {
        return;
      }
      if (!knownSha && !forceRead && localItems.length === 0) return;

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
      localItems = merged;

      const content = job.serialise(merged, remoteItems);
      const hash = hashString(content);
      // The remembered hash is the one the pre-read check computes, which
      // does not know about the remote file.
      const localForm = hashString(job.serialise(merged));
      if (sha && hash === remoteHash) {
        state.files[job.path] = { sha, hash: localForm };
        return;
      }
      if (merged.length === 0) return;

      try {
        const newSha = await remote.write(
          job.path,
          content,
          sha,
          `Sync ${job.path}${label}`
        );
        state.files[job.path] = { sha: newSha, hash: localForm };
        result.pushed++;
        return;
      } catch (error) {
        if (error instanceof SyncError && error.kind === "conflict") {
          forceRead = true;
          knownSha = null;
          continue;
        }
        throw error;
      }
    }
    throw new SyncError(
      "conflict",
      `${job.path} kept changing on the remote; will retry later.`
    );
  };

  const jobs = [...recordJobs, ...gameJobs] as FileJob<unknown>[];

  let fatal: unknown = null;
  await runPool(jobs, concurrency, async (job) => {
    if (fatal) return;
    try {
      await syncFile(job);
    } catch (error) {
      if (isFatalSyncError(error)) {
        fatal = fatal ?? error;
        return;
      }
      result.errors.push({ path: job.path, message: describeSyncError(error) });
    }
  });
  if (fatal) throw fatal;
  return result;
};
