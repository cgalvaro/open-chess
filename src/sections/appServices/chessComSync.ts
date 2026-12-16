/*
 * Automatic chess.com import. It runs only when the owner saved a chess.com
 * username in Settings (and has not turned the import off): on start, when the
 * tab comes back after a while, when the connection returns, and on "Sync now".
 * It never throws, does nothing offline and backs off after errors. The one
 * network host is api.chess.com.
 */
import { seedPuzzleRating } from "@/sections/puzzles/seed";
import {
  ChessComClientOptions,
  ChessComStore,
  getChessComAccountSummary,
  syncChessComGames,
} from "@/lib/chesscom";
import { isOnline, subscribeOnline } from "@/lib/offline";
import { getAccountUsername } from "@/sections/settings/accountsStore";
import {
  ChessComSyncStatus,
  addedWords,
  describeChessComError,
  shouldAutoSync,
  SyncTrigger,
} from "./chessComPolicy";

const STORE_KEY = "chessdaro-chesscom-sync";
export const AUTO_IMPORT_KEY = "chesscom-auto-import";

type Stored = Pick<
  ChessComSyncStatus,
  "lastSyncAt" | "lastAdded" | "ratings" | "ratingsAt" | "username"
> & {
  /** Last automatic or manual attempt, good or not (ms), so a reload does not retry at once. */
  lastAttemptAt?: number;
  failures?: number;
  errorCode?: ChessComSyncStatus["errorCode"];
};

const readStored = (): Stored => {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    return raw ? (JSON.parse(raw) as Stored) : {};
  } catch {
    return {};
  }
};

const writeStored = (s: ChessComSyncStatus) => {
  try {
    const stored: Stored = {
      lastSyncAt: s.lastSyncAt,
      lastAdded: s.lastAdded,
      ratings: s.ratings,
      ratingsAt: s.ratingsAt,
      username: s.username,
      lastAttemptAt,
      failures,
      errorCode: failures > 0 ? s.errorCode : undefined,
    };
    localStorage.setItem(STORE_KEY, JSON.stringify(stored));
  } catch {
    // Storage is full or blocked: the status just is not remembered.
  }
};

/** The import is on unless the owner switched it off in Settings. */
export const isAutoImportEnabled = (): boolean => {
  try {
    return localStorage.getItem(AUTO_IMPORT_KEY) !== "false";
  } catch {
    return true;
  }
};

export const setAutoImportEnabled = (on: boolean) => {
  try {
    localStorage.setItem(AUTO_IMPORT_KEY, on ? "true" : "false");
  } catch {
    // Ignore.
  }
  refreshChessComStatus();
};

const linkedUsername = () =>
  getAccountUsername("chesscom")?.trim() || undefined;

let status: ChessComSyncStatus | null = null;
const listeners = new Set<(s: ChessComSyncStatus) => void>();
let failures = 0;
let lastAttemptAt: number | undefined;
let addedThisSession = 0;
let hydrated = false;

/** Restores the attempt time and failure count of an earlier page load. */
const hydrateAttempts = (username: string) => {
  if (hydrated) return;
  hydrated = true;
  const stored = readStored();
  if (stored.username?.toLowerCase() !== username.toLowerCase()) return;
  lastAttemptAt = stored.lastAttemptAt;
  failures = stored.failures ?? 0;
};

const initialStatus = (): ChessComSyncStatus => {
  const username = linkedUsername();
  if (!username) return { phase: "off" };
  const stored = readStored();
  // Old numbers belong to the account they were read for.
  const mine = stored.username?.toLowerCase() === username.toLowerCase();
  return {
    phase: !isAutoImportEnabled() ? "off" : isOnline() ? "idle" : "offline",
    username,
    ...(mine
      ? {
          lastSyncAt: stored.lastSyncAt,
          lastAdded: stored.lastAdded,
          ratings: stored.ratings,
          ratingsAt: stored.ratingsAt,
          errorCode: stored.failures ? stored.errorCode : undefined,
        }
      : {}),
  };
};

