import { lichessGameIdFromUrl } from "@/lib/lichess/gameId";
import {
  ChessComColor,
  ChessComOwnerResult,
  ChessComRawGame,
  ChessComRawPlayer,
  ChessComSavedGame,
  ChessComTimeClass,
} from "./types";

/** Same pattern the sync layer enforces on game uids (they become file names). */
const UID_RE = /^[A-Za-z0-9_-]{1,80}$/;
const UUID_RE = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;
const TIME_CLASSES = ["daily", "rapid", "blitz", "bullet"];
/** chess.com result codes that mean a draw. */
const DRAW_CODES = new Set([
  "agreed",
  "repeated",
  "stalemate",
  "insufficient",
  "50move",
  "timevsinsufficient",
]);

/** Device id written on games that come from chess.com. */
export const CHESSCOM_DEVICE_ID = "chesscom";

export const pgnHeader = (pgn: string, name: string): string | undefined =>
  new RegExp(`^\\[${name} "([^"]*)"\\]`, "m").exec(pgn)?.[1] || undefined;

/** Numeric id in a chess.com game URL, e.g. ".../game/live/123" gives "live/123". */
export const gameIdFromUrl = (url: string | undefined): string | undefined =>
  url ? /\/game\/(live|daily)\/(\d+)/.exec(url)?.slice(1).join("/") : undefined;

/** Deterministic uid so every import path produces the same record. */
export const chessComUid = (game: {
  uuid?: string;
  url?: string;
}): string | undefined => {
  const uuid = game.uuid?.trim().toLowerCase();
  const uid = uuid
    ? `chesscom-${uuid}`
    : (() => {
        const id = gameIdFromUrl(game.url);
        return id ? `chesscom-${id.replace("/", "-")}` : undefined;
      })();
  return uid && UID_RE.test(uid) ? uid : undefined;
};

/** "600" -> "10m", "180+2" -> "3m+2", "1/86400" -> "1d". */
export const formatTimeControl = (raw: string | undefined) => {
  if (!raw) return undefined;
  const daily = /^1\/(\d+)$/.exec(raw);
  if (daily) {
    const days = Number(daily[1]) / 86400;
    return days >= 1 && Number.isInteger(days) ? `${days}d` : undefined;
  }
  const [first, second] = raw.split("+");
  const base = Number(first);
  if (!first || !Number.isFinite(base) || base <= 0) return undefined;
  const inc = second && Number(second) > 0 ? `+${Number(second)}` : "";
  if (base < 60) return `${base}s${inc}`;
  const minutes = Math.floor(base / 60);
  const seconds = base % 60;
  return seconds
    ? `${minutes}m${String(seconds).padStart(2, "0")}s${inc}`
    : `${minutes}m${inc}`;
};

const pgnDate = (end: Date) =>
  `${end.getUTCFullYear()}.${String(end.getUTCMonth() + 1).padStart(
    2,
    "0"
  )}.${String(end.getUTCDate()).padStart(2, "0")}`;

const isNum = (v: unknown): v is number =>
  typeof v === "number" && Number.isFinite(v);

const playerOf = (p: ChessComRawPlayer | undefined, fallback: string) => ({
  name: p?.username || fallback,
  rating: isNum(p?.rating) ? p?.rating : undefined,
  title: p?.title || undefined,
});

const resultOf = (
  code: string | undefined,
  pgnResult: string | undefined,
  color: ChessComColor
): ChessComOwnerResult | undefined => {
  if (code) {
    if (code === "win") return "win";
    return DRAW_CODES.has(code) ? "draw" : "loss";
  }
  if (pgnResult === "1/2-1/2") return "draw";
  if (pgnResult === "1-0") return color === "white" ? "win" : "loss";
  if (pgnResult === "0-1") return color === "black" ? "win" : "loss";
  return undefined;
};

/** True for standard chess games that carry a PGN and an end time. */
export const isImportableGame = (game: ChessComRawGame): boolean =>
  game?.rules === "chess" &&
  typeof game.pgn === "string" &&
  game.pgn.length > 0 &&
  isNum(game.end_time);

/**
 * Maps a chess.com game to the app's saved game shape, or returns null when
 * the game is not standard chess, has no PGN or has no usable id. The result
 * is a pure function of the input: the same game always gives the same record
 * (updatedAt is the end time), so repeated imports merge as no-ops.
 */
