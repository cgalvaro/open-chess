import { describe, expect, it } from "vitest";
import {
  compareVersions,
  isStoredRecord,
  mergeRecord,
  mergeRecordSets,
  planIncoming,
  recordKey,
} from "./merge";
import { StoredRecord } from "./types";

const rec = (
  id: string,
  updatedAt: string,
  data: unknown = { v: id },
  extra: Partial<StoredRecord> = {}
): StoredRecord => ({
  collection: "c",
  id,
  data,
  updatedAt,
  deviceId: "dev-a",
  ...extra,
});

const T1 = "2026-01-01T00:00:00.000Z";
const T2 = "2026-01-02T00:00:00.000Z";

describe("compareVersions", () => {
  it("prefers the later updatedAt", () => {
    expect(compareVersions(rec("x", T2), rec("x", T1))).toBeGreaterThan(0);
    expect(compareVersions(rec("x", T1), rec("x", T2))).toBeLessThan(0);
  });

  it("compares timestamps as instants, not strings", () => {
    const a = rec("x", "2026-01-01T00:00:01Z");
    const b = rec("x", "2026-01-01T00:00:00.500Z");
    expect(compareVersions(a, b)).toBeGreaterThan(0);
  });

  it("lets a tombstone win a tie", () => {
    const live = rec("x", T1);
    const dead = rec("x", T1, null, { deleted: true });
    expect(mergeRecord(live, dead)).toBe(dead);
    expect(mergeRecord(dead, live)).toBe(dead);
  });

  it("breaks ties by deviceId, then by data, in both argument orders", () => {
    const a = rec("x", T1, { v: 1 }, { deviceId: "dev-a" });
    const b = rec("x", T1, { v: 1 }, { deviceId: "dev-b" });
    expect(mergeRecord(a, b)).toBe(b);
    expect(mergeRecord(b, a)).toBe(b);

    const c = rec("x", T1, { v: 1 });
    const d = rec("x", T1, { v: 2 });
    expect(mergeRecord(c, d)).toBe(d);
    expect(mergeRecord(d, c)).toBe(d);
  });

  it("is zero only for identical writes", () => {
    expect(compareVersions(rec("x", T1), rec("x", T1))).toBe(0);
  });
});

describe("mergeRecordSets", () => {
  const local = [rec("a", T1), rec("b", T2, { v: "local" })];
  const remote = [rec("b", T1, { v: "remote" }), rec("c", T1)];

  it("is a union with last write wins per record", () => {
    const merged = mergeRecordSets(local, remote);
    expect(merged.map((r) => r.id)).toEqual(["a", "b", "c"]);
    expect(merged[1].data).toEqual({ v: "local" });
  });

  it("is commutative, associative and idempotent", () => {
    const third = [rec("a", T2, { v: "third" }), rec("d", T1)];
    const ab = mergeRecordSets(local, remote);
    expect(mergeRecordSets(remote, local)).toEqual(ab);
    expect(mergeRecordSets(mergeRecordSets(local, remote), third)).toEqual(
      mergeRecordSets(local, mergeRecordSets(remote, third))
    );
    expect(mergeRecordSets(ab, ab)).toEqual(ab);
  });

  it("keeps tombstones so deletes propagate", () => {
    const merged = mergeRecordSets(
      [rec("a", T1)],
      [rec("a", T2, null, { deleted: true })]
    );
    expect(merged).toHaveLength(1);
    expect(merged[0].deleted).toBe(true);
  });

  it("keeps records of different collections apart", () => {
    const merged = mergeRecordSets(
      [rec("a", T1)],
      [rec("a", T2, {}, { collection: "other" })]
    );
    expect(merged.map(recordKey)).toHaveLength(2);
  });
});

describe("planIncoming", () => {
  it("counts added, updated and unchanged", () => {
    const local = new Map(
      [rec("a", T1), rec("b", T2)].map((r) => [recordKey(r), r])
    );
    const plan = planIncoming(local, [
      rec("a", T2, { v: "newer" }),
      rec("b", T1, { v: "older" }),
      rec("c", T1),
      rec("d", T1, null, { deleted: true }),
    ]);
    expect(plan.added).toBe(1);
    expect(plan.updated).toBe(1);
    expect(plan.unchanged).toBe(2);
    expect(plan.toWrite.map((r) => r.id).sort()).toEqual(["a", "c", "d"]);
  });

  it("collapses duplicates in the incoming set", () => {
    const plan = planIncoming(new Map(), [
      rec("a", T1, { v: 1 }),
      rec("a", T2, { v: 2 }),
    ]);
    expect(plan.toWrite).toHaveLength(1);
    expect(plan.toWrite[0].data).toEqual({ v: 2 });
  });
});

describe("isStoredRecord", () => {
  it("accepts valid records and rejects malformed ones", () => {
    expect(isStoredRecord(rec("a", T1))).toBe(true);
    expect(isStoredRecord({ ...rec("a", T1), updatedAt: "nope" })).toBe(false);
    expect(isStoredRecord({ ...rec("a", T1), id: "" })).toBe(false);
    expect(isStoredRecord({ collection: "c", id: "a" })).toBe(false);
    expect(isStoredRecord(null)).toBe(false);
  });
});
