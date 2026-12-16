import { isValidCollectionName } from "@/lib/storage/collections";
import {
  isPortableGame,
  PortableGame,
  toPortableGame,
} from "@/lib/storage/games";
import {
  isStoredRecord,
  normaliseRecord,
  sortRecords,
} from "@/lib/storage/merge";
import { StoredRecord } from "@/lib/storage/types";

/*
 * Repository layout, relative to the sync folder (default "open-chess"):
 *
 *   records/<collection>.json   every record of one collection
 *   games/<uid>.json            one saved game (PGN and metadata, plus the
 *                               evaluation when "also sync evaluations" is on)
 */

export const RECORDS_FORMAT = "chess.daro-records";
export const GAME_FORMAT = "chess.daro-game";
export const LAYOUT_VERSION = 1;

export const recordsPath = (collection: string) => `records/${collection}.json`;
export const gamePath = (uid: string) => `games/${uid}.json`;

const RECORDS_RE = /^records\/([^/]+)\.json$/;
const GAME_RE = /^games\/([A-Za-z0-9_-]{1,80})\.json$/;

export const collectionFromPath = (path: string): string | null => {
  const m = RECORDS_RE.exec(path);
  return m && isValidCollectionName(m[1]) ? m[1] : null;
};

export const uidFromPath = (path: string): string | null =>
  GAME_RE.exec(path)?.[1] ?? null;

/**
 * One record per line so that git diffs stay readable and small.
 */
export const serialiseRecordsFile = (
  collection: string,
  records: StoredRecord[]
): string => {
  const lines = sortRecords(records.map(normaliseRecord)).map((r) =>
    JSON.stringify(r)
  );
  const head = JSON.stringify({
    format: RECORDS_FORMAT,
    schemaVersion: LAYOUT_VERSION,
    collection,
  }).slice(0, -1);
  return `${head},"records":[\n${lines.join(",\n")}\n]}\n`;
};

export const parseRecordsFile = (
  collection: string,
  content: string
): StoredRecord[] => {
  const parsed = JSON.parse(content) as {
    format?: string;
    schemaVersion?: number;
    records?: unknown[];
  };
  if (parsed.format !== RECORDS_FORMAT || !Array.isArray(parsed.records)) {
    throw new Error(
      `records/${collection}.json is not an Open Chess records file`
    );
  }
  if ((parsed.schemaVersion ?? 1) > LAYOUT_VERSION) {
    throw new Error(
      "The synced data was written by a newer version of Open Chess"
    );
  }
  return parsed.records
    .filter(isStoredRecord)
    .filter((r) => r.collection === collection)
    .map(normaliseRecord);
};

export const serialiseGameFile = (
  game: PortableGame,
  includeEval: boolean
): string => {
  const portable = toPortableGame(game, { includeEval });
  const sorted = Object.fromEntries(
    Object.entries(portable).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
  );
  return `${JSON.stringify(
    { format: GAME_FORMAT, schemaVersion: LAYOUT_VERSION, game: sorted },
    null,
    1
  )}\n`;
};

export const parseGameFile = (uid: string, content: string): PortableGame => {
  const parsed = JSON.parse(content) as {
    format?: string;
    schemaVersion?: number;
    game?: unknown;
  };
  if (parsed.format !== GAME_FORMAT || !isPortableGame(parsed.game)) {
    throw new Error(`games/${uid}.json is not an Open Chess game file`);
  }
  if ((parsed.schemaVersion ?? 1) > LAYOUT_VERSION) {
    throw new Error(
      "The synced data was written by a newer version of Open Chess"
    );
  }
  const game = parsed.game as PortableGame;
  return { ...game, uid };
};
