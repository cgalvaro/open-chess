import { getMeta, setMeta, deleteMeta } from "@/lib/storage/db";
import { getDeviceId } from "@/lib/storage/deviceId";
import { subscribeRecords } from "@/lib/storage/events";
import { listGames, mergeGames, toPortableGame } from "@/lib/storage/games";
import { listAllRecords, putMany } from "@/lib/storage/records";
import {
  clearSyncConfig,
  isSyncConfigured,
  loadSyncConfig,
  SyncConfig,
  syncTargetKey,
} from "./config";
import { emptySyncState, runSync, SyncLocal, SyncState } from "./engine";
import { GitHubRemote } from "./github";
import { describeSyncError, SyncError, SyncErrorKind } from "./remote";

export type SyncPhase = "off" | "idle" | "syncing" | "ok" | "error" | "offline";

export interface SyncStatus {
  phase: SyncPhase;
  /** Last fully or partly successful sync (ISO). */
  lastSyncAt?: string;
  /** Human-readable status line. */
  message?: string;
  errorKind?: SyncErrorKind;
  pulled?: number;
  pushed?: number;
}

const STATUS_KEY = "chessdaro-sync-status";
const STATE_META_KEY = "github-sync-state";

const storageLocal: SyncLocal = {
  listRecords: listAllRecords,
  applyRecords: async (records) => {
    await putMany(records, "sync");
  },
  listGames: async () =>
    (await listGames({ includeDeleted: true })).map((g) =>
      toPortableGame(g, { includeEval: true })
    ),
  applyGames: async (games) => {
    await mergeGames(games, "sync");
  },
};

const readStoredStatus = (): Pick<SyncStatus, "lastSyncAt"> => {
  try {
    const raw = localStorage.getItem(STATUS_KEY);
    return raw ? (JSON.parse(raw) as Pick<SyncStatus, "lastSyncAt">) : {};
  } catch {
    return {};
  }
};

const isOffline = () =>
  typeof navigator !== "undefined" && navigator.onLine === false;

let status: SyncStatus | null = null;
const listeners = new Set<(s: SyncStatus) => void>();

const initialStatus = (): SyncStatus => {
  const config = loadSyncConfig();
  const stored = readStoredStatus();
  if (!isSyncConfigured(config)) return { phase: "off" };
  if (isOffline()) {
    return {
      phase: "offline",
      lastSyncAt: stored.lastSyncAt,
      message: "Offline. Changes will sync when you are back online.",
    };
  }
  return { phase: "idle", lastSyncAt: stored.lastSyncAt };
};

export const getSyncStatus = (): SyncStatus => {
  if (!status) status = initialStatus();
  return status;
};

const setStatus = (next: SyncStatus) => {
  status = next;
  if (next.lastSyncAt) {
    try {
      localStorage.setItem(
        STATUS_KEY,
        JSON.stringify({ lastSyncAt: next.lastSyncAt })
      );
    } catch {
      // Not important.
    }
  }
  for (const l of [...listeners]) l(next);
};

