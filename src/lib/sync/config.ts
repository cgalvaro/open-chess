/**
 * GitHub sync settings. They live in this browser's localStorage only: the
 * token is never exported, synced or logged.
 */
export interface SyncConfig {
  enabled: boolean;
  owner: string;
  repo: string;
  branch: string;
  folder: string;
  token: string;
  /** Also sync engine evaluations of saved games (large, can be recomputed). */
  includeEvals: boolean;
}

export const SYNC_CONFIG_KEY = "chessdaro-sync-config";

export const DEFAULT_SYNC_CONFIG: SyncConfig = {
  enabled: false,
  owner: "",
  repo: "",
  branch: "main",
  folder: "open-chess",
  token: "",
  includeEvals: false,
};

const storage = (): Storage | null => {
  try {
    return typeof localStorage !== "undefined" ? localStorage : null;
  } catch {
    return null;
  }
};

export const loadSyncConfig = (): SyncConfig => {
  const raw = storage()?.getItem(SYNC_CONFIG_KEY);
  if (!raw) return { ...DEFAULT_SYNC_CONFIG };
  try {
    const parsed = JSON.parse(raw) as Partial<SyncConfig>;
    return {
      ...DEFAULT_SYNC_CONFIG,
      ...parsed,
      enabled: parsed.enabled === true,
      includeEvals: parsed.includeEvals === true,
    };
  } catch {
    return { ...DEFAULT_SYNC_CONFIG };
  }
};

export const saveSyncConfig = (config: SyncConfig) => {
  storage()?.setItem(SYNC_CONFIG_KEY, JSON.stringify(config));
};

export const clearSyncConfig = () => {
  storage()?.removeItem(SYNC_CONFIG_KEY);
};

export const isSyncConfigured = (c: SyncConfig) =>
  c.enabled && !!c.owner && !!c.repo && !!c.token;

/** Identifies the remote target, so state from another repository is not reused. */
export const syncTargetKey = (c: SyncConfig) =>
  [c.owner, c.repo, c.branch, c.folder]
    .map((s) => s.trim().toLowerCase())
    .join("/");
