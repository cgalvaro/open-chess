import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import { isStoredRecord } from "./merge";
import { putMany, listRecords } from "./records";
import { isPortableGame, mergeGames, listGames } from "./games";
import { resetStorageForTests } from "./testing";

beforeEach(async () => {
  await resetStorageForTests();
});

describe("untrusted records", () => {
  it("rejects collection names that are not safe repository file names", () => {
    const base = {
      id: "1",
      data: {},
      updatedAt: "2026-01-01T00:00:00Z",
      deviceId: "d",
    };
    expect(isStoredRecord({ ...base, collection: "../../.github/x" })).toBe(
      false
    );
    expect(isStoredRecord({ ...base, collection: "a/b" })).toBe(false);
    expect(isStoredRecord({ ...base, collection: "puzzleAttempts" })).toBe(
      true
    );
  });

  it("accepts records from older exports that have no deviceId", async () => {
    const r = await putMany([
      {
        collection: "activity",
        id: "2026-01-01",
        data: { n: 1 },
        updatedAt: "2026-01-01T00:00:00Z",
      },
    ]);
    expect(r.invalid).toBe(0);
    expect(r.added).toBe(1);
    expect((await listRecords("activity"))[0].deviceId).toBe("");
  });

  it("rejects games whose uid could escape the games folder", async () => {
    const bad = {
      uid: "../../x",
      pgn: "1. e4 *",
      white: { name: "a" },
      black: { name: "b" },
      updatedAt: "2026-01-01T00:00:00Z",
    };
    expect(isPortableGame(bad)).toBe(false);
    const res = await mergeGames([bad]);
    expect(res.invalid).toBe(1);
    expect(await listGames()).toHaveLength(0);
  });
});
