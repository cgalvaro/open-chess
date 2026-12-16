import { assetPath } from "@/lib/assetPath";
import { uciToSan } from "@/lib/puzzles/san";
import { chunkName, chunkNumber, positionId, positionKey } from "./key";
import { splitPercent } from "./stats";
import type {
  ChunkFile,
  ChunkMoveRow,
  ExplorerIndex,
  ExplorerMove,
  ExplorerPosition,
} from "./types";

export type JsonFetcher = (url: string) => Promise<unknown>;

const defaultFetchJson: JsonFetcher = async (url) => {
  const response = await fetch(url);
  if (!response.ok)
    throw new Error(`Could not load ${url} (${response.status})`);
  return response.json();
};

/**
 * Turns raw rows into moves with SAN, shares and result percentages.
 * Rows are sorted by games, most played first, so the order is stable.
 */
export const buildExplorerPosition = (
  fen: string,
  rows: readonly ChunkMoveRow[]
): ExplorerPosition => {
  const key = positionKey(fen);
  const sorted = rows
    .slice()
    .sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
  let games = 0;
  let whiteWins = 0;
  let draws = 0;
  let blackWins = 0;
  for (const row of sorted) {
    games += row[1];
    whiteWins += row[2];
    draws += row[3];
    blackWins += row[4];
  }
  const moves: ExplorerMove[] = sorted.map((row) => {
    const [white, drawn, black] = splitPercent(row[2], row[3], row[4]);
    return {
      uci: row[0],
      san: uciToSan(fen, row[0]) ?? row[0],
      games: row[1],
      whiteWins: row[2],
      draws: row[3],
      blackWins: row[4],
      sharePct: games > 0 ? Math.round((row[1] * 100) / games) : 0,
      resultPct: { white, draws: drawn, black },
      avgRating: row[5],
      lastYear: row[6],
    };
  });
  const [white, drawn, black] = splitPercent(whiteWins, draws, blackWins);
  return {
    key,
    games,
    whiteWins,
    draws,
    blackWins,
    resultPct: { white, draws: drawn, black },
    moves,
  };
};

export interface Explorer {
  loadIndex(): Promise<ExplorerIndex>;
  /** The master game statistics for a position, or undefined if it is not in the database. */
  lookup(fen: string): Promise<ExplorerPosition | undefined>;
  /** Loads the chunk a position lives in ahead of time. */
  prefetch(fen: string): Promise<void>;
  clear(): void;
}

/**
 * Lazy explorer over the chunked files in public/explorer. Each lookup fetches
 * at most one small chunk; chunks and the index stay in memory afterwards.
 */
export const createExplorer = (
  fetchJson: JsonFetcher = defaultFetchJson,
  basePath = "/explorer"
): Explorer => {
  let indexPromise: Promise<ExplorerIndex> | undefined;
  const chunks = new Map<string, Promise<ChunkFile>>();
  const url = (file: string) => assetPath(`${basePath}/${file}`);

  const loadIndex = () => {
    indexPromise ??= (
      fetchJson(url("index.json")) as Promise<ExplorerIndex>
    ).catch((error) => {
      indexPromise = undefined;
      throw error;
    });
    return indexPromise;
  };

  const loadChunk = async (key: string): Promise<ChunkFile> => {
    const index = await loadIndex();
    const name = chunkName(chunkNumber(key, index.bits), index.bits);
    let promise = chunks.get(name);
    if (!promise) {
      promise = (fetchJson(url(`c/${name}.json`)) as Promise<ChunkFile>).catch(
        (error) => {
          chunks.delete(name);
          throw error;
        }
      );
      chunks.set(name, promise);
    }
    return promise;
  };

  return {
    loadIndex,
    async lookup(fen) {
      const key = positionKey(fen);
      const chunk = await loadChunk(key);
      const rows = chunk[positionId(key)];
      return rows ? buildExplorerPosition(fen, rows) : undefined;
    },
    async prefetch(fen) {
      await loadChunk(positionKey(fen));
    },
    clear() {
      indexPromise = undefined;
      chunks.clear();
    },
  };
};

/** Shared explorer that reads from public/explorer. */
export const explorer: Explorer = createExplorer();
