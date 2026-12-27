/*
 * Settings that travel with the progress data: the owner's chess.com and
 * Lichess usernames, and the appearance choices (mode, board colours, piece
 * set, notation, sound volume). The app reads them synchronously from localStorage, so
 * localStorage stays the working copy; this module mirrors each group into
 * one record of the "settings" collection, so export, import and GitHub sync
 * carry it (docs/STORAGE.md).
 *
 * - A record that arrives from elsewhere (import, sync, another tab) and that
 *   this browser has not seen yet is applied to localStorage. The first time
 *   a browser meets a group's record, it merges instead (the record wins
 *   where both have a value, local values fill the gaps), so a browser that
 *   set a name before its first sync does not lose it.
 * - Otherwise a local change is written to the record when it differs.
 * - A browser that has nothing set never writes a record, so a fresh device
 *   cannot erase the names other devices synced. Clearing every name on a
 *   browser that already shared a record writes an explicit empty record.
 *
 * The GitHub token, the sync configuration and the chess.com import status
 * never go into a settings record.
 */
import { SOUND_VOLUME_KEY } from "@/lib/sounds";
import { COLLECTIONS, defineCollection, StoredRecord } from "@/lib/storage";
import { DARK_MODE_STORAGE_KEY } from "@/theme/themeMode";
import { NOTATION_STORAGE_KEY } from "@/theme/notation";
import { BOARD_COLORS_STORAGE_KEY } from "@/theme/boardAppearance";
import {
  AccountSite,
  getAccountUsername,
  notifyAccountsChanged,
  setLocalAccountUsername,
} from "./accountsStore";

export const settingsRecords = defineCollection<unknown>(COLLECTIONS.settings);

export const ACCOUNTS_SETTINGS_ID = "accounts";
export const APPEARANCE_SETTINGS_ID = "appearance";

/** localStorage keys of the appearance group, stored as raw strings. */
export const APPEARANCE_KEYS = [
  DARK_MODE_STORAGE_KEY,
  BOARD_COLORS_STORAGE_KEY,
  "pieceSet",
  "boardHue",
  NOTATION_STORAGE_KEY,
  SOUND_VOLUME_KEY,
] as const;

/** Remembers which version of each record this browser already applied or wrote. */
const SEEN_KEY = "chessdaro-settings-seen";

export interface AccountsSettings {
  v: 1;
  kind: "accounts";
  chesscom: string | null;
  lichess: string | null;
}

export interface AppearanceSettings {
  v: 1;
  kind: "appearance";
  /** Raw localStorage values by key, only for keys that are set. */
  values: Record<string, string>;
}

interface Group<T> {
  id: string;
  /** The local state, or undefined when nothing was ever chosen. */
  read(): T | undefined;
  parse(data: unknown): T | undefined;
  apply(data: T): void;
  /** Combines a record met for the first time with the local state. */
  merge(remote: T, local: T): T;
  /** The state that clears the group, when clearing should travel. */
  empty?: T;
}

const SITES: AccountSite[] = ["chesscom", "lichess"];

const cleanName = (v: unknown): string | null =>
  typeof v === "string" && v.trim() ? v.trim() : null;

export const accountsGroup: Group<AccountsSettings> = {
  id: ACCOUNTS_SETTINGS_ID,
  read() {
    const chesscom = cleanName(getAccountUsername("chesscom"));
    const lichess = cleanName(getAccountUsername("lichess"));
    if (!chesscom && !lichess) return undefined;
    return { v: 1, kind: "accounts", chesscom, lichess };
  },
  parse(data) {
    const d = data as Partial<AccountsSettings> | null;
    if (!d || d.kind !== "accounts") return undefined;
    return {
      v: 1,
      kind: "accounts",
      chesscom: cleanName(d.chesscom),
      lichess: cleanName(d.lichess),
    };
  },
  apply(data) {
    let changed = false;
    for (const site of SITES) {
      const want = data[site];
      const have = cleanName(getAccountUsername(site));
      if ((want ?? "").toLowerCase() === (have ?? "").toLowerCase()) continue;
      setLocalAccountUsername(site, want ?? "");
      changed = true;
    }
    if (changed) notifyAccountsChanged();
  },
  merge(remote, local) {
    return {
      v: 1,
      kind: "accounts",
      chesscom: remote.chesscom ?? local.chesscom,
      lichess: remote.lichess ?? local.lichess,
    };
  },
  empty: { v: 1, kind: "accounts", chesscom: null, lichess: null },
};

const storage = (): Storage | null => {
  try {
    return typeof localStorage !== "undefined" ? localStorage : null;
  } catch {
    return null;
  }
};