export const getChessComStatus = (): ChessComSyncStatus => {
  if (!status) status = initialStatus();
  return status;
};

const setStatus = (next: ChessComSyncStatus) => {
  status = next;
  for (const l of [...listeners]) {
    try {
      l(next);
    } catch (error) {
      console.error("chess.com status listener failed", error);
    }
  }
};

export const subscribeChessComStatus = (
  listener: (s: ChessComSyncStatus) => void
) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

/** Re-reads the username and the switch after Settings changed them. */
export const refreshChessComStatus = () => {
  const previous = status;
  status = null;
  const next = getChessComStatus();
  if (previous?.username?.toLowerCase() !== next.username?.toLowerCase()) {
    failures = 0;
    lastAttemptAt = undefined;
    addedThisSession = 0;
    hydrated = false;
  }
  setStatus(next);
};

let running: Promise<ChessComSyncStatus> | null = null;

const run = async (manual: boolean): Promise<ChessComSyncStatus> => {
  const username = linkedUsername();
  if (!username || (!manual && !isAutoImportEnabled())) {
    refreshChessComStatus();
    return getChessComStatus();
  }
  const before = getChessComStatus();
  if (!isOnline()) {
    setStatus({ ...before, phase: "offline", username });
    return getChessComStatus();
  }
  lastAttemptAt = Date.now();
  writeStored({ ...before, username });
  setStatus({ ...before, phase: "syncing", username, message: undefined });

  try {
    // The first run reads the newest 100 games; later runs only two weeks.
    const first = !before.lastSyncAt;
    const result = await syncChessComGames({
      username,
      limit: 100,
      sinceDays: first ? undefined : 14,
    });
    failures = 0;
    addedThisSession += result.added;
    const older = first && result.fetched >= 100;
    let ratings = before.ratings;
    let ratingsAt = before.ratingsAt;
    try {
      const summary = await getChessComAccountSummary({ username });
      ratings = summary.ratings;
      ratingsAt = new Date().toISOString();
      try {
        await seedPuzzleRating(summary.tactics, username);
      } catch {
        // The seed is a nicety; the puzzle rating still starts at 1000.
      }
    } catch {
      // The games arrived; the ratings stay as they were.
    }
    const next: ChessComSyncStatus = {
      phase: "ok",
      username,
      lastSyncAt: new Date().toISOString(),
      lastAdded: result.added,
      addedThisSession,
      ratings,
      ratingsAt,
      ...(older
        ? {
            message: `${addedWords(result.added)}, the newest 100. Older games can be imported with Import full history.`,
          }
        : {}),
    };
    writeStored(next);
    setStatus(next);
  } catch (error) {
    failures += 1;
    const { code, message } = describeChessComError(error);
    writeStored({ ...before, username, errorCode: code });
    setStatus({
      ...before,
      phase: !isOnline() ? "offline" : "error",
      username,
      errorCode: code,
      message,
    });
  }
  return getChessComStatus();
};

/** Runs one import now. Concurrent calls share the run. Never throws. */
export const syncChessComNow = (manual = true): Promise<ChessComSyncStatus> => {
  if (running) return running;
  running = run(manual)
    .catch((error) => {
      console.error("chess.com sync failed", error);
      return getChessComStatus();
    })
    .finally(() => {
      running = null;
    });
  return running;
};

const maybeSync = (trigger: SyncTrigger) => {
  const s = getChessComStatus();
  if (s.username) hydrateAttempts(s.username);
  const ok = shouldAutoSync({
    trigger,
    now: Date.now(),
    enabled: !!linkedUsername() && isAutoImportEnabled(),
    online: isOnline(),
    lastSyncAt: s.lastSyncAt ? Date.parse(s.lastSyncAt) : undefined,
    lastAttemptAt,
    failures,
    errorCode: s.errorCode,
  });
  if (ok) void syncChessComNow(false);
};

