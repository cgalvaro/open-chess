const PERSIST_ASKED_KEY = "chessdaro-persist-requested";

export type PersistenceStatus = "persisted" | "best-effort" | "unsupported";

const storageManager = (): StorageManager | undefined =>
  typeof navigator !== "undefined" && navigator.storage
    ? navigator.storage
    : undefined;

export const getPersistenceStatus = async (): Promise<PersistenceStatus> => {
  const sm = storageManager();
  if (!sm || typeof sm.persisted !== "function") return "unsupported";
  try {
    return (await sm.persisted()) ? "persisted" : "best-effort";
  } catch {
    return "unsupported";
  }
};

/**
 * Asks the browser to keep this site's data even under storage pressure.
 * Asks only once per browser unless `force` is set (the Settings button).
 */
export const requestPersistentStorage = async (
  force = false
): Promise<PersistenceStatus> => {
  const sm = storageManager();
  if (!sm || typeof sm.persist !== "function") return "unsupported";
  try {
    if (await sm.persisted()) return "persisted";
    if (!force) {
      if (localStorage.getItem(PERSIST_ASKED_KEY)) return "best-effort";
      localStorage.setItem(PERSIST_ASKED_KEY, new Date().toISOString());
    }
    return (await sm.persist()) ? "persisted" : "best-effort";
  } catch {
    return "unsupported";
  }
};

export interface StorageUsage {
  usageBytes: number;
  quotaBytes: number;
}

export const getStorageUsage = async (): Promise<StorageUsage | null> => {
  const sm = storageManager();
  if (!sm || typeof sm.estimate !== "function") return null;
  try {
    const { usage = 0, quota = 0 } = await sm.estimate();
    return { usageBytes: usage, quotaBytes: quota };
  } catch {
    return null;
  }
};

export const formatBytes = (bytes: number): string => {
  if (!Number.isFinite(bytes) || bytes < 0) return "unknown";
  if (bytes < 1024) return `${bytes} B`;
  const units = ["KB", "MB", "GB", "TB"];
  let value = bytes / 1024;
  let i = 0;
  while (value >= 1024 && i < units.length - 1) {
    value /= 1024;
    i++;
  }
  return `${value < 10 ? value.toFixed(1) : Math.round(value)} ${units[i]}`;
};
