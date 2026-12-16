import { atomWithStorage } from "jotai/utils";
import type { LoadedGame } from "@/types/game";
import { formatTimeControl, mapChessComGame } from "./mapGame";
import type { ChessComRawGame, ChessComSavedGame } from "./types";

/**
 * Plain-fetch helpers for the import dialog (recent games of a user) and the
 * opt-in avatar lookup. Every request here is started by a user action or by
 * a setting that is off by default.
 */

export type ChessComListedGame = LoadedGame & { saved?: ChessComSavedGame };

export const CHESS_COM_AVATARS_KEY = "fetchChessComAvatars";

export const fetchChessComAvatarsAtom = atomWithStorage<boolean>(
  CHESS_COM_AVATARS_KEY,
  false
);

/** The setting is on only when the stored text is exactly `true`. */
export const isChessComAvatarFetchEnabled = (): boolean => {
  try {
    if (typeof window === "undefined") return false;
    return window.localStorage.getItem(CHESS_COM_AVATARS_KEY) === "true";
  } catch {
    return false;
  }
};

const API = "https://api.chess.com/pub/player";
const FUTURE_MONTH_MESSAGE = "Date cannot be set in the future";
const MAX_GAMES = 50;

interface MonthAnswer {
  status: number;
  body: { games?: ChessComRawGame[]; message?: string } | null;
}

const monthUrl = (username: string, year: number, month: number) =>
  `${API}/${username}/games/${year}/${String(month).padStart(2, "0")}`;

/** Time text of a listed game; formats the numeric forms and defers the rest. */
const listedTimeControl = (raw: string | undefined): string | undefined => {
  if (!raw) return undefined;
  const [first, second] = raw.split("+");
  if (!first) return undefined;
  const base = Number(first);
  if (Number.isNaN(base)) return formatTimeControl(raw);
  const increment = second === undefined ? "" : `+${second}`;
  if (base < 60) return `${base}s${increment}`;
  if (base < 3600) {
    const minutes = Math.floor(base / 60);
    const rest = base % 60;
    return rest
      ? `${minutes}m${String(rest).padStart(2, "0")}s${increment}`
      : `${minutes}m${increment}`;
  }
  const hours = Math.floor(base / 3600);
  const minutes = Math.floor((base % 3600) / 60);
  return minutes
    ? `${hours}h${String(minutes).padStart(2, "0")}m${increment}`
    : `${hours}h${increment}`;
};

const idOf = (raw: ChessComRawGame): string => {
  if (raw.uuid) return raw.uuid;
  const last = raw.url?.split("/").pop();
  if (last) return last;
  return (raw as { id?: string }).id ?? "";
};

const resultOf = (pgn: string): string | undefined =>
  /\[Result "([^"]*)"\]/.exec(pgn)?.[1];

const toListed = (
  raw: ChessComRawGame,
  username: string
): ChessComListedGame => {
  const pgn = raw.pgn as string;
  const moveNumbers = pgn.match(/\d+\. /g);
  const saved = mapChessComGame(raw, username);
  const entry: ChessComListedGame = {
    id: idOf(raw),
    pgn,
    white: {
      name: raw.white?.username || "White",
      rating: raw.white?.rating || 0,
      title: raw.white?.title,
    },
    black: {
      name: raw.black?.username || "Black",
      rating: raw.black?.rating || 0,
      title: raw.black?.title,
    },
    result: resultOf(pgn),
    timeControl: listedTimeControl(raw.time_control),
    date: new Date((raw.end_time as number) * 1000).toLocaleDateString(),
    movesNb: moveNumbers ? moveNumbers.length * 2 : undefined,
    url: raw.url,
  };
  if (saved) entry.saved = saved;
  return entry;
};

/** The newest games of a user, at most 50, from this and the previous month. */
export const getChessComUserRecentGames = async (
  username: string,
  signal?: AbortSignal
): Promise<ChessComListedGame[]> => {
  const now = new Date();
  const year = now.getUTCFullYear();
  const month = now.getUTCMonth() + 1;

  const response = await fetch(monthUrl(username, year, month), {
    method: "GET",
    signal,
  });
  const first: MonthAnswer = {
    status: response.status,
    body: await response.json(),
  };
  if (first.status >= 400 && first.body?.message !== FUTURE_MONTH_MESSAGE) {
    throw new Error("Error fetching games from Chess.com");
  }
  const games: ChessComRawGame[] = [...(first.body?.games ?? [])];

  if (games.length < MAX_GAMES) {
    const earlierYear = month === 1 ? year - 1 : year;
    const earlierMonth = month === 1 ? 12 : month - 1;
    const second = await fetch(monthUrl(username, earlierYear, earlierMonth));
    const body = await second.json();
    games.push(...(body?.games ?? []));
  }

  return games
    .filter((g) => g.pgn && g.end_time)
    .sort((a, b) => (b.end_time as number) - (a.end_time as number))
    .slice(0, MAX_GAMES)
    .map((g) => toListed(g, username));
};

/** The profile picture URL, or null. Does nothing while the setting is off. */
export const getChessComUserAvatar = async (
  username: string
): Promise<string | null> => {
  if (!isChessComAvatarFetchEnabled()) return null;
  const name = encodeURIComponent(username.trim().toLowerCase());
  const response = await fetch(`${API}/${name}`);
  const body = await response.json();
  return typeof body?.avatar === "string" ? body.avatar : null;
};