/** Starts the automatic import. Returns a stop function. */
export const startChessComAutoSync = (): (() => void) => {
  refreshChessComStatus();
  const startTimer = window.setTimeout(() => maybeSync("start"), 2500);
  const onVisible = () => {
    if (document.visibilityState === "visible") maybeSync("focus");
  };
  const onStorage = (e: StorageEvent) => {
    if (
      e.key === null ||
      e.key === AUTO_IMPORT_KEY ||
      e.key.includes("chesscom")
    ) {
      refreshChessComStatus();
    }
  };
  document.addEventListener("visibilitychange", onVisible);
  window.addEventListener("storage", onStorage);
  const stopOnline = subscribeOnline((online) => {
    if (online) {
      refreshChessComStatus();
      window.setTimeout(() => maybeSync("online"), 1500);
    } else if (getChessComStatus().phase !== "off") {
      setStatus({ ...getChessComStatus(), phase: "offline" });
    }
  });
  return () => {
    window.clearTimeout(startTimer);
    document.removeEventListener("visibilitychange", onVisible);
    window.removeEventListener("storage", onStorage);
    stopOnline();
  };
};

/* ------------------------------------------------------------------ */
/* Full history                                                        */
/* ------------------------------------------------------------------ */

let fullController: AbortController | null = null;

export interface FullImportOptions {
  /** Test seams: the library's own fetch, sleep and store. */
  fetch?: ChessComClientOptions["fetch"];
  sleep?: ChessComClientOptions["sleep"];
  store?: ChessComStore;
}

const runFull = async (
  options: FullImportOptions
): Promise<ChessComSyncStatus> => {
  const username = linkedUsername();
  if (!username) {
    refreshChessComStatus();
    return getChessComStatus();
  }
  const before = getChessComStatus();
  if (!isOnline()) {
    setStatus({
      ...before,
      phase: "offline",
      username,
      message: "Offline. Import the full history when you are back online.",
    });
    return getChessComStatus();
  }
  const controller = new AbortController();
  fullController = controller;
  setStatus({
    ...before,
    phase: "syncing",
    username,
    message: "Reading your whole chess.com history, one month at a time.",
    errorCode: undefined,
  });
  try {
    const result = await syncChessComGames({
      ...options,
      username,
      limit: 1000,
      signal: controller.signal,
    });
    failures = 0;
    addedThisSession += result.added;
    const next: ChessComSyncStatus = {
      ...before,
      phase: "ok",
      username,
      lastSyncAt: new Date().toISOString(),
      lastAdded: result.added,
      addedThisSession,
      errorCode: undefined,
      message: `Added ${result.added} game${result.added === 1 ? "" : "s"}, ${result.skippedExisting} already saved.`,
    };
    writeStored(next);
    setStatus(next);
  } catch (error) {
    if (controller.signal.aborted) {
      setStatus({
        ...before,
        phase: isOnline() ? "idle" : "offline",
        username,
        message: "Import cancelled. Nothing was added.",
      });
    } else {
      const { code, message } = describeChessComError(error);
      setStatus({
        ...before,
        phase: !isOnline() ? "offline" : "error",
        username,
        errorCode: code,
        message,
      });
    }
  } finally {
    fullController = null;
  }
  return getChessComStatus();
};

/**
 * Imports the whole history (up to the library's 1000 games), newest first.
 * Shares the run slot with Sync now, so only one chess.com import runs at a
 * time. Never throws.
 */
export const importFullChessComHistory = (
  options: FullImportOptions = {}
): Promise<ChessComSyncStatus> => {
  if (running) return running;
  running = runFull(options)
    .catch((error) => {
      console.error("chess.com full import failed", error);
      return getChessComStatus();
    })
    .finally(() => {
      running = null;
    });
  return running;
};

/** Cancels a running full import. Nothing is saved from a cancelled run. */
export const cancelChessComImport = () => {
  fullController?.abort();
};

/** Whether the running import is the full-history one. */
export const isFullImportRunning = () => fullController !== null;
