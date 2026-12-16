#!/usr/bin/env node
/**
 * Archives recent chess.com games into the repository, in the format of the
 * app's GitHub sync (docs/STORAGE.md): <SYNC_FOLDER>/games/<uid>.json.
 * Dependency-free, Node 20. See docs/CHESSCOM.md.
 *
 * Environment:
 *   CHESSCOM_USERNAME     required; nothing happens when it is empty
 *   SYNC_FOLDER           default "progress"
 *   SYNC_ROOT             directory that holds the folder, default "."
 *   CHESSCOM_MONTHS       newest monthly archives to read, default 2
 *   CHESSCOM_MAX_GAMES    most games to write per run, default 500
 *
 * Only files that do not exist yet are created, so evaluations, edits and
 * deletions made in the app are never overwritten.
 *
 * Keep mapGame() in step with src/lib/chesscom/mapGame.ts: a test compares
 * their output.
 */
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";

const API_ROOT = "https://api.chess.com/pub/player/";
const USER_AGENT = "chess-daro-archive/1.0 (github actions)";
const USERNAME_RE = /^[A-Za-z0-9_-]{1,50}$/;
const UID_RE = /^[A-Za-z0-9_-]{1,80}$/;
const TIME_CLASSES = ["daily", "rapid", "blitz", "bullet"];
const DRAW_CODES = new Set([
  "agreed",
  "repeated",
  "stalemate",
  "insufficient",
  "50move",
  "timevsinsufficient",
]);

const isNum = (v) => typeof v === "number" && Number.isFinite(v);

export const pgnHeader = (pgn, name) =>
  new RegExp(`^\\[${name} "([^"]*)"\\]`, "m").exec(pgn)?.[1] || undefined;

const gameIdFromUrl = (url) =>
  url ? /\/game\/(live|daily)\/(\d+)/.exec(url)?.slice(1).join("/") : undefined;

export const chessComUid = (game) => {
  const uuid = game.uuid?.trim().toLowerCase();
  const id = gameIdFromUrl(game.url);
  const uid = uuid
    ? `chesscom-${uuid}`
    : id
      ? `chesscom-${id.replace("/", "-")}`
      : undefined;
  return uid && UID_RE.test(uid) ? uid : undefined;
};

