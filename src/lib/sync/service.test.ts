import "fake-indexeddb/auto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  createMemoryStorage,
  resetStorageForTests,
} from "@/lib/storage/testing";
import { getRecord, listAllRecords, putRecord } from "@/lib/storage/records";
import { addGame, listGames } from "@/lib/storage/games";
import { FakeGitHubApi } from "./fakeGitHubApi";
import {
  DEFAULT_SYNC_CONFIG,
  loadSyncConfig,
  saveSyncConfig,
  SYNC_CONFIG_KEY,
} from "./config";
import {
  disconnectSync,
  getSyncStatus,
  refreshSyncStatus,
  syncNow,
  testSyncConnection,
} from "./service";
import { parseRecordsFile, serialiseRecordsFile } from "./layout";

let api: FakeGitHubApi;

beforeEach(async () => {
  await resetStorageForTests();
  vi.stubGlobal("localStorage", createMemoryStorage());
  api = new FakeGitHubApi();
  vi.stubGlobal("fetch", api.fetch);
  saveSyncConfig({
    ...DEFAULT_SYNC_CONFIG,
    enabled: true,
    owner: api.owner,
    repo: api.repo,
    token: api.token,
  });
  refreshSyncStatus();
});

afterEach(async () => {
  vi.unstubAllGlobals();
  await resetStorageForTests();
});

describe("sync service", () => {
  it("is off until configured", async () => {
    localStorage.removeItem(SYNC_CONFIG_KEY);
    refreshSyncStatus();
    expect(getSyncStatus().phase).toBe("off");
    expect((await syncNow()).phase).toBe("off");
    expect(api.calls).toHaveLength(0);
  });

  it("pushes local data, pulls remote changes and reports status", async () => {
    await putRecord("activity", "2026-12-01", { puzzles: 3 });
    await addGame({
      pgn: "1. e4 *",
      white: { name: "Me" },
      black: { name: "Bot" },
    });

    const first = await syncNow();
    expect(first).toMatchObject({
      phase: "ok",
      pushed: 2,
      message: "Up to date.",
    });
    expect(first.lastSyncAt).toBeTruthy();
    const files = api.files();
    expect(
      [...files.keys()].filter((p) => p.startsWith("open-chess/"))
    ).toHaveLength(2);
    // Both files went up in one commit.
    expect(api.history()[0].message).toMatch(/^Sync 2 files from device /);

    // Another device adds a record to the same file.
    const path = "open-chess/records/activity.json";
    const remote = parseRecordsFile("activity", files.get(path)!.content);
    remote.push({
      collection: "activity",
      id: "2026-12-02",
      data: { puzzles: 5 },
      updatedAt: "2026-12-02T08:00:00.000Z",
      deviceId: "other",
    });
    api.commitFiles("main", {
      [path]: serialiseRecordsFile("activity", remote),
    });

    const second = await syncNow();
    expect(second).toMatchObject({ phase: "ok", pulled: 1, pushed: 0 });
    expect((await getRecord("activity", "2026-12-02"))?.data).toEqual({
      puzzles: 5,
    });
    expect(await listAllRecords()).toHaveLength(2);
    expect(await listGames()).toHaveLength(1);
  });

  it("reports a bad token without touching local data", async () => {
    saveSyncConfig({ ...loadSyncConfig(), token: "wrong" });
    await putRecord("activity", "d", 1);
    const s = await syncNow();
    expect(s).toMatchObject({ phase: "error", errorKind: "auth" });
    expect(s.message).toMatch(/rejected the token/);
    expect(await getRecord("activity", "d")).toBeTruthy();
  });

  it("tests the connection and forgets the token on disconnect", async () => {
    expect(await testSyncConnection(loadSyncConfig())).toMatch(/Connected/);
    await disconnectSync();
    expect(localStorage.getItem(SYNC_CONFIG_KEY)).toBeNull();
    expect(loadSyncConfig().token).toBe("");
    expect(getSyncStatus().phase).toBe("off");
  });

  it("shares one run between concurrent calls", async () => {
    await putRecord("activity", "d", 1);
    const [a, b] = await Promise.all([syncNow(), syncNow()]);
    expect(a.phase).toBe("ok");
    expect(b.phase).toBe("ok");
    const refUpdates = api.calls.filter((c) => c.method === "PATCH");
    expect(refUpdates).toHaveLength(1);
  });
});
