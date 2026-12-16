import { DBSchema, IDBPDatabase, openDB } from "idb";
import { Game } from "@/types/game";
import { GameEval } from "@/types/eval";
import { lichessGameIdFromUrl } from "@/lib/lichess/gameId";
import { getDeviceId } from "./deviceId";
import { emitChange, subscribeRecords } from "./events";
import { newId, nextTimestamp, nowIso } from "./ids";
import { MergeCounts, RecordChange, RecordChangeOrigin } from "./types";

/**
 * Saved games live in their own IndexedDB database "games" (the name the app
 * has used from the start), so existing users keep their games. Version 2 adds a "uid" index.
 * Every game gets a globally unique uid and an updatedAt, so games can sync
 * between devices without colliding autoincrement ids.
 */
export const GAMES_DB_NAME = "games";
export const GAMES_DB_VERSION = 2;
/** Name used for game change events (reserved, not a record collection). */
export const GAMES_CHANNEL = "games";

export interface StoredGame extends Game {
  /** Globally unique id, stable across devices. */
  uid: string;
  /** Last change of the game itself (PGN and metadata). */
  updatedAt: string;
  /** Last change of the evaluation, merged separately from the game. */
  evalUpdatedAt?: string;
  deviceId?: string;
  /** Tombstone flag: the game was deleted on some device. */
  deleted?: boolean;
}

/** A game without its local autoincrement id, as exported and synced. */
export type PortableGame = Omit<StoredGame, "id">;

interface GamesDbSchema extends DBSchema {
  games: {
    key: number;
    value: StoredGame;
    indexes: { uid: string };
  };
}

type GamesDb = IDBPDatabase<GamesDbSchema>;

let dbPromise: Promise<GamesDb> | null = null;

/** Shared connection to the games database, opened once per page. */
export const getGamesDb = (): Promise<GamesDb> => {
  if (typeof indexedDB === "undefined") {
    return Promise.reject(new Error("IndexedDB is not available"));
  }
  if (!dbPromise) {
    dbPromise = openDB<GamesDbSchema>(GAMES_DB_NAME, GAMES_DB_VERSION, {
      upgrade(db, oldVersion, _newVersion, tx) {
        if (oldVersion < 1) {
          db.createObjectStore("games", { keyPath: "id", autoIncrement: true });
        }
        if (oldVersion < 2) {
          tx.objectStore("games").createIndex("uid", "uid");
        }
      },
      blocking() {
        void closeGamesDb();
      },
      terminated() {
        dbPromise = null;
      },
    })
      .then(async (db) => {
        await ensureGameUids(db);
        return db;
      })
      .catch((error) => {
        dbPromise = null;
        throw error;
      });
  }
  return dbPromise;
};

export const closeGamesDb = async () => {
  const pending = dbPromise;
  dbPromise = null;
  if (!pending) return;
  try {
    (await pending).close();
  } catch {
    // Nothing to close.
  }
};

/** Gives a uid and updatedAt to rows saved before version 2. Idempotent. */
const ensureGameUids = async (db: GamesDb) => {
  const tx = db.transaction("games", "readwrite");
  let cursor = await tx.store.openCursor();
  const stamp = nowIso();
  const deviceId = getDeviceId();
  while (cursor) {
    const game = cursor.value;
    if (!game.uid || !game.updatedAt) {
      await cursor.update({
        ...game,
        uid: game.uid || newId(),
        updatedAt: game.updatedAt || stamp,
        evalUpdatedAt: game.eval ? game.evalUpdatedAt || stamp : undefined,
        deviceId: game.deviceId || deviceId,
      });
    }
    cursor = await cursor.continue();
  }
  await tx.done;
};

const emitGames = (uids: string[], origin: RecordChangeOrigin) =>
  emitChange({ collection: GAMES_CHANNEL, ids: uids, origin });

export const subscribeGames = (listener: (change: RecordChange) => void) =>
  subscribeRecords(listener, GAMES_CHANNEL);

export interface ListGamesOptions {
  includeDeleted?: boolean;
}

export const listGames = async (
  options: ListGamesOptions = {}
): Promise<StoredGame[]> => {
  const db = await getGamesDb();
  const all = await db.getAll("games");
  return options.includeDeleted ? all : all.filter((g) => !g.deleted);
};

export const getGameById = async (
  id: number
): Promise<StoredGame | undefined> => {
  if (!Number.isFinite(id)) return undefined;
  const db = await getGamesDb();
  const game = await db.get("games", id);
  return game && !game.deleted ? game : undefined;
};

export const getGameByUid = async (
  uid: string,
  options: ListGamesOptions = {}
): Promise<StoredGame | undefined> => {
  const db = await getGamesDb();
  const game = await db.getFromIndex("games", "uid", uid);
  if (!game) return undefined;
  return options.includeDeleted || !game.deleted ? game : undefined;
};

