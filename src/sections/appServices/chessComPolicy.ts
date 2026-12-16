/*
 * When and how the automatic chess.com import runs. Pure, so the rules are
 * tested without a browser: how long to wait, what to say when it fails.
 */
import type { ChessComErrorCode } from "@/lib/chesscom";

export type ChessComPhase =
  | "off"
  | "idle"
  | "syncing"
  | "ok"
  | "error"
  | "offline";

export interface ChessComRatings {
  rapid?: number;
  blitz?: number;
  daily?: number;
  bullet?: number;
}

export interface ChessComSyncStatus {
  phase: ChessComPhase;
  username?: string;
  /** Last run that finished without an error (ISO). */
  lastSyncAt?: string;
  /** Games added by that run. */
  lastAdded?: number;
  /** Games added since this page opened, for "3 new games" notices. */
  addedThisSession?: number;
  message?: string;
  errorCode?: ChessComErrorCode | "unknown";
  ratings?: ChessComRatings;
  ratingsAt?: string;
}

const MINUTE = 60_000;

/** Wait before the next automatic try after `failures` failures in a row. */
export const backoffMs = (
  failures: number,
  code?: ChessComSyncStatus["errorCode"]
): number => {
  if (failures <= 0) return 0;
  // A wrong or unknown username will not fix itself: ask rarely.
  if (code === "invalid-username" || code === "not-found")
    return 6 * 60 * MINUTE;
  const base = code === "rate-limited" ? 10 * MINUTE : 2 * MINUTE;
  return Math.min(60 * MINUTE, base * 2 ** (failures - 1));
};

/** After a good run: the least time before an automatic one on tab focus. */
export const FOCUS_INTERVAL_MS = 30 * MINUTE;

/** After a good run: the least time before an automatic one on start or reconnect. */
export const START_INTERVAL_MS = 3 * 60 * MINUTE;

export type SyncTrigger = "start" | "focus" | "online";

export interface DueInput {
  trigger: SyncTrigger;
  now: number;
  enabled: boolean;
  online: boolean;
  /** Time of the last good run, ms. */
  lastSyncAt?: number;
  /** Time of the last attempt, good or not, ms. */
  lastAttemptAt?: number;
  failures: number;
  errorCode?: ChessComSyncStatus["errorCode"];
}

/** Whether an automatic run should go ahead now. Manual runs skip this. */
export const shouldAutoSync = (i: DueInput): boolean => {
  if (!i.enabled || !i.online) return false;
  if (i.failures > 0 && i.lastAttemptAt !== undefined) {
    return i.now - i.lastAttemptAt >= backoffMs(i.failures, i.errorCode);
  }
  if (i.trigger === "focus" && i.lastSyncAt !== undefined) {
    return i.now - i.lastSyncAt >= FOCUS_INTERVAL_MS;
  }
  // On start and when back online, skip a run that happened a short while ago.
  if (i.lastSyncAt !== undefined)
    return i.now - i.lastSyncAt >= START_INTERVAL_MS;
  return true;
};

/** A plain sentence for each failure. Never a stack or a status code alone. */
export const describeChessComError = (
  error: unknown
): { code: NonNullable<ChessComSyncStatus["errorCode"]>; message: string } => {
  const status = (error as { status?: unknown } | undefined)?.status;
  if (status === 403) {
    return {
      code: "rate-limited",
      message:
        "chess.com is blocking requests from this connection for now. The app will try again later.",
    };
  }
  const code =
    error && typeof error === "object" && "code" in error
      ? ((error as { code: ChessComErrorCode }).code ?? "unknown")
      : "unknown";
  switch (code) {
    case "invalid-username":
      return {
        code,
        message: "That does not look like a chess.com username.",
      };
    case "not-found":
      return {
        code,
        message:
          "chess.com has no player with this username. Check the spelling.",
      };
    case "rate-limited":
      return {
        code,
        message:
          "chess.com asked us to slow down. The app will try again later.",
      };
    case "network":
      return {
        code,
        message: "Could not reach chess.com. The app will try again later.",
      };
    case "invalid-response":
    case "http":
      return {
        code,
        message:
          "chess.com did not answer properly. The app will try again later.",
      };
    default:
      return {
        code: "unknown",
        message: "The chess.com import failed. The app will try again later.",
      };
  }
};

const ago = (iso: string, now: number): string => {
  const t = Date.parse(iso);
  if (Number.isNaN(t)) return "a while ago";
  const m = Math.max(0, Math.round((now - t) / 60_000));
  if (m < 1) return "just now";
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} h ago`;
  const d = Math.round(h / 24);
  return d === 1 ? "yesterday" : `${d} days ago`;
};

/** Short line for the sidebar footer, or undefined when nothing is linked. */
export const describeChessComStatus = (
  s: ChessComSyncStatus,
  now = Date.now()
): string | undefined => {
  switch (s.phase) {
    case "off":
      return undefined;
    case "syncing":
      return "Syncing chess.com";
    case "error":
      return "chess.com sync failed";
    case "offline":
      return s.lastSyncAt
        ? `chess.com, ${ago(s.lastSyncAt, now)}`
        : "chess.com waits for a connection";
    default:
      return s.lastSyncAt
        ? `chess.com, ${ago(s.lastSyncAt, now)}`
        : "chess.com linked";
  }
};

/** "3 new games", "No new games", for the Settings line after a run. */
export const addedWords = (added: number | undefined): string =>
  added === undefined
    ? ""
    : added === 0
      ? "No new games"
      : `${added} new game${added === 1 ? "" : "s"}`;
