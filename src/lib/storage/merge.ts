import { isValidCollectionName } from "./names";
import { MergeCounts, StoredRecord } from "./types";

/** Key that identifies a record across devices. */
export const recordKey = (r: Pick<StoredRecord, "collection" | "id">) =>
  `${r.collection}\u0000${r.id}`;

const compareStrings = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

const timeOf = (iso: string): number => {
  const t = Date.parse(iso);
  return Number.isNaN(t) ? 0 : t;
};

/**
 * Total order between two versions of the same record. Positive when `a`
 * wins. The rule, in order:
 * 1. later updatedAt wins;
 * 2. a tombstone wins over a live record (deletes are not resurrected by a
 *    write that happened in the same millisecond);
 * 3. the greater deviceId wins;
 * 4. the greater JSON serialisation of data wins.
 * The order is total and does not depend on argument order, so every device
 * that sees the same two versions picks the same winner.
 */
export const compareVersions = (a: StoredRecord, b: StoredRecord): number => {
  const byTime = timeOf(a.updatedAt) - timeOf(b.updatedAt);
  if (byTime !== 0) return byTime;
  const byDeleted = Number(!!a.deleted) - Number(!!b.deleted);
  if (byDeleted !== 0) return byDeleted;
  const byDevice = compareStrings(a.deviceId ?? "", b.deviceId ?? "");
  if (byDevice !== 0) return byDevice;
  return compareStrings(
    JSON.stringify(a.data ?? null),
    JSON.stringify(b.data ?? null)
  );
};

/** Returns the winning version of one record. */
export const mergeRecord = <T>(
  a: StoredRecord<T>,
  b: StoredRecord<T>
): StoredRecord<T> => (compareVersions(a, b) >= 0 ? a : b);

/** True when both versions are the same write. */
export const sameVersion = (a: StoredRecord, b: StoredRecord) =>
  compareVersions(a, b) === 0;

/**
 * Merges two sets of records. The result holds one winning version per
 * (collection, id), sorted by collection then id. Commutative, associative
 * and idempotent.
 */
export const mergeRecordSets = <T>(
  a: Iterable<StoredRecord<T>>,
  b: Iterable<StoredRecord<T>>
): StoredRecord<T>[] => {
  const byKey = new Map<string, StoredRecord<T>>();
  for (const set of [a, b]) {
    for (const r of set) {
      const key = recordKey(r);
      const existing = byKey.get(key);
      byKey.set(key, existing ? mergeRecord(existing, r) : r);
    }
  }
  return sortRecords([...byKey.values()]);
};

export const sortRecords = <T extends Pick<StoredRecord, "collection" | "id">>(
  records: T[]
): T[] =>
  records.sort(
    (x, y) =>
      compareStrings(x.collection, y.collection) || compareStrings(x.id, y.id)
  );

export interface IncomingPlan<T> {
  /** Incoming versions that must be written locally. */
  toWrite: StoredRecord<T>[];
  added: number;
  updated: number;
  unchanged: number;
}

/**
 * Decides which incoming records replace local ones. `local` is looked up by
 * recordKey. Incoming tombstones for records that do not exist locally are
 * still written, so the delete keeps propagating.
 */
export const planIncoming = <T>(
  local: Map<string, StoredRecord<T>>,
  incoming: Iterable<StoredRecord<T>>
): IncomingPlan<T> => {
  const plan: IncomingPlan<T> = {
    toWrite: [],
    added: 0,
    updated: 0,
    unchanged: 0,
  };
  const seen = new Map<string, StoredRecord<T>>();
  for (const r of incoming) {
    const key = recordKey(r);
    const prev = seen.get(key);
    seen.set(key, prev ? mergeRecord(prev, r) : r);
  }
  for (const [key, r] of seen) {
    const existing = local.get(key);
    if (!existing) {
      plan.toWrite.push(r);
      if (r.deleted) plan.unchanged++;
      else plan.added++;
    } else if (compareVersions(r, existing) > 0) {
      plan.toWrite.push(r);
      plan.updated++;
    } else {
      plan.unchanged++;
    }
  }
  return plan;
};

export const emptyCounts = (): MergeCounts => ({
  added: 0,
  updated: 0,
  unchanged: 0,
});

/**
 * Basic shape check for records read from files or the network. The
 * collection name must be a safe file name, because sync turns it into a path
 * in the repository. A missing deviceId (older exports) is accepted.
 */
export const isStoredRecord = (value: unknown): value is StoredRecord => {
  if (!value || typeof value !== "object") return false;
  const r = value as Record<string, unknown>;
  return (
    typeof r.collection === "string" &&
    isValidCollectionName(r.collection) &&
    typeof r.id === "string" &&
    r.id.length > 0 &&
    typeof r.updatedAt === "string" &&
    !Number.isNaN(Date.parse(r.updatedAt)) &&
    (r.deviceId === undefined || typeof r.deviceId === "string") &&
    "data" in r &&
    (r.deleted === undefined || typeof r.deleted === "boolean")
  );
};

/** Removes undefined fields so records serialise the same everywhere. */
export const normaliseRecord = <T>(r: StoredRecord<T>): StoredRecord<T> => {
  const out: StoredRecord<T> = {
    collection: r.collection,
    id: r.id,
    data: r.data,
    updatedAt: r.updatedAt,
    deviceId: r.deviceId ?? "",
  };
  if (r.deleted) out.deleted = true;
  return out;
};
