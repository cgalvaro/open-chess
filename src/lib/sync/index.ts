// GitHub sync. Opt-in, off by default. See docs/STORAGE.md.
export type { SyncConfig } from "./config";
export {
  DEFAULT_SYNC_CONFIG,
  loadSyncConfig,
  saveSyncConfig,
  isSyncConfigured,
} from "./config";
export type { SyncStatus, SyncPhase } from "./service";
export {
  syncNow,
  scheduleSync,
  startAutoSync,
  getSyncStatus,
  subscribeSyncStatus,
  refreshSyncStatus,
  testSyncConnection,
  disconnectSync,
} from "./service";
export { runSync, emptySyncState } from "./engine";
export type { SyncLocal, SyncState, SyncResult, SyncOptions } from "./engine";
export type { RemoteChange, SyncRemote, SyncErrorKind } from "./remote";
export { SyncError, describeSyncError } from "./remote";
export { GitHubRemote } from "./github";
