import { newId } from "./ids";
import { isValidCollectionName } from "./names";
import {
  deleteRecord,
  getRecord,
  listRecords,
  putRecord,
  putRecords,
} from "./records";
import { subscribeRecords } from "./events";
import { RecordChange, StoredRecord } from "./types";

/**
 * Collection names reserved for the feature agents. Add new names here and
 * in docs/STORAGE.md.
 */
export const COLLECTIONS = {
  /** Play and puzzle rating changes, one immutable record per change. */
  ratingEvents: "ratingEvents",
  /** Finished bot ladder games, one record per game result. */
  ladderGames: "ladderGames",
  /** One record per puzzle attempt. */
  puzzleAttempts: "puzzleAttempts",
  /** Spaced repetition cards, one record per card (mutable, LWW). */
  srsCards: "srsCards",
  /**
   * Lesson progress: immutable completion records (added with `add()`) and
   * one mutable resume record per lesson, id "position:<lessonId>" (latest
   * wins). Readers tell them apart by `data.kind`.
   */
  lessonProgress: "lessonProgress",
  /** One record per training day, id "YYYY-MM-DD", for the streak. */
  activity: "activity",
  /** Synced user settings, one record per setting group. */
  settings: "settings",
  /**
   * The Play game in progress: one mutable record, id "current" (latest
   * wins), tombstoned when the game ends so the end syncs too.
   */
  playSession: "playSession",
  /** Opening repertoire: one mutable record per move of a side (latest wins). */
  repertoire: "repertoire",
} as const;

export type CollectionName = (typeof COLLECTIONS)[keyof typeof COLLECTIONS];

export interface Collection<T> {
  readonly name: string;
  get(id: string): Promise<StoredRecord<T> | undefined>;
  put(id: string, data: T): Promise<StoredRecord<T>>;
  /** Adds an immutable history record with a new unique id. */
  add(data: T): Promise<StoredRecord<T>>;
  addMany(items: T[]): Promise<StoredRecord<T>[]>;
  remove(id: string): Promise<void>;
  list(): Promise<StoredRecord<T>[]>;
  subscribe(listener: (change: RecordChange) => void): () => void;
}

/**
 * Typed handle on one collection.
 *
 *   type Attempt = { puzzleId: string; solved: boolean; at: string };
 *   export const puzzleAttempts = defineCollection<Attempt>("puzzleAttempts");
 *   await puzzleAttempts.add({ puzzleId: "x1", solved: true, at: nowIso() });
 */
export const defineCollection = <T>(name: string): Collection<T> => {
  if (!isValidCollectionName(name)) {
    throw new Error(`Invalid collection name: ${name}`);
  }
  return {
    name,
    get: (id) => getRecord<T>(name, id),
    put: (id, data) => putRecord<T>(name, id, data),
    add: (data) => putRecord<T>(name, newId(), data),
    addMany: (items) =>
      putRecords<T>(
        name,
        items.map((data) => ({ id: newId(), data }))
      ),
    remove: (id) => deleteRecord(name, id),
    list: () => listRecords<T>(name),
    subscribe: (listener) => subscribeRecords(listener, name),
  };
};

export { isValidCollectionName };
