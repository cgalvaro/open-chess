/**
 * What the sync engine needs from a remote file store. Paths are relative to
 * the sync folder, for example "records/activity.json". The GitHub
 * implementation is in github.ts; tests use an in-memory fake.
 */
export interface SyncRemote {
  /** Every file under the folder: path to content sha. Empty when nothing exists yet. */
  list(): Promise<Map<string, string>>;
  /** Reads a file, or null when it does not exist. */
  read(path: string): Promise<{ content: string; sha: string } | null>;
  /**
   * Writes every change in one commit, all or nothing, and returns the new
   * sha of each path. Each change carries the sha of the version it replaces
   * (null to create the file). When any of them is stale, nothing is written
   * and SyncError "conflict" is thrown with `paths` naming the stale files
   * (no `paths` when the remote could not tell which).
   */
  commit(
    changes: RemoteChange[],
    message: string
  ): Promise<Map<string, string>>;
}

export interface RemoteChange {
  path: string;
  content: string;
  /** Sha of the version this replaces, null when the file must not exist yet. */
  sha: string | null;
}

export type SyncErrorKind =
  | "offline"
  | "auth"
  | "forbidden"
  | "not-found"
  | "rate-limited"
  | "conflict"
  | "invalid-config"
  | "server"
  | "unknown";

export class SyncError extends Error {
  readonly kind: SyncErrorKind;
  readonly status?: number;
  /** For "conflict": the files whose sha was stale, when known. */
  readonly paths?: string[];

  constructor(
    kind: SyncErrorKind,
    message: string,
    status?: number,
    paths?: string[]
  ) {
    super(message);
    this.name = "SyncError";
    this.kind = kind;
    this.status = status;
    this.paths = paths;
  }
}

/** Errors that stop the whole sync instead of one file. */
export const isFatalSyncError = (error: unknown) =>
  error instanceof SyncError &&
  [
    "offline",
    "auth",
    "forbidden",
    "not-found",
    "rate-limited",
    "invalid-config",
  ].includes(error.kind);

/** Human-readable message for any error thrown during sync. */
export const describeSyncError = (error: unknown): string => {
  if (error instanceof SyncError) return error.message;
  if (error instanceof Error && error.message) return error.message;
  return "Sync failed for an unknown reason.";
};
