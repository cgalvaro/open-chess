import { DBSchema, IDBPDatabase, openDB } from "idb";
import { StoredRecord } from "./types";

export const PROGRESS_DB_NAME = "chessdaro";
export const PROGRESS_DB_VERSION = 1;

export interface MetaEntry {
  key: string;
  value: unknown;
}

export interface ProgressDbSchema extends DBSchema {
  records: {
    key: [string, string];
    value: StoredRecord;
    indexes: { byCollection: string };
  };
  meta: {
    key: string;
    value: MetaEntry;
  };
}

export type ProgressDb = IDBPDatabase<ProgressDbSchema>;

let dbPromise: Promise<ProgressDb> | null = null;

export const isIndexedDbAvailable = () => typeof indexedDB !== "undefined";

/**
 * The one shared connection to the progress database. Opened on first use and
 * reused for the life of the page. Never call this at module import time.
 */
export const getProgressDb = (): Promise<ProgressDb> => {
  if (!isIndexedDbAvailable()) {
    return Promise.reject(new Error("IndexedDB is not available"));
  }
  if (!dbPromise) {
    dbPromise = openDB<ProgressDbSchema>(
      PROGRESS_DB_NAME,
      PROGRESS_DB_VERSION,
      {
        upgrade(db, oldVersion) {
          // Add one block per version. Never edit a released block.
          if (oldVersion < 1) {
            const records = db.createObjectStore("records", {
              keyPath: ["collection", "id"],
            });
            records.createIndex("byCollection", "collection");
            db.createObjectStore("meta", { keyPath: "key" });
          }
        },
        blocking() {
          // Another tab wants a newer version: let it upgrade.
          void closeProgressDb();
        },
        terminated() {
          dbPromise = null;
        },
      }
    ).catch((error) => {
      dbPromise = null;
      throw error;
    });
  }
  return dbPromise;
};

export const closeProgressDb = async () => {
  const pending = dbPromise;
  dbPromise = null;
  if (!pending) return;
  try {
    (await pending).close();
  } catch {
    // Opening failed; nothing to close.
  }
};

export const getMeta = async <T>(key: string): Promise<T | undefined> => {
  const db = await getProgressDb();
  const entry = await db.get("meta", key);
  return entry?.value as T | undefined;
};

export const setMeta = async (key: string, value: unknown) => {
  const db = await getProgressDb();
  await db.put("meta", { key, value });
};

export const deleteMeta = async (key: string) => {
  const db = await getProgressDb();
  await db.delete("meta", key);
};
