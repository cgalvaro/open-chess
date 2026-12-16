import { assetPath } from "@/lib/assetPath";
import { decodeBand } from "./format";
import type { Puzzle, PuzzleIndex, PuzzleRecord } from "./types";

export type JsonFetcher = (url: string) => Promise<unknown>;

const defaultFetchJson: JsonFetcher = async (url) => {
  const response = await fetch(url);
  if (!response.ok)
    throw new Error(`Could not load ${url} (${response.status})`);
  return response.json();
};

export interface PuzzleLoader {
  loadIndex(): Promise<PuzzleIndex>;
  /** Puzzles of one band. Pass any rating inside the band, or its start. */
  loadBand(rating: number): Promise<Puzzle[]>;
  /**
   * Puzzles of the bands around a rating. spread 0 is the band that holds the
   * rating, 1 adds one band on each side, and so on.
   */
  loadNear(rating: number, spread?: number): Promise<Puzzle[]>;
  /** Clears the in-memory cache. */
  clear(): void;
}

/**
 * Band files are fetched on demand and kept in memory. A failed fetch is not
 * cached, so the next call retries.
 */
export const createPuzzleLoader = (
  fetchJson: JsonFetcher = defaultFetchJson,
  basePath = "/puzzles"
): PuzzleLoader => {
  let indexPromise: Promise<PuzzleIndex> | undefined;
  const bandPromises = new Map<string, Promise<Puzzle[]>>();
  const url = (file: string) => assetPath(`${basePath}/${file}`);

  const loadIndex = () => {
    indexPromise ??= (
      fetchJson(url("index.json")) as Promise<PuzzleIndex>
    ).catch((error) => {
      indexPromise = undefined;
      throw error;
    });
    return indexPromise;
  };

  /** Clamps a rating into the covered range and returns the band file entry. */
  const bandFor = (index: PuzzleIndex, rating: number) => {
    const first = index.bands[0];
    const last = index.bands[index.bands.length - 1];
    const clamped = Math.min(
      Math.max(rating, first.start),
      last.start + index.bandSize - 1
    );
    const slot = Math.floor((clamped - first.start) / index.bandSize);
    return index.bands[slot];
  };

  const loadFile = (index: PuzzleIndex, file: string) => {
    let promise = bandPromises.get(file);
    if (!promise) {
      promise = (fetchJson(url(file)) as Promise<PuzzleRecord[]>)
        .then((records) => decodeBand(records, index))
        .catch((error) => {
          bandPromises.delete(file);
          throw error;
        });
      bandPromises.set(file, promise);
    }
    return promise;
  };

  return {
    loadIndex,
    async loadBand(rating) {
      const index = await loadIndex();
      return loadFile(index, bandFor(index, rating).file);
    },
    async loadNear(rating, spread = 1) {
      const index = await loadIndex();
      const center = index.bands.indexOf(bandFor(index, rating));
      const files: string[] = [];
      for (let i = center - spread; i <= center + spread; i++) {
        if (index.bands[i]) files.push(index.bands[i].file);
      }
      const lists = await Promise.all(
        files.map((file) => loadFile(index, file))
      );
      return lists.flat();
    },
    clear() {
      indexPromise = undefined;
      bandPromises.clear();
    },
  };
};

/** Shared loader that reads from public/puzzles. */
export const puzzleLoader: PuzzleLoader = createPuzzleLoader();