export const appearanceGroup: Group<AppearanceSettings> = {
  id: APPEARANCE_SETTINGS_ID,
  read() {
    const s = storage();
    if (!s) return undefined;
    const values: Record<string, string> = {};
    for (const key of APPEARANCE_KEYS) {
      const raw = s.getItem(key);
      if (raw !== null) values[key] = raw;
    }
    return Object.keys(values).length
      ? { v: 1, kind: "appearance", values }
      : undefined;
  },
  parse(data) {
    const d = data as Partial<AppearanceSettings> | null;
    if (!d || d.kind !== "appearance" || !d.values) return undefined;
    const values: Record<string, string> = {};
    for (const key of APPEARANCE_KEYS) {
      const raw = (d.values as Record<string, unknown>)[key];
      if (typeof raw === "string") values[key] = raw;
    }
    return { v: 1, kind: "appearance", values };
  },
  apply(data) {
    const s = storage();
    if (!s) return;
    for (const [key, value] of Object.entries(data.values)) {
      const old = s.getItem(key);
      if (old === value) continue;
      s.setItem(key, value);
      // Same-tab listeners (jotai atoms, the theme) only hear storage events,
      // so tell them as another tab would.
      if (typeof window !== "undefined" && typeof StorageEvent === "function") {
        try {
          window.dispatchEvent(
            new StorageEvent("storage", {
              key,
              oldValue: old,
              newValue: value,
              storageArea: s,
            })
          );
        } catch {
          // Applied on the next load instead.
        }
      }
    }
  },
  merge(remote, local) {
    const values: Record<string, string> = {};
    for (const key of APPEARANCE_KEYS) {
      const value = remote.values[key] ?? local.values[key];
      if (value !== undefined) values[key] = value;
    }
    return { v: 1, kind: "appearance", values };
  },
};

const GROUPS: Group<unknown>[] = [
  accountsGroup as Group<unknown>,
  appearanceGroup as Group<unknown>,
];

const readSeen = (): Record<string, string> => {
  try {
    const raw = storage()?.getItem(SEEN_KEY);
    const parsed = raw ? (JSON.parse(raw) as unknown) : {};
    return parsed && typeof parsed === "object"
      ? (parsed as Record<string, string>)
      : {};
  } catch {
    return {};
  }
};

const markSeen = (id: string, record: StoredRecord<unknown> | undefined) => {
  if (!record) return;
  try {
    storage()?.setItem(
      SEEN_KEY,
      JSON.stringify({ ...readSeen(), [id]: record.updatedAt })
    );
  } catch {
    // Ignore: the record is applied again next time, which is harmless.
  }
};

const same = (a: unknown, b: unknown) =>
  JSON.stringify(a) === JSON.stringify(b);

/**
 * Brings one group in line: applies a record this browser has not seen, or
 * writes the local state when it changed. Returns what it did.
 */
export const reconcileGroup = async <T>(
  group: Group<T>
): Promise<"applied" | "written" | "unchanged"> => {
  const record = await settingsRecords.get(group.id);
  const remote = record ? group.parse(record.data) : undefined;
  const seen = readSeen()[group.id];

  if (record && remote && seen !== record.updatedAt) {
    const local = group.read();
    // First contact: keep what this browser set where the record is silent.
    const next =
      seen === undefined && local ? group.merge(remote, local) : remote;
    group.apply(next);
    if (same(next, remote)) {
      markSeen(group.id, record);
      return "applied";
    }
    markSeen(group.id, await settingsRecords.put(group.id, next));
    return "written";
  }

  let local = group.read();
  if (!local) {
    // Everything was cleared here after this browser shared the group: say so.
    const cleared =
      record && remote && seen === record.updatedAt && group.empty;
    if (!cleared || same(group.empty, remote)) {
      if (record) markSeen(group.id, record);
      return "unchanged";
    }
    local = group.empty;
  }
  if (remote && same(local, remote)) {
    if (record) markSeen(group.id, record);
    return "unchanged";
  }
  const written = await settingsRecords.put(group.id, local as T);
  markSeen(group.id, written);
  return "written";
};

let queue: Promise<unknown> = Promise.resolve();

/** Reconciles every group, one run at a time. Never throws. */
export const reconcileSettings = (): Promise<void> => {
  const run = queue.then(async () => {
    for (const group of GROUPS) {
      try {
        await reconcileGroup(group);
      } catch (error) {
        console.error(`Settings group ${group.id} could not sync`, error);
      }
    }
  });
  queue = run.catch(() => undefined);
  return run.catch(() => undefined);
};

let pushTimer: ReturnType<typeof setTimeout> | undefined;

/** Call after a local settings change; writes the record shortly after. */
export const scheduleSettingsPush = (delayMs = 600) => {
  if (pushTimer) clearTimeout(pushTimer);
  pushTimer = setTimeout(() => {
    pushTimer = undefined;
    void reconcileSettings();
  }, delayMs);
};

/**
 * Starts the mirror: reconciles now, whenever a settings record arrives
 * (import, sync, another tab) and when the tab is hidden. Returns a stop
 * function.
 */
export const startSettingsMirror = (): (() => void) => {
  void reconcileSettings();
  const stopRecords = settingsRecords.subscribe((change) => {
    if (change.origin !== "local") void reconcileSettings();
  });
  const onHide = () => {
    if (document.visibilityState === "hidden") void reconcileSettings();
  };
  document.addEventListener("visibilitychange", onHide);
  return () => {
    stopRecords();
    document.removeEventListener("visibilitychange", onHide);
    if (pushTimer) clearTimeout(pushTimer);
  };
};