export const subscribeSyncStatus = (listener: (s: SyncStatus) => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

/** Re-reads the configuration (after Settings changed it) and updates the status. */
export const refreshSyncStatus = () => {
  status = null;
  setStatus(getSyncStatus());
};

const loadState = async (config: SyncConfig): Promise<SyncState> => {
  const saved = await getMeta<{ target: string; state: SyncState }>(
    STATE_META_KEY
  );
  return saved && saved.target === syncTargetKey(config)
    ? saved.state
    : emptySyncState();
};

const saveState = (config: SyncConfig, state: SyncState) =>
  setMeta(STATE_META_KEY, { target: syncTargetKey(config), state });

export const createRemote = (config: SyncConfig) =>
  new GitHubRemote({
    owner: config.owner,
    repo: config.repo,
    branch: config.branch,
    folder: config.folder,
    token: config.token,
  });

let running: Promise<SyncStatus> | null = null;
let rerun = false;

const doSync = async (): Promise<SyncStatus> => {
  const config = loadSyncConfig();
  const last = getSyncStatus().lastSyncAt;
  if (!isSyncConfigured(config)) {
    setStatus({ phase: "off" });
    return getSyncStatus();
  }
  if (isOffline()) {
    setStatus({
      phase: "offline",
      lastSyncAt: last,
      message: "Offline. Changes will sync when you are back online.",
    });
    return getSyncStatus();
  }
  setStatus({
    phase: "syncing",
    lastSyncAt: last,
    message: "Syncing with GitHub…",
  });
  try {
    const previous = await loadState(config);
    const result = await runSync(createRemote(config), storageLocal, previous, {
      includeEvals: config.includeEvals,
      deviceLabel: `device ${getDeviceId().slice(0, 8)}`,
    });
    await saveState(config, result.state);
    const now = new Date().toISOString();
    if (result.errors.length) {
      setStatus({
        phase: "error",
        lastSyncAt: now,
        pulled: result.pulled,
        pushed: result.pushed,
        errorKind: "server",
        message: `Synced, but ${result.errors.length} file${result.errors.length === 1 ? "" : "s"} failed and will be retried: ${result.errors[0].message}`,
      });
    } else {
      setStatus({
        phase: "ok",
        lastSyncAt: now,
        pulled: result.pulled,
        pushed: result.pushed,
        message: "Up to date.",
      });
    }
  } catch (error) {
    const kind = error instanceof SyncError ? error.kind : "unknown";
    setStatus({
      phase: kind === "offline" ? "offline" : "error",
      lastSyncAt: last,
      errorKind: kind,
      message: describeSyncError(error),
    });
  }
  return getSyncStatus();
};

/**
 * Runs one sync now. Concurrent calls share the running sync and queue one
 * more run, so a change made during a sync is not missed. Never throws.
 */
export const syncNow = (): Promise<SyncStatus> => {
  if (running) {
    rerun = true;
    return running;
  }
  running = (async () => {
    let s = await doSync();
    while (rerun) {
      rerun = false;
      s = await doSync();
    }
    return s;
  })().finally(() => {
    running = null;
  });
  return running;
};

let timer: ReturnType<typeof setTimeout> | null = null;

/** Debounced sync, for example after local changes. */
export const scheduleSync = (delayMs = 8000) => {
  if (!isSyncConfigured(loadSyncConfig())) return;
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => {
    timer = null;
    void syncNow();
  }, delayMs);
};

/**
 * Starts automatic sync: on start when online, after local changes
 * (debounced), when the browser comes back online and when the tab becomes
 * visible again after a while. Returns a stop function.
 */
export const startAutoSync = (): (() => void) => {
  const unsubscribe = subscribeRecords((change) => {
    if (change.origin === "local" || change.origin === "import") scheduleSync();
  });
  const onOnline = () => {
    refreshSyncStatus();
    scheduleSync(1500);
  };
  const onOffline = () => {
    if (isSyncConfigured(loadSyncConfig())) {
      setStatus({
        ...getSyncStatus(),
        phase: "offline",
        message: "Offline. Changes will sync when you are back online.",
      });
    }
  };
  const onVisible = () => {
    if (document.visibilityState !== "visible") return;
    const last = Date.parse(getSyncStatus().lastSyncAt ?? "") || 0;
    if (Date.now() - last > 5 * 60_000) scheduleSync(1000);
  };
  window.addEventListener("online", onOnline);
  window.addEventListener("offline", onOffline);
  document.addEventListener("visibilitychange", onVisible);
  scheduleSync(1500);
  return () => {
    unsubscribe();
    window.removeEventListener("online", onOnline);
    window.removeEventListener("offline", onOffline);
    document.removeEventListener("visibilitychange", onVisible);
    if (timer) clearTimeout(timer);
    timer = null;
  };
};

/** Checks the settings without writing anything. Resolves to a message; rejects with SyncError. */
export const testSyncConnection = (config: SyncConfig) =>
  createRemote(config).testConnection();

/** Forgets the token and the sync settings. Local data is kept. */
export const disconnectSync = async () => {
  clearSyncConfig();
  try {
    localStorage.removeItem(STATUS_KEY);
  } catch {
    // Ignore.
  }
  try {
    await deleteMeta(STATE_META_KEY);
  } catch {
    // Ignore: the state is keyed by target anyway.
  }
  refreshSyncStatus();
};