/** Saves a new game and returns its local numeric id. */
export const addGame = async (
  game: Omit<Game, "id"> & Partial<Pick<StoredGame, "uid">>
): Promise<number> => {
  const db = await getGamesDb();
  const stamp = nowIso();
  const toAdd = {
    ...game,
    uid: game.uid || newId(),
    updatedAt: stamp,
    evalUpdatedAt: game.eval ? stamp : undefined,
    deviceId: getDeviceId(),
  } as Omit<StoredGame, "id">;
  const id = await db.add("games", toAdd as StoredGame);
  emitGames([toAdd.uid], "local");
  return id;
};

export const setGameEval = async (
  id: number,
  evaluation: GameEval
): Promise<void> => {
  const db = await getGamesDb();
  const tx = db.transaction("games", "readwrite");
  const game = await tx.store.get(id);
  if (!game || game.deleted) {
    await tx.done;
    throw new Error("Game not found");
  }
  await tx.store.put({
    ...game,
    eval: evaluation,
    evalUpdatedAt: nextTimestamp(game.evalUpdatedAt),
  });
  await tx.done;
  emitGames([game.uid], "local");
};

/**
 * Replaces the PGN of a saved game (the analysis board saves variations and
 * comments this way). Headers and the review are left as they are.
 */
export const setGamePgn = async (id: number, pgn: string): Promise<void> => {
  const db = await getGamesDb();
  const tx = db.transaction("games", "readwrite");
  const game = await tx.store.get(id);
  if (!game || game.deleted) {
    await tx.done;
    throw new Error("Game not found");
  }
  if (game.pgn === pgn) {
    await tx.done;
    return;
  }
  await tx.store.put({
    ...game,
    pgn,
    updatedAt: nextTimestamp(game.updatedAt),
    deviceId: getDeviceId(),
  });
  await tx.done;
  emitGames([game.uid], "local");
};

/** Deletes a game by turning it into a tombstone, so the delete syncs. */
export const deleteGame = async (id: number): Promise<void> => {
  const db = await getGamesDb();
  const tx = db.transaction("games", "readwrite");
  const game = await tx.store.get(id);
  if (!game || game.deleted) {
    await tx.done;
    return;
  }
  await tx.store.put(makeTombstone(game, nextTimestamp(game.updatedAt)));
  await tx.done;
  emitGames([game.uid], "local");
};

const LINK_RE = /^\[Link "([^"]*)"\]/m;
const SITE_RE = /^\[Site "([^"]*)"\]/m;
const UUID_IN_LINK_RE =
  /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;

/**
 * A tombstone keeps no moves or names, only what identifies the game outside
 * the app: its source URL (from the game, the PGN Link header, or a Lichess
 * game URL in the Site header) and its
 * chess.com uuid. The chess.com import reads these so a deleted game stays
 * deleted however it was first saved (import, pasted PGN, another device).
 */
export const makeTombstone = (
  game: StoredGame,
  updatedAt: string
): StoredGame => {
  const extra = game as StoredGame & { url?: string; chessComUuid?: string };
  const link = LINK_RE.exec(game.pgn ?? "")?.[1] || undefined;
  const site = SITE_RE.exec(game.pgn ?? "")?.[1] || game.site || undefined;
  const lichess = lichessGameIdFromUrl(site);
  const url =
    extra.url ||
    link ||
    (lichess ? `https://lichess.org/${lichess}` : undefined);
  const chessComUuid =
    extra.chessComUuid || UUID_IN_LINK_RE.exec(link ?? "")?.[0];
  const tombstone: StoredGame & { url?: string; chessComUuid?: string } = {
    id: game.id,
    uid: game.uid,
    pgn: "",
    white: { name: "" },
    black: { name: "" },
    updatedAt,
    deviceId: getDeviceId(),
    deleted: true,
  };
  if (url) tombstone.url = url;
  if (chessComUuid) tombstone.chessComUuid = chessComUuid.toLowerCase();
  return tombstone;
};

export const clearAllGames = async () => {
  const db = await getGamesDb();
  const all = await db.getAll("games");
  await db.clear("games");
  emitGames(
    all.map((g) => g.uid),
    "erase"
  );
};

/** Strips the local id (and the evaluation unless asked) for export or sync. */
export const toPortableGame = (
  game: StoredGame | PortableGame,
  options: { includeEval?: boolean } = {}
): PortableGame => {
  const { id: _id, ...rest } = game as StoredGame;
  void _id;
  const out: PortableGame = { ...rest };
  if (!options.includeEval || out.deleted) {
    delete out.eval;
    delete out.evalUpdatedAt;
  }
  for (const key of Object.keys(out) as (keyof PortableGame)[]) {
    if (out[key] === undefined) delete out[key];
  }
  return out;
};

const timeOf = (iso?: string) => {
  const t = iso ? Date.parse(iso) : NaN;
  return Number.isNaN(t) ? 0 : t;
};

const cmp = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

