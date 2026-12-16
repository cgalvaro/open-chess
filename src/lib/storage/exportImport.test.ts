import "fake-indexeddb/auto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createMemoryStorage, resetStorageForTests } from "./testing";
import {
  buildExport,
  describeImport,
  EXPORT_FORMAT,
  ImportError,
  importExport,
  parseExport,
  serialiseExport,
} from "./exportImport";
import {
  clearAllRecords,
  deleteRecord,
  getRecord,
  listAllRecords,
  putRecord,
} from "./records";
import {
  addGame,
  clearAllGames,
  listGames,
  setGameEval,
  StoredGame,
  toPortableGame,
} from "./games";
import { GameEval } from "@/types/eval";
import { COLLECTIONS, isValidCollectionName } from "./collections";
import { mergeRecordSets } from "./merge";
import { StoredRecord } from "./types";

beforeEach(resetStorageForTests);
afterEach(resetStorageForTests);

const seed = async () => {
  await putRecord("ratingEvents", "e1", { delta: 12 });
  await putRecord("activity", "2026-12-01", { puzzles: 3 });
  await putRecord("settings", "board", { coords: true, name: "Café ♞" });
  await putRecord("activity", "2026-11-30", { puzzles: 1 });
  await deleteRecord("activity", "2026-11-30");
  const id = await addGame({
    pgn: '[White "Zoë"]\n\n1. e4 *',
    white: { name: "Zoë" },
    black: { name: "Bot" },
  });
  await setGameEval(id, { positions: [] } as unknown as GameEval);
};

describe("export and import", () => {
  it("round-trips every record, tombstone, game and evaluation", async () => {
    await seed();
    const file = await buildExport();
    expect(file.format).toBe(EXPORT_FORMAT);
    expect(file.records).toHaveLength(4);
    expect(file.games).toHaveLength(1);
    expect(file.games[0]).not.toHaveProperty("id");

    const text = serialiseExport(file);
    const recordsBefore = await listAllRecords();
    const gamesBefore = await listGames({ includeDeleted: true });

    await clearAllRecords();
    await clearAllGames();
    const summary = await importExport(parseExport(text));
    expect(summary.records).toMatchObject({
      added: 3,
      unchanged: 1,
      invalid: 0,
    });
    expect(summary.games).toMatchObject({ added: 1 });

    const sortById = <T extends { id: unknown }>(xs: T[]) =>
      [...xs].sort((a, b) => String(a.id).localeCompare(String(b.id)));
    expect(sortById(await listAllRecords())).toEqual(sortById(recordsBefore));
    const gamesAfter = await listGames({ includeDeleted: true });
    const portable = (g: StoredGame) =>
      toPortableGame(g, { includeEval: true });
    expect(gamesAfter.map(portable)).toEqual(gamesBefore.map(portable));
    expect((await getRecord("settings", "board"))?.data).toEqual({
      coords: true,
      name: "Café ♞",
    });
  });

  it("imports twice without duplicating anything", async () => {
    await seed();
    const file = parseExport(serialiseExport(await buildExport()));
    const summary = await importExport(file);
    expect(summary.records.added + summary.records.updated).toBe(0);
    expect(summary.games.added + summary.games.updated).toBe(0);
    expect(describeImport(summary)).toMatch(/Nothing new/);
    expect(await listGames()).toHaveLength(1);
  });

  it("merges instead of overwriting newer local data", async () => {
    await seed();
    const file = await buildExport();
    await putRecord("settings", "board", { coords: false });
    await putRecord("activity", "2026-12-02", { puzzles: 9 });

    const summary = await importExport(file);
    expect((await getRecord("settings", "board"))?.data).toEqual({
      coords: false,
    });
    expect(await getRecord("activity", "2026-12-02")).toBeTruthy();
    expect(summary.records.updated).toBe(0);
  });

  it("updates older local data and says so", async () => {
    await putRecord("settings", "board", { coords: false });
    const file = await buildExport();
    file.records[0] = {
      ...file.records[0],
      data: { coords: true },
      updatedAt: new Date(Date.now() + 60_000).toISOString(),
    };
    const summary = await importExport(file);
    expect(summary.records.updated).toBe(1);
    expect(summary.byCollection.settings.updated).toBe(1);
    expect(describeImport(summary)).toBe("Updated 1 record.");
  });

  it("rejects files that are not exports", () => {
    expect(() => parseExport("not json")).toThrow(ImportError);
    expect(() => parseExport("{}")).toThrow(/not an Open Chess export/);
    expect(() =>
      parseExport(
        JSON.stringify({
          format: EXPORT_FORMAT,
          schemaVersion: 99,
          records: [],
          games: [],
        })
      )
    ).toThrow(/newer version/);
  });

  it("never contains the sync token", async () => {
    vi.stubGlobal("localStorage", createMemoryStorage());
    localStorage.setItem(
      "chessdaro-sync-config",
      JSON.stringify({ token: "github_pat_SECRET" })
    );
    await seed();
    expect(serialiseExport(await buildExport())).not.toContain("SECRET");
    vi.unstubAllGlobals();
  });
});

describe("play session and lesson resume records", () => {
  it("are reserved collection names", () => {
    expect(COLLECTIONS.playSession).toBe("playSession");
    expect(COLLECTIONS.lessonProgress).toBe("lessonProgress");
    for (const name of Object.values(COLLECTIONS)) {
      expect(isValidCollectionName(name)).toBe(true);
    }
  });

  it("travel through export and import, the session tombstone included", async () => {
    await putRecord(COLLECTIONS.playSession, "current", { v: 1, moves: 4 });
    await putRecord(COLLECTIONS.lessonProgress, "position:l1", {
      v: 1,
      kind: "position",
      lessonId: "l1",
      lineIndex: 1,
      stepIndex: 2,
      at: "2026-12-01T10:00:00.000Z",
    });
    const text = serialiseExport(await buildExport());
    await deleteRecord(COLLECTIONS.playSession, "current");
    const ended = serialiseExport(await buildExport());

    await clearAllRecords();
    await importExport(parseExport(text));
    expect((await getRecord(COLLECTIONS.playSession, "current"))?.data).toEqual(
      { v: 1, moves: 4 }
    );
    expect(
      (await getRecord(COLLECTIONS.lessonProgress, "position:l1"))?.data
    ).toMatchObject({ lineIndex: 1, stepIndex: 2 });

    // The later export carries the end of the game: it is not resumed.
    await importExport(parseExport(ended));
    expect(await getRecord(COLLECTIONS.playSession, "current")).toBeUndefined();
  });

  it("merge latest wins between two devices", () => {
    const at = (iso: string, deviceId: string, step: number) =>
      ({
        collection: COLLECTIONS.lessonProgress,
        id: "position:l1",
        data: { kind: "position", lessonId: "l1", stepIndex: step },
        updatedAt: iso,
        deviceId,
      }) as StoredRecord<unknown>;
    const a = [at("2026-12-01T10:00:00.000Z", "dev-a", 3)];
    const b = [at("2026-12-01T11:00:00.000Z", "dev-b", 1)];
    const ab = mergeRecordSets(a, b);
    const ba = mergeRecordSets(b, a);
    expect(ab).toEqual(ba);
    expect(ab).toHaveLength(1);
    expect((ab[0].data as { stepIndex: number }).stepIndex).toBe(1);
  });
});
