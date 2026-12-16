/**
 * The chess.com and Lichess usernames of the owner. They reuse the keys the
 * game import dialogs already use ("chesscom-username", "lichess-username"),
 * which hold a JSON string of comma-separated recent names; the first name is
 * the owner's account. Features use isMyName() to know which side is "me" in
 * imported games.
 */
export const CHESS_COM_USERNAME_KEY = "chesscom-username";
export const LICHESS_USERNAME_KEY = "lichess-username";

export type AccountSite = "chesscom" | "lichess";

const keyFor = (site: AccountSite) =>
  site === "chesscom" ? CHESS_COM_USERNAME_KEY : LICHESS_USERNAME_KEY;

export const parseUsernameList = (raw: string | null): string[] => {
  if (!raw) return [];
  let value: unknown = raw;
  try {
    value = JSON.parse(raw);
  } catch {
    // Older values may be stored unquoted.
  }
  if (typeof value !== "string") return [];
  return value
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
};

/** Puts `name` first in the recent list (max 8) and returns the stored string. */
export const withPrimaryUsername = (list: string[], name: string): string => {
  const trimmed = name.trim();
  const rest = list.filter((u) => u.toLowerCase() !== trimmed.toLowerCase());
  return (trimmed ? [trimmed, ...rest] : rest).slice(0, 8).join(",");
};

export const getAccountUsername = (site: AccountSite): string | undefined => {
  try {
    return parseUsernameList(localStorage.getItem(keyFor(site)))[0];
  } catch {
    return undefined;
  }
};

/**
 * Accepts a plain username or a pasted profile link
 * (chess.com/member/<name>, chess.com/stats/live/rapid/<name>,
 * lichess.org/@/<name>) and returns the bare username.
 */
export const usernameFromInput = (input: string): string => {
  const raw = (input ?? "").trim();
  const link = raw.match(
    /^(?:https?:\/\/)?(?:www\.)?(?:chess\.com\/(?:member|stats\/[a-z]+(?:\/[a-z]+)?)|lichess\.org\/@)\/([^/?#\s]+)/i
  );
  const name = link ? link[1] : raw;
  return name.replace(/^@/, "").trim();
};

/** Sets the owner's name in this browser only, without telling anyone. */
export const setLocalAccountUsername = (site: AccountSite, input: string) => {
  const name = usernameFromInput(input);
  const list = parseUsernameList(localStorage.getItem(keyFor(site)));
  const next = name.trim()
    ? withPrimaryUsername(list, name)
    : list.slice(1).join(",");
  localStorage.setItem(keyFor(site), JSON.stringify(next));
};

const listeners = new Set<() => void>();

/** Listens for changes of the owner's usernames in this tab. */
export const subscribeAccounts = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

export const notifyAccountsChanged = () => {
  for (const l of [...listeners]) {
    try {
      l();
    } catch (error) {
      console.error("Accounts listener failed", error);
    }
  }
};

/**
 * Sets the owner's name and tells the listeners. Call scheduleSettingsPush()
 * from ./syncedSettings afterwards so the name also reaches the settings
 * record (export, import, sync).
 */
export const setAccountUsername = (site: AccountSite, name: string) => {
  setLocalAccountUsername(site, name);
  notifyAccountsChanged();
};

/** True when `playerName` is one of the owner's accounts (case-insensitive). */
export const isMyName = (playerName: string | undefined): boolean => {
  if (!playerName) return false;
  const lower = playerName.trim().toLowerCase();
  return (["chesscom", "lichess"] as const).some(
    (site) => getAccountUsername(site)?.toLowerCase() === lower
  );
};
