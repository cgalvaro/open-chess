/**
 * One record of progress data. Every feature stores its data as records in a
 * named collection. Records are merged across devices one by one with "last
 * write wins" on updatedAt (see merge.ts).
 */
export interface StoredRecord<T = unknown> {
  /** Collection name, for example "puzzleAttempts". */
  collection: string;
  /** Unique id inside the collection. Use newId() for history records. */
  id: string;
  /** Feature data. Must be JSON serialisable. Null on tombstones. */
  data: T;
  /** ISO 8601 timestamp of the last write, in UTC. */
  updatedAt: string;
  /** Device that made the last write. */
  deviceId: string;
  /** True when the record was deleted. Deletes are kept as tombstones. */
  deleted?: boolean;
}

export type RecordChangeOrigin = "local" | "sync" | "import" | "erase";

export interface RecordChange {
  collection: string;
  ids: string[];
  origin: RecordChangeOrigin;
}

export interface MergeCounts {
  added: number;
  updated: number;
  unchanged: number;
}
