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
   * Creates (sha null) or updates (sha of the version being replaced) a file
   * and returns the new sha. Throws SyncError "conflict" when the sha is stale.
   */
  write(
    path: string,
    content: string,
    sha: string | null,
    message: string
  ): Promise<string>;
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

  constructor(kind: SyncErrorKind, message: string, status?: number) {
    super(message);
    this.name = "SyncError";
    this.kind = kind;
    this.status = status;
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