const metaJson = (g: PortableGame) => {
  const {
    eval: _e,
    evalUpdatedAt: _u,
    ...meta
  } = toPortableGame(g, {
    includeEval: true,
  });
  void _e;
  void _u;
  return JSON.stringify(meta, Object.keys(meta).sort());
};

/** Positive when `a` wins for the game part (PGN and metadata). */
export const compareGameVersions = (a: PortableGame, b: PortableGame) =>
  timeOf(a.updatedAt) - timeOf(b.updatedAt) ||
  Number(!!a.deleted) - Number(!!b.deleted) ||
  cmp(a.deviceId ?? "", b.deviceId ?? "") ||
  cmp(metaJson(a), metaJson(b));

/**
 * Merges two versions of the same game (same uid). The game part is last
 * write wins on updatedAt; the evaluation is last write wins on
 * evalUpdatedAt, so a version without an evaluation (for example one synced
 * without evaluations) never erases a local evaluation. A deleted game has
 * no evaluation.
 */
export const mergeGameVersions = (
  a: PortableGame,
  b: PortableGame
): PortableGame => {
  const winner = compareGameVersions(a, b) >= 0 ? a : b;
  const merged: PortableGame = { ...winner };
  delete merged.eval;
  delete merged.evalUpdatedAt;
  if (merged.deleted) return toPortableGame(merged);

  const evalSources = [a, b].filter((g) => g.eval && !g.deleted);
  if (evalSources.length) {
    const best = evalSources.reduce((x, y) =>
      timeOf(y.evalUpdatedAt) > timeOf(x.evalUpdatedAt) ? y : x
    );
    merged.eval = best.eval;
    merged.evalUpdatedAt = best.evalUpdatedAt;
  }
  return toPortableGame(merged, { includeEval: true });
};

const sameGame = (a: PortableGame, b: PortableGame) =>
  JSON.stringify(toPortableGame(a, { includeEval: true }), sortKeys) ===
  JSON.stringify(toPortableGame(b, { includeEval: true }), sortKeys);

function sortKeys(_key: string, value: unknown) {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>).sort(([x], [y]) =>
        cmp(x, y)
      )
    );
  }
  return value;
}

/** uid becomes a file name in the sync repository, so keep it a safe token. */
const UID_RE = /^[A-Za-z0-9_-]{1,80}$/;

export const isPortableGame = (value: unknown): value is PortableGame => {
  if (!value || typeof value !== "object") return false;
  const g = value as Record<string, unknown>;
  if (g.uid !== undefined && !(typeof g.uid === "string" && UID_RE.test(g.uid)))
    return false;
  if (g.deleted === true) return typeof g.uid === "string";
  return (
    typeof g.pgn === "string" &&
    !!g.white &&
    typeof g.white === "object" &&
    !!g.black &&
    typeof g.black === "object"
  );
};

/**
 * Merges games from another device or an export file into the local
 * database. Never deletes or overwrites newer local data.
 */
export const mergeGames = async (
  incoming: Iterable<unknown>,
  origin: RecordChangeOrigin = "sync"
): Promise<MergeCounts & { invalid: number }> => {
  const counts = { added: 0, updated: 0, unchanged: 0, invalid: 0 };
  const db = await getGamesDb();
  const tx = db.transaction("games", "readwrite");
  const all = await tx.store.getAll();
  const byUid = new Map(all.map((g) => [g.uid, g]));
  const livePgns = new Set(all.filter((g) => !g.deleted).map((g) => g.pgn));
  const changed: string[] = [];

  for (const raw of incoming) {
    if (!isPortableGame(raw)) {
      counts.invalid++;
      continue;
    }
    const game: PortableGame = {
      ...toPortableGame(raw as PortableGame, { includeEval: true }),
    };
    if (!game.uid) {
      // Exports made before uids existed: skip exact duplicates.
      if (livePgns.has(game.pgn)) {
        counts.unchanged++;
        continue;
      }
      game.uid = newId();
    }
    if (!game.updatedAt || Number.isNaN(Date.parse(game.updatedAt))) {
      game.updatedAt = nowIso();
    }

    const local = byUid.get(game.uid);
    if (!local) {
      const toAdd = { ...game } as StoredGame;
      const id = await tx.store.add(toAdd);
      byUid.set(game.uid, { ...toAdd, id });
      if (!game.deleted) livePgns.add(game.pgn);
      changed.push(game.uid);
      if (game.deleted) counts.unchanged++;
      else counts.added++;
      continue;
    }

    const merged = mergeGameVersions(local, game);
    if (sameGame(merged, local)) {
      counts.unchanged++;
      continue;
    }
    const next = { ...merged, id: local.id } as StoredGame;
    await tx.store.put(next);
    byUid.set(game.uid, next);
    changed.push(game.uid);
    counts.updated++;
  }
  await tx.done;
  emitGames(changed, origin);
  return counts;
};
