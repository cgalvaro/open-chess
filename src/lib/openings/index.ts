import { OPENING_ROWS } from "@/data/openings";
import { assetPath } from "@/lib/assetPath";
import { positionKey } from "@/lib/explorer/key";

/**
 * Opening names by position. The table is built once, on first use, and every
 * lookup after that is a single Map read.
 */

export interface Opening {
  eco: string;
  /** Full name, for example "Sicilian Defense: Najdorf Variation". */
  name: string;
}

let byKey: Map<string, Opening> | undefined;
let byBoard: Map<string, Opening> | undefined;

const tables = () => {
  if (!byKey || !byBoard) {
    byKey = new Map();
    byBoard = new Map();
    for (const [key, eco, name] of OPENING_ROWS) {
      const opening = { eco, name };
      byKey.set(key, opening);
      const board = key.split(" ")[0];
      // The board placement alone can repeat with another side to move or other
      // castling rights; the first row wins there.
      if (!byBoard.has(board)) byBoard.set(board, opening);
    }
  }
  return { byKey, byBoard };
};

/** The opening played to reach a position (any FEN spelling), if it has a name. */
export const findOpening = (fen: string): Opening | undefined =>
  tables().byKey.get(positionKey(fen));

/** Lookup by board placement only (the first FEN field). */
export const findOpeningByBoard = (board: string): Opening | undefined =>
  tables().byBoard.get(board.split(" ")[0]);

/**
 * The most recent named opening along a game, given the FEN after every ply
 * (the starting position may be left out). Returns the opening and the index
 * in the list of the position that matched.
 */
export const findLastOpening = (
  fens: readonly string[]
): { opening: Opening; index: number } | undefined => {
  for (let i = fens.length - 1; i >= 0; i--) {
    const opening = findOpening(fens[i]);
    if (opening) return { opening, index: i };
  }
  return undefined;
};

/** The family part of an opening name: "Sicilian Defense: Najdorf" gives "Sicilian Defense". */
export const openingFamily = (name: string): string => name.split(":")[0];

export const OPENING_COUNT = OPENING_ROWS.length;

// Named lines for the Learn and Explorer features, loaded on demand.

/** [eco, variation without the family prefix, space separated SAN moves] */
export type OpeningLineRecord = [eco: string, variation: string, san: string];

export interface OpeningFamily {
  name: string;
  /** "B20" or a range such as "B20-B99". */
  eco: string;
  lines: OpeningLineRecord[];
}

export interface OpeningLinesFile {
  version: 1;
  builtAt: string;
  source: string;
  lineCount: number;
  families: OpeningFamily[];
}

export interface OpeningLine {
  eco: string;
  family: string;
  /** Full name. */
  name: string;
  variation: string;
  san: string[];
}

export const lineFromRecord = (
  family: string,
  record: OpeningLineRecord
): OpeningLine => ({
  eco: record[0],
  family,
  variation: record[1],
  name: record[1] ? `${family}: ${record[1]}` : family,
  san: record[2].split(" "),
});

export const linesOfFamily = (family: OpeningFamily): OpeningLine[] =>
  family.lines.map((record) => lineFromRecord(family.name, record));

/** Case insensitive search over family and line names. At most limit lines. */
export const searchOpeningLines = (
  file: OpeningLinesFile,
  query: string,
  limit = 50
): OpeningLine[] => {
  const needle = query.trim().toLowerCase();
  if (!needle) return [];
  const out: OpeningLine[] = [];
  for (const family of file.families) {
    for (const record of family.lines) {
      const line = lineFromRecord(family.name, record);
      if (
        line.name.toLowerCase().includes(needle) ||
        line.eco.toLowerCase() === needle
      ) {
        out.push(line);
        if (out.length >= limit) return out;
      }
    }
  }
  return out;
};

export const createOpeningLinesLoader = (
  fetchJson: (url: string) => Promise<unknown> = async (url) => {
    const response = await fetch(url);
    if (!response.ok)
      throw new Error(`Could not load ${url} (${response.status})`);
    return response.json();
  }
) => {
  let promise: Promise<OpeningLinesFile> | undefined;
  return () => {
    promise ??= (
      fetchJson(assetPath("/openings/lines.json")) as Promise<OpeningLinesFile>
    ).catch((error) => {
      promise = undefined;
      throw error;
    });
    return promise;
  };
};

/** Loads public/openings/lines.json once and caches it. */
export const loadOpeningLines = createOpeningLinesLoader();
