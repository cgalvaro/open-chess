import { getDeviceId } from "./deviceId";
import { listGames, mergeGames, PortableGame, toPortableGame } from "./games";
import { nowIso } from "./ids";
import { normaliseRecord, sortRecords } from "./merge";
import { listAllRecords, putMany } from "./records";
import { MergeCounts, StoredRecord } from "./types";

export const EXPORT_FORMAT = "chess.daro-export";
export const EXPORT_SCHEMA_VERSION = 1;

/**
 * The export file. It holds every record of every collection (tombstones
 * included, so deletes survive a round trip) and every saved game with its
 * evaluation. It never holds the GitHub token or other browser settings.
 */
export interface ExportFile {
  format: typeof EXPORT_FORMAT;
  schemaVersion: number;
  exportedAt: string;
  deviceId: string;
  records: StoredRecord[];
  games: PortableGame[];
}

export const buildExport = async (): Promise<ExportFile> => {
  const [records, games] = await Promise.all([
    listAllRecords(),
    listGames({ includeDeleted: true }),
  ]);
  return {
    format: EXPORT_FORMAT,
    schemaVersion: EXPORT_SCHEMA_VERSION,
    exportedAt: nowIso(),
    deviceId: getDeviceId(),
    records: sortRecords(records.map(normaliseRecord)),
    games: games
      .map((g) => toPortableGame(g, { includeEval: true }))
      .sort((a, b) => (a.uid < b.uid ? -1 : a.uid > b.uid ? 1 : 0)),
  };
};

export const exportFileName = (date = new Date()) =>
  `open-chess-backup-${date.toISOString().slice(0, 10)}.json`;

export const serialiseExport = (file: ExportFile) =>
  JSON.stringify(file, null, 1);

export class ImportError extends Error {}

/** Parses and validates an export file. Throws ImportError with a clear message. */
export const parseExport = (text: string): ExportFile => {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new ImportError("This file is not valid JSON.");
  }
  if (!parsed || typeof parsed !== "object") {
    throw new ImportError("This file is not an Open Chess export.");
  }
  const file = parsed as Partial<ExportFile>;
  if (file.format !== EXPORT_FORMAT) {
    throw new ImportError("This file is not an Open Chess export.");
  }
  if (
    typeof file.schemaVersion !== "number" ||
    file.schemaVersion > EXPORT_SCHEMA_VERSION
  ) {
    throw new ImportError(
      "This export was made by a newer version of Open Chess. Update the app and try again."
    );
  }
  if (!Array.isArray(file.records) || !Array.isArray(file.games)) {
    throw new ImportError("This export is incomplete.");
  }
  return file as ExportFile;
};

export interface ImportSummary {
  records: MergeCounts & { invalid: number };
  byCollection: Record<string, MergeCounts>;
  games: MergeCounts & { invalid: number };
}

/**
 * Merges an export into local data. Nothing is overwritten blindly: each
 * record and game is merged with the local version and the newer write wins.
 */
export const importExport = async (
  file: ExportFile
): Promise<ImportSummary> => {
  const recordResult = await putMany(file.records, "import");
  const gameResult = await mergeGames(file.games, "import");
  return {
    records: {
      added: recordResult.added,
      updated: recordResult.updated,
      unchanged: recordResult.unchanged,
      invalid: recordResult.invalid,
    },
    byCollection: recordResult.byCollection,
    games: gameResult,
  };
};

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/** Plain English summary, for example "Added 3 records and 1 game. Updated 2 records." */
export const describeImport = (s: ImportSummary): string => {
  const added = [
    s.records.added && plural(s.records.added, "record"),
    s.games.added && plural(s.games.added, "game"),
  ].filter(Boolean);
  const updated = [
    s.records.updated && plural(s.records.updated, "record"),
    s.games.updated && plural(s.games.updated, "game"),
  ].filter(Boolean);
  const parts: string[] = [];
  if (added.length) parts.push(`Added ${added.join(" and ")}.`);
  if (updated.length) parts.push(`Updated ${updated.join(" and ")}.`);
  if (!parts.length) parts.push("Nothing new: everything was already here.");
  const invalid = s.records.invalid + s.games.invalid;
  if (invalid) {
    parts.push(
      `Skipped ${invalid} invalid ${invalid === 1 ? "entry" : "entries"}.`
    );
  }
  return parts.join(" ");
};
