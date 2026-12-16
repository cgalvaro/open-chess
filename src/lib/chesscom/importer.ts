import { listGames, mergeGames } from "@/lib/storage/games";
import {
  fetchArchiveMonth,
  fetchArchiveUrls,
  normaliseUsername,
} from "./client";
import { identityKeys, isImportableGame, mapChessComGame } from "./mapGame";
import {
  ChessComClientOptions,
  ChessComRawGame,
  ChessComSavedGame,
} from "./types";

/** What the importer needs to know about a game that is already stored. */
export interface KnownGame {
  uid: string;
  deleted?: boolean;
  url?: string;
  chessComUuid?: string;
  pgn?: string;
}

/** Storage the importer talks to. Injectable so tests need no database. */
export interface ChessComStore {
  /** Every stored game, tombstones included. */
  listKnown(): Promise<KnownGame[]>;
  /** Stores new games and returns how many were really added. */
  addGames(games: ChessComSavedGame[]): Promise<number>;
}

/** The app's saved games (IndexedDB), through the same merge sync uses. */
export const gamesStore: ChessComStore = {
  async listKnown() {
    const all = await listGames({ includeDeleted: true });
    return all.map((g) => {
      const extra = g as unknown as Partial<ChessComSavedGame>;
      return {
        uid: g.uid,
        deleted: g.deleted,
        url: extra.url,
        chessComUuid: extra.chessComUuid,
        pgn: g.pgn,
      };
    });
  },
  async addGames(games) {
    const counts = await mergeGames(games, "import");
    return counts.added;
  },
};

export interface ImportResult {
  added: number;
  addedUids: string[];
  skippedExisting: number;
  skippedDeleted: number;
}

/**
 * Adds only games that are not stored yet. A game is "stored" when its uid,
 * chess.com uuid or game URL matches a saved game, so games saved earlier by
 * the manual import dialog are not duplicated. A deleted game (tombstone) is
 * never brought back.
 */
export const importChessComGames = async (
  games: ChessComSavedGame[],
  store: ChessComStore = gamesStore
): Promise<ImportResult> => {
  const known = await store.listKnown();
  const live = new Set<string>();
  const dead = new Set<string>();
  for (const g of known) {
    // A tombstone keeps the url and uuid of the deleted game (see
    // makeTombstone), so a game first saved from a pasted PGN stays deleted.
    identityKeys(g).forEach((k) => (g.deleted ? dead : live).add(k));
  }

  const fresh: ChessComSavedGame[] = [];
  let skippedExisting = 0;
  let skippedDeleted = 0;
  for (const game of games) {
    const keys = identityKeys(game);
    if (keys.some((k) => dead.has(k))) {
      skippedDeleted++;
    } else if (keys.some((k) => live.has(k))) {
      skippedExisting++;
    } else {
      fresh.push(game);
      keys.forEach((k) => live.add(k));
    }
  }

  const added = fresh.length ? await store.addGames(fresh) : 0;
  return {
    added,
    addedUids: fresh.map((g) => g.uid),
    skippedExisting,
    skippedDeleted,
  };
};

export interface FetchRecentOptions extends ChessComClientOptions {
  username: string;
  /** Only games that ended in the last N days. Default: no limit. */
  sinceDays?: number;
  /** Most games to return, newest first. Default 100, at most 1000. */
  limit?: number;
  /** Clock for tests. */
  now?: () => number;
}

export interface FetchRecentResult {
  /** Standard chess games only, newest first. */
  games: ChessComRawGame[];
  monthsFetched: number;
  /** Games seen in the archives that are not standard chess. */
  skippedVariant: number;
}

const clampLimit = (limit: number | undefined) =>
  Math.max(1, Math.min(1000, Math.floor(limit ?? 100)));

/**
 * Reads the newest monthly archives, one request at a time, and stops as soon
 * as it has enough games or reaches games older than `sinceDays`.
 */
export const fetchRecentGames = async (
  options: FetchRecentOptions
): Promise<FetchRecentResult> => {
  const limit = clampLimit(options.limit);
  const now = options.now ?? Date.now;
  const cutoff =
    options.sinceDays !== undefined && options.sinceDays >= 0
      ? Math.floor(now() / 1000) - options.sinceDays * 86400
      : undefined;

  const urls = (await fetchArchiveUrls(options.username, options)).reverse();
  const games: ChessComRawGame[] = [];
  let monthsFetched = 0;
  let skippedVariant = 0;

  for (const url of urls) {
    const month = await fetchArchiveMonth(url, options);
    monthsFetched++;
    let reachedOld = false;
    for (const g of month) {
      if (
        cutoff !== undefined &&
        typeof g?.end_time === "number" &&
        g.end_time < cutoff
      ) {
        reachedOld = true;
        continue;
      }
      if (isImportableGame(g)) games.push(g);
      else if (g?.rules && g.rules !== "chess") skippedVariant++;
    }
    if (reachedOld || games.length >= limit) break;
  }

  games.sort((a, b) => (b.end_time ?? 0) - (a.end_time ?? 0));
  return { games: games.slice(0, limit), monthsFetched, skippedVariant };
};

export interface SyncChessComOptions extends ChessComClientOptions {
  username: string;
  sinceDays?: number;
  limit?: number;
  store?: ChessComStore;
  now?: () => number;
}

export interface SyncChessComResult extends ImportResult {
  username: string;
  /** Standard chess games found on chess.com in the window. */
  fetched: number;
  skippedVariant: number;
  monthsFetched: number;
}

/**
 * Fetches the owner's recent games from chess.com and stores the ones that
 * are new. Throws ChessComError on network and API problems.
 */
export const syncChessComGames = async (
  options: SyncChessComOptions
): Promise<SyncChessComResult> => {
  const username = normaliseUsername(options.username);
  const recent = await fetchRecentGames({ ...options, username });
  const mapped = recent.games
    .map((g) => mapChessComGame(g, username))
    .filter((g): g is ChessComSavedGame => g !== null);
  const imported = await importChessComGames(mapped, options.store);
  return {
    ...imported,
    username,
    fetched: mapped.length,
    skippedVariant: recent.skippedVariant,
    monthsFetched: recent.monthsFetched,
  };
};