export const formatTimeControl = (raw) => {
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

const pgnDate = (end) =>
  `${end.getUTCFullYear()}.${String(end.getUTCMonth() + 1).padStart(2, "0")}.${String(end.getUTCDate()).padStart(2, "0")}`;

const playerOf = (p, fallback) => ({
  name: p?.username || fallback,
  rating: isNum(p?.rating) ? p.rating : undefined,
  title: p?.title || undefined,
});

const resultOf = (code, pgnResult, color) => {
  if (code) {
    if (code === "win") return "win";
    return DRAW_CODES.has(code) ? "draw" : "loss";
  }
  if (pgnResult === "1/2-1/2") return "draw";
  if (pgnResult === "1-0") return color === "white" ? "win" : "loss";
  if (pgnResult === "0-1") return color === "black" ? "win" : "loss";
  return undefined;
};

export const isImportableGame = (game) =>
  game?.rules === "chess" &&
  typeof game.pgn === "string" &&
  game.pgn.length > 0 &&
  isNum(game.end_time);

/** Maps a chess.com game to the app's saved game shape, or null. */
export const mapGame = (raw, owner) => {
  if (!isImportableGame(raw)) return null;
  const uid = chessComUid(raw);
  if (!uid) return null;

  const pgn = raw.pgn;
  const end = new Date(raw.end_time * 1000);
  const endIso = end.toISOString();
  const lowerOwner = owner.trim().toLowerCase();
  const ownerColor =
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

  const game = {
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
    deviceId: "chesscom",
    source: "chesscom",
    url: raw.url,
    chessComUuid: raw.uuid?.toLowerCase(),
    timeClass: TIME_CLASSES.includes(raw.time_class)
      ? raw.time_class
      : undefined,
    rated: typeof raw.rated === "boolean" ? raw.rated : undefined,
    endTime: endIso,
    eco: pgnHeader(pgn, "ECO"),
    ecoUrl: typeof raw.eco === "string" ? raw.eco : undefined,
    ownerColor,
    ownerResult: ownerColor
      ? resultOf(mine?.result, pgnResult, ownerColor)
      : undefined,
    ownerRating: isNum(mine?.rating) ? mine.rating : undefined,
    opponentRating: isNum(theirs?.rating) ? theirs.rating : undefined,
    accuracies,
    ownerAccuracy:
      ownerColor && accuracies ? accuracies[ownerColor] : undefined,
  };
  for (const key of Object.keys(game)) {
    if (game[key] === undefined) delete game[key];
  }
  return game;
};

/** Same bytes as serialiseGameFile() in src/lib/sync/layout.ts (no evaluation). */
export const serialiseGameFile = (game) => {
  const sorted = Object.fromEntries(
    Object.entries(game).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
  );
  return `${JSON.stringify(
    { format: "chess.daro-game", schemaVersion: 1, game: sorted },
    null,
    1
  )}\n`;
};

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** GET JSON, one request at a time, with backoff on 429 and 5xx. */
export const getJson = async (
  url,
  { fetchImpl = fetch, wait = sleep } = {}
) => {
  for (let attempt = 0; ; attempt++) {
    const res = await fetchImpl(url, {
      headers: { "User-Agent": USER_AGENT, Accept: "application/json" },
    });
    if (res.ok) return res.json();
    if ((res.status === 429 || res.status >= 500) && attempt < 4) {
      const header = Number(res.headers?.get?.("retry-after"));
      const delay = header > 0 ? header * 1000 : 2000 * 2 ** attempt;
      console.warn(`chess.com answered ${res.status}, retrying in ${delay} ms`);
      await wait(Math.min(delay, 60_000));
      continue;
    }
    const error = new Error(`chess.com answered ${res.status} for ${url}`);
    error.status = res.status;
    throw error;
  }
};

const intFrom = (value, fallback, min, max) => {
  const n = Number.parseInt(value ?? "", 10);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
};

/** Folder names that stay inside the checkout. */
export const safeFolder = (folder) => {
  const clean = (folder || "progress").replace(/^\/+|\/+$/g, "");
  if (
    !clean ||
    clean.split("/").some((p) => p === ".." || p === "." || p === "")
  ) {
    throw new Error(`Unsafe SYNC_FOLDER: ${folder}`);
  }
  return clean;
};

/**
 * Fetches the newest archives and writes the games that have no file yet.
 * Returns { created, existing, skipped, months }.
 */
export const run = async (env = process.env, deps = {}) => {
  const username = (env.CHESSCOM_USERNAME ?? "").trim();
  if (!username) {
    console.log("CHESSCOM_USERNAME is not set, nothing to do.");
    return { created: 0, existing: 0, skipped: 0, months: 0 };
  }
  if (!USERNAME_RE.test(username)) {
    throw new Error("CHESSCOM_USERNAME is not a valid chess.com username.");
  }
  const name = username.toLowerCase();
  const gamesDir = path.join(
    env.SYNC_ROOT || ".",
    safeFolder(env.SYNC_FOLDER),
    "games"
  );
  const months = intFrom(env.CHESSCOM_MONTHS, 2, 1, 240);
  const maxGames = intFrom(env.CHESSCOM_MAX_GAMES, 500, 1, 5000);

  let archives;
  try {
    archives = (
      await getJson(
        `${API_ROOT}${encodeURIComponent(name)}/games/archives`,
        deps
      )
    ).archives;
  } catch (error) {
    // chess.com can answer 404 on the archive list of an account that has
    // no games yet. That is nothing to archive, not a failure. A username
    // that does not exist (a typo) still fails, on the profile request.
    if (error?.status !== 404) throw error;
    await getJson(`${API_ROOT}${encodeURIComponent(name)}`, deps);
    console.log("chess.com has no games for this account yet. Nothing to do.");
    return { created: 0, existing: 0, skipped: 0, months: 0 };
  }
  if (!Array.isArray(archives)) throw new Error("Unexpected archive list.");
  const newest = archives
    .filter(
      (u) =>
        typeof u === "string" &&
        u.startsWith(API_ROOT) &&
        /\/games\/\d{4}\/\d{2}$/.test(u)
    )
    .sort()
    .slice(-months)
    .reverse();

  const raw = [];
  for (const url of newest) {
    const month = await getJson(url, deps);
    if (Array.isArray(month.games)) raw.push(...month.games);
  }
  raw.sort((a, b) => (b.end_time ?? 0) - (a.end_time ?? 0));

  let skipped = 0;
  const games = [];
  for (const g of raw) {
    const mapped = mapGame(g, name);
    if (mapped) games.push(mapped);
    else skipped++;
  }

  await mkdir(gamesDir, { recursive: true });
  let created = 0;
  let existing = 0;
  for (const game of games.slice(0, maxGames)) {
    try {
      // "wx" fails when the file exists: never overwrite app-side changes.
      await writeFile(
        path.join(gamesDir, `${game.uid}.json`),
        serialiseGameFile(game),
        {
          flag: "wx",
        }
      );
      created++;
    } catch (error) {
      if (error?.code !== "EEXIST") throw error;
      existing++;
    }
  }
  console.log(
    `chess.com archive: ${created} created, ${existing} already present, ${skipped} skipped (variants or no PGN), ${newest.length} month(s) read.`
  );
  return { created, existing, skipped, months: newest.length };
};

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  run().catch((error) => {
    console.error(`fetch-chesscom failed: ${error.message}`);
    process.exit(1);
  });
}
