import { useEffect, useState } from "react";
import { subscribeRecords } from "./events";
import { getRecord, listRecords } from "./records";
import { Collection } from "./collections";
import { StoredRecord } from "./types";

type CollectionRef<T> = string | Collection<T>;

const nameOf = <T>(c: CollectionRef<T>) => (typeof c === "string" ? c : c.name);

export interface RecordsState<T> {
  /** Live records (tombstones excluded), sorted by id. */
  records: StoredRecord<T>[];
  /** True until the first read finished. */
  loading: boolean;
  error: Error | null;
}

/**
 * All live records of a collection. Re-renders when the collection changes in
 * this tab, in another tab, or through sync and import.
 */
export const useRecords = <T>(
  collection: CollectionRef<T>
): RecordsState<T> => {
  const name = nameOf(collection);
  const [state, setState] = useState<RecordsState<T>>({
    records: [],
    loading: true,
    error: null,
  });

  useEffect(() => {
    let active = true;
    let version = 0;
    const load = () => {
      const current = ++version;
      listRecords<T>(name)
        .then((records) => {
          if (active && current === version) {
            setState({ records, loading: false, error: null });
          }
        })
        .catch((error: unknown) => {
          if (active && current === version) {
            setState((prev) => ({
              ...prev,
              loading: false,
              error: error instanceof Error ? error : new Error(String(error)),
            }));
          }
        });
    };
    load();
    const unsubscribe = subscribeRecords(load, name);
    return () => {
      active = false;
      unsubscribe();
    };
  }, [name]);

  return state;
};

export interface RecordState<T> {
  record: StoredRecord<T> | undefined;
  data: T | undefined;
  loading: boolean;
  error: Error | null;
}

/** One record by id. Re-renders when that record changes. */
export const useRecord = <T>(
  collection: CollectionRef<T>,
  id: string | undefined
): RecordState<T> => {
  const name = nameOf(collection);
  const [state, setState] = useState<RecordState<T>>({
    record: undefined,
    data: undefined,
    loading: true,
    error: null,
  });

  useEffect(() => {
    if (!id) {
      setState({
        record: undefined,
        data: undefined,
        loading: false,
        error: null,
      });
      return;
    }
    let active = true;
    let version = 0;
    const load = () => {
      const current = ++version;
      getRecord<T>(name, id)
        .then((record) => {
          if (active && current === version) {
            setState({
              record,
              data: record?.data,
              loading: false,
              error: null,
            });
          }
        })
        .catch((error: unknown) => {
          if (active && current === version) {
            setState((prev) => ({
              ...prev,
              loading: false,
              error: error instanceof Error ? error : new Error(String(error)),
            }));
          }
        });
    };
    load();
    const unsubscribe = subscribeRecords((change) => {
      if (change.ids.includes(id)) load();
    }, name);
    return () => {
      active = false;
      unsubscribe();
    };
  }, [name, id]);

  return state;
};
