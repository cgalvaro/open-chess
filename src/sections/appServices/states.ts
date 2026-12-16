import { atom } from "jotai";
import type { SyncStatus } from "@/lib/sync/service";
import type { ChessComSyncStatus } from "./chessComPolicy";

export interface AppStatus {
  /** Browser connectivity. */
  online: boolean;
  /** True once the service worker is active: the app works offline. */
  offlineReady: boolean;
  /** GitHub sync status ("off" unless the user set it up in Settings). */
  sync: SyncStatus;
  /** Automatic chess.com import ("off" until a username is saved in Settings). */
  chessCom: ChessComSyncStatus;
}

/**
 * App-wide status kept up to date by <AppServices />. Read it with
 * useAtomValue(appStatusAtom), for example in the layout footer.
 */
export const appStatusAtom = atom<AppStatus>({
  online: true,
  offlineReady: false,
  sync: { phase: "off" },
  chessCom: { phase: "off" },
});

/** One short line for a footer, for example "Offline, synced 5 min ago". */
export const describeAppStatus = (s: AppStatus, now = Date.now()): string => {
  const parts = [s.online ? "Online" : "Offline"];
  if (s.sync.phase === "syncing") parts.push("syncing");
  else if (s.sync.phase === "error") parts.push("sync error");
  else if (s.sync.phase !== "off" && s.sync.lastSyncAt) {
    parts.push(`synced ${formatAgo(s.sync.lastSyncAt, now)}`);
  }
  return parts.join(", ");
};

export const formatAgo = (iso: string, now = Date.now()): string => {
  const t = Date.parse(iso);
  if (Number.isNaN(t)) return "never";
  const s = Math.max(0, Math.round((now - t) / 1000));
  if (s < 45) return "just now";
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} h ago`;
  const d = Math.round(h / 24);
  return d === 1 ? "yesterday" : `${d} days ago`;
};
