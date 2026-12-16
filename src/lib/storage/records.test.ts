import "fake-indexeddb/auto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { resetStorageForTests } from "./testing";
import {
  clearAllRecords,
  deleteRecord,
  getRecord,
  listAllRecords,
  listRecords,
  putMany,
  putRecord,
} from "./records";
import { subscribeRecords } from "./events";
import { defineCollection } from "./collections";
import { getProgressDb } from "./db";
import { RecordChange } from "./types";

beforeEach(resetStorageForTests);
afterEach(resetStorageForTests);

describe("record store", () => {
  it("puts, gets, lists and deletes with tombstones", async () => {
    const r = await putRecord("notes", "n1", { text: "hello" });
    expect(r.deviceId).toBeTruthy();
    expect(Date.parse(r.updatedAt)).not.toBeNaN();

    expect((await getRecord("notes", "n1"))?.data).toEqual({ text: "hello" });
    await putRecord("notes", "n2", { text: "two" });
    await putRecord("other", "n1", { text: "other" });
    expect((await listRecords("notes")).map((x) => x.id)).toEqual(["n1", "n2"]);

    await deleteRecord("notes", "n1");
    expect(await getRecord("notes", "n1")).toBeUndefined();
    expect(await listRecords("notes")).toHaveLength(1);
    const withDeleted = await listRecords("notes", { includeDeleted: true });
    expect(withDeleted.find((x) => x.id === "n1")?.deleted).toBe(true);
  });

  it("always moves updatedAt forward, even if the clock goes back", async () => {
    const first = await putRecord("c", "x", 1);
    const future = new Date(Date.parse(first.updatedAt) + 60_000);
    await putMany([{ ...first, updatedAt: future.toISOString(), data: 2 }]);
    const second = await putRecord("c", "x", 3);
    expect(Date.parse(second.updatedAt)).toBeGreaterThan(future.getTime());
  });

  it("reuses one connection", async () => {
    const a = await getProgressDb();
    await putRecord("c", "x", 1);
    const b = await getProgressDb();
    expect(a).toBe(b);
  });

  it("merges incoming records with putMany instead of overwriting", async () => {
    const local = await putRecord("c", "x", "local");
    const older = {
      ...local,
      data: "older",
      updatedAt: "2000-01-01T00:00:00.000Z",
      deviceId: "other",
    };
    const fresh = {
      collection: "c",
      id: "y",
      data: "new",
      updatedAt: "2000-01-01T00:00:00.000Z",
      deviceId: "other",
    };
    const result = await putMany([older, fresh, { junk: true }]);
    expect(result.added).toBe(1);
    expect(result.unchanged).toBe(1);
    expect(result.invalid).toBe(1);
    expect((await getRecord("c", "x"))?.data).toBe("local");
    expect((await getRecord("c", "y"))?.data).toBe("new");
  });

  it("notifies subscribers with the origin of the change", async () => {
    const seen: RecordChange[] = [];
    const unsubscribe = subscribeRecords((c) => seen.push(c), "c");
    await putRecord("c", "x", 1);
    await putRecord("not-c", "x", 1);
    await putMany([
      {
        collection: "c",
        id: "z",
        data: 1,
        updatedAt: new Date().toISOString(),
        deviceId: "d",
      },
    ]);
    unsubscribe();
    await putRecord("c", "after", 1);
    expect(seen).toEqual([
      { collection: "c", ids: ["x"], origin: "local" },
      { collection: "c", ids: ["z"], origin: "sync" },
    ]);
  });

  it("clears everything", async () => {
    await putRecord("a", "1", 1);
    await putRecord("b", "1", 1);
    const listener = vi.fn();
    const unsubscribe = subscribeRecords(listener);
    await clearAllRecords();
    unsubscribe();
    expect(await listAllRecords()).toEqual([]);
    expect(listener).toHaveBeenCalledTimes(2);
  });
});

describe("defineCollection", () => {
  type Attempt = { puzzleId: string; solved: boolean };
  const attempts = defineCollection<Attempt>("puzzleAttempts");

  it("adds history records with unique ids", async () => {
    const a = await attempts.add({ puzzleId: "p1", solved: true });
    const b = await attempts.add({ puzzleId: "p1", solved: false });
    expect(a.id).not.toBe(b.id);
    const many = await attempts.addMany([
      { puzzleId: "p2", solved: true },
      { puzzleId: "p3", solved: true },
    ]);
    expect(many).toHaveLength(2);
    expect(await attempts.list()).toHaveLength(4);
    await attempts.remove(a.id);
    expect(await attempts.get(a.id)).toBeUndefined();
  });

  it("rejects invalid names", () => {
    expect(() => defineCollection("has space")).toThrow();
    expect(() => defineCollection("")).toThrow();
  });
});
