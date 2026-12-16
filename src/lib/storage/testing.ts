// Test helpers. Import "fake-indexeddb/auto" in the test file first.
import { closeProgressDb, PROGRESS_DB_NAME } from "./db";
import { closeGamesDb, GAMES_DB_NAME } from "./games";

const deleteDb = (name: string) =>
  new Promise<void>((resolve, reject) => {
    const req = indexedDB.deleteDatabase(name);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
    req.onblocked = () => resolve();
  });

/** Closes the shared connections and deletes both databases. */
export const resetStorageForTests = async () => {
  await closeProgressDb();
  await closeGamesDb();
  await deleteDb(PROGRESS_DB_NAME);
  await deleteDb(GAMES_DB_NAME);
};

/** Minimal in-memory Storage for node tests (vi.stubGlobal("localStorage", ...)). */
export const createMemoryStorage = (): Storage => {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear: () => map.clear(),
    getItem: (k: string) => (map.has(k) ? (map.get(k) as string) : null),
    key: (i: number) => [...map.keys()][i] ?? null,
    removeItem: (k: string) => {
      map.delete(k);
    },
    setItem: (k: string, v: string) => {
      map.set(k, String(v));
    },
  };
};