export const mapChessComGame = (
  raw: ChessComRawGame,
  owner: string
): ChessComSavedGame | null => {
  if (!isImportableGame(raw)) return null;
  const uid = chessComUid(raw);
  if (!uid) return null;

  const pgn = raw.pgn as string;
  const end = new Date((raw.end_time as number) * 1000);
  const endIso = end.toISOString();
  const lowerOwner = owner.trim().toLowerCase();
  const ownerColor: ChessComColor | undefined =
    raw.white?.username?.toLowerCase() === lowerOwner
      ? "white"
      : raw.black?.username?.toLowerCase() === lowerOwner
        ? "black"
        : undefined;

  const pgnResult = pgnHeader(pgn, "Result");
  const result =
    raw.white?.result === "win"
      ? "1-0"
      : raw.black?.result === "win"
        ? "0-1"
        : raw.white?.result && raw.black?.result
          ? "1/2-1/2"
          : pgnResult || "*";

  const mine = ownerColor && raw[ownerColor];
  const theirs = ownerColor && raw[ownerColor === "white" ? "black" : "white"];
  const accuracies =
    raw.accuracies &&
    (isNum(raw.accuracies.white) || isNum(raw.accuracies.black))
      ? {
          ...(isNum(raw.accuracies.white) && { white: raw.accuracies.white }),
          ...(isNum(raw.accuracies.black) && { black: raw.accuracies.black }),
        }
      : undefined;
  const headerDate = pgnHeader(pgn, "Date");
  const timeClass = TIME_CLASSES.includes(raw.time_class ?? "")
    ? (raw.time_class as ChessComTimeClass)
    : undefined;

  const game: ChessComSavedGame = {
    uid,
    pgn,
    event: pgnHeader(pgn, "Event") || "Chess.com",
    site: "Chess.com",
    date:
      headerDate && /^\d{4}\.\d{2}\.\d{2}$/.test(headerDate)
        ? headerDate
        : pgnDate(end),
    round: pgnHeader(pgn, "Round"),
    white: playerOf(raw.white, "White"),
    black: playerOf(raw.black, "Black"),
    result,
    termination: pgnHeader(pgn, "Termination"),
    timeControl: formatTimeControl(raw.time_control),
    updatedAt: endIso,
    deviceId: CHESSCOM_DEVICE_ID,
    source: "chesscom",
    url: raw.url,
    chessComUuid: raw.uuid?.toLowerCase(),
    timeClass,
    rated: typeof raw.rated === "boolean" ? raw.rated : undefined,
    endTime: endIso,
    eco: pgnHeader(pgn, "ECO"),
    ecoUrl: typeof raw.eco === "string" ? raw.eco : undefined,
    ownerColor,
    ownerResult: ownerColor
      ? resultOf(mine?.result, pgnResult, ownerColor)
      : undefined,
    ownerRating: isNum(mine?.rating) ? mine?.rating : undefined,
    opponentRating: isNum(theirs?.rating) ? theirs?.rating : undefined,
    accuracies,
    ownerAccuracy:
      ownerColor && accuracies ? accuracies[ownerColor] : undefined,
  };
  for (const key of Object.keys(game) as (keyof ChessComSavedGame)[]) {
    if (game[key] === undefined) delete game[key];
  }
  return game;
};

/**
 * Keys that identify the same site game however it was saved: chess.com by
 * uuid and game id, Lichess by the game id in its URL (the game's url or
 * site, or the PGN's Site or Link header).
 */
export const identityKeys = (game: {
  uid?: string;
  url?: string;
  site?: string;
  chessComUuid?: string;
  pgn?: string;
}): string[] => {
  const keys: string[] = [];
  if (game.uid) keys.push(`uid:${game.uid}`);
  const uuid =
    game.chessComUuid ??
    (game.pgn
      ? UUID_RE.exec(pgnHeader(game.pgn, "Link") ?? "")?.[0]
      : undefined);
  if (uuid) keys.push(`uuid:${uuid.toLowerCase()}`);
  const id = gameIdFromUrl(game.url);
  if (id) keys.push(`game:${id}`);
  const link = game.pgn
    ? gameIdFromUrl(pgnHeader(game.pgn, "Link"))
    : undefined;
  if (link) keys.push(`game:${link}`);
  const lichess = new Set(
    [
      game.url,
      game.site,
      game.pgn ? pgnHeader(game.pgn, "Site") : undefined,
      game.pgn ? pgnHeader(game.pgn, "Link") : undefined,
    ]
      .map(lichessGameIdFromUrl)
      .filter((id): id is string => !!id)
  );
  lichess.forEach((id) => keys.push(`lichess:${id}`));
  return keys;
};
