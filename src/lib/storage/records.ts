import { getProgressDb } from "./db";
import { getDeviceId } from "./deviceId";
import { emitChange } from "./events";
import { nextTimestamp } from "./ids";
import { isValidCollectionName } from "./names";
import {
  isStoredRecord,
  normaliseRecord,
  planIncoming,
  recordKey,
} from "./merge";
import { MergeCounts, RecordChangeOrigin, StoredRecord } from "./types";

const assertName = (collection: string, id?: string) => {
  if (!collection) throw new Error("Collection name is required");
  if (!isValidCollectionName(collection)) {
    throw new Error(`Invalid collection name: ${collection}`);
  }
  if (id !== undefined && !id) throw new Error("Record id is required");
};

/** Reads one record. Tombstones are returned as undefined. */
export const getRecord = async <T>(
  collection: string,
  id: string
): Promise<StoredRecord<T> | undefined> => {
  assertName(collection, id);
  const db = await getProgressDb();
  const r = await db.get("records", [collection, id]);
  if (!r || r.deleted) return undefined;
  return r as StoredRecord<T>;
};

export interface ListOptions {
  includeDeleted?: boolean;
}

/** Lists the records of one collection, sorted by id. */
export const listRecords = async <T>(
  collection: string,
  options: ListOptions = {}
): Promise<StoredRecord<T>[]> => {
  assertName(collection);
  const db = await getProgressDb();
  const all = await db.getAllFromIndex("records", "byCollection", collection);
  const list = options.includeDeleted ? all : all.filter((r) => !r.deleted);
  return list as StoredRecord<T>[];
};

/** Every record of every collection, tombstones included. */
export const listAllRecords = async (): Promise<StoredRecord[]> => {
  const db = await getProgressDb();
  return db.getAll("records");
};

/** Names of the collections that hold at least one record. */
export const listCollections = async (): Promise<string[]> => {
  const all = await listAllRecords();
  return [...new Set(all.map((r) => r.collection))].sort();
};

/**
 * Creates or replaces one record, stamping updatedAt and deviceId. The new
 * timestamp is always later than the one it replaces.
 */
export const putRecord = async <T>(
  collection: string,
  id: string,
  data: T
): Promise<StoredRecord<T>> => {
  assertName(collection, id);
  const db = await getProgressDb();
  const tx = db.transaction("records", "readwrite");
  const existing = await tx.store.get([collection, id]);
  const record: StoredRecord<T> = {
    collection,
    id,
    data,
    updatedAt: nextTimestamp(existing?.updatedAt),
    deviceId: getDeviceId(),
  };
  await tx.store.put(record);
  await tx.done;
  emitChange({ collection, ids: [id], origin: "local" });
  return record;
};

/** Deletes a record by writing a tombstone, so the delete syncs. */
export const deleteRecord = async (
  collection: string,
  id: string
): Promise<void> => {
  assertName(collection, id);
  const db = await getProgressDb();
  const tx = db.transaction("records", "readwrite");
  const existing = await tx.store.get([collection, id]);
  if (existing?.deleted) {
    await tx.done;
    return;
  }
  await tx.store.put({
    collection,
    id,
    data: null,
    updatedAt: nextTimestamp(existing?.updatedAt),
    deviceId: getDeviceId(),
    deleted: true,
  });
  await tx.done;
  emitChange({ collection, ids: [id], origin: "local" });
};

/**
 * Writes many local records in one transaction (for example a batch of
 * history records). Each one gets a fresh timestamp.
 */
export const putRecords = async <T>(
  collection: string,
  entries: { id: string; data: T }[]
): Promise<StoredRecord<T>[]> => {
  assertName(collection);
  if (entries.length === 0) return [];
  const db = await getProgressDb();
  const tx = db.transaction("records", "readwrite");
  const deviceId = getDeviceId();
  const written: StoredRecord<T>[] = [];
  for (const { id, data } of entries) {
    assertName(collection, id);
    const existing = await tx.store.get([collection, id]);
    const record: StoredRecord<T> = {
      collection,
      id,
      data,
      updatedAt: nextTimestamp(existing?.updatedAt),
      deviceId,
    };
    await tx.store.put(record);
    written.push(record);
  }
  await tx.done;
  emitChange({ collection, ids: written.map((r) => r.id), origin: "local" });
  return written;
};

export interface PutManyResult extends MergeCounts {
  byCollection: Record<string, MergeCounts>;
  invalid: number;
}

/**
 * Merges complete records that came from somewhere else (another device, an
 * export file). A record is only written when it wins the merge rule against
 * the local version, so this never loses newer local data.
 */
export const putMany = async (
  records: Iterable<unknown>,
  origin: RecordChangeOrigin = "sync"
): Promise<PutManyResult> => {
  const result: PutManyResult = {
    added: 0,
    updated: 0,
    unchanged: 0,
    invalid: 0,
    byCollection: {},
  };
  const valid: StoredRecord[] = [];
  for (const r of records) {
    if (isStoredRecord(r)) valid.push(normaliseRecord(r));
    else result.invalid++;
  }
  if (valid.length === 0) return result;

  const db = await getProgressDb();
  const tx = db.transaction("records", "readwrite");
  const local = new Map<string, StoredRecord>();
  for (const r of valid) {
    const key = recordKey(r);
    if (local.has(key)) continue;
    const existing = await tx.store.get([r.collection, r.id]);
    if (existing) local.set(key, existing);
  }

  const byCollection = new Map<string, StoredRecord[]>();
  for (const r of valid) {
    const list = byCollection.get(r.collection) ?? [];
    list.push(r);
    byCollection.set(r.collection, list);
  }

  const changed: { collection: string; ids: string[] }[] = [];
  for (const [collection, list] of byCollection) {
    const plan = planIncoming(local, list);
    for (const r of plan.toWrite) await tx.store.put(r);
    result.byCollection[collection] = {
      added: plan.added,
      updated: plan.updated,
      unchanged: plan.unchanged,
    };
    result.added += plan.added;
    result.updated += plan.updated;
    result.unchanged += plan.unchanged;
    if (plan.toWrite.length) {
      changed.push({ collection, ids: plan.toWrite.map((r) => r.id) });
    }
  }
  await tx.done;
  for (const c of changed) emitChange({ ...c, origin });
  return result;
};

/** Removes every record of every collection. Used by "erase local data". */
export const clearAllRecords = async (): Promise<void> => {
  const db = await getProgressDb();
  const all = await db.getAll("records");
  await db.clear("records");
  await db.clear("meta");
  const byCollection = new Map<string, string[]>();
  for (const r of all) {
    byCollection.set(r.collection, [
      ...(byCollection.get(r.collection) ?? []),
      r.id,
    ]);
  }
  for (const [collection, ids] of byCollection) {
    emitChange({ collection, ids, origin: "erase" });
  }
};
