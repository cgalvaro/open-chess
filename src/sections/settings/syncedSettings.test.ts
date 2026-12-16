import "fake-indexeddb/auto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  createMemoryStorage,
  resetStorageForTests,
} from "@/lib/storage/testing";
import {
  buildExport,
  importExport,
  parseExport,
  serialiseExport,
} from "@/lib/storage/exportImport";
import { putRecord } from "@/lib/storage/records";
import { FakeGitHubApi } from "@/lib/sync/fakeGitHubApi";
import { DEFAULT_SYNC_CONFIG, saveSyncConfig } from "@/lib/sync/config";
import { refreshSyncStatus, syncNow } from "@/lib/sync/service";
import { NOTATION_STORAGE_KEY } from "@/theme/notation";
import { getAccountUsername, setAccountUsername } from "./accountsStore";
import {
  ACCOUNTS_SETTINGS_ID,
  reconcileSettings,
  settingsRecords,
} from "./syncedSettings";

// Invented names only.
const OWNER = "Casey_Test";
const OWNER_LICHESS = "casey_fixture";

/** A fresh browser: empty IndexedDB and an empty localStorage. */
const newDevice = async () => {
  await resetStorageForTests();
  vi.stubGlobal("localStorage", createMemoryStorage());
};

beforeEach(newDevice);
afterEach(async () => {
  vi.unstubAllGlobals();
  await resetStorageForTests();
});

const accountsRecord = async () =>
  (await settingsRecords.get(ACCOUNTS_SETTINGS_ID))?.data;

describe("settings records", () => {
  it("round trips usernames and appearance through export and import", async () => {
    setAccountUsername("chesscom", OWNER);
    setAccountUsername("lichess", OWNER_LICHESS);
    localStorage.setItem(NOTATION_STORAGE_KEY, JSON.stringify("letters"));
    saveSyncConfig({ ...DEFAULT_SYNC_CONFIG, token: "secret-token-value" });
    await reconcileSettings();
    const text = serialiseExport(await buildExport());
    expect(text).not.toContain("secret-token-value");

    await newDevice();
    await importExport(parseExport(text));
    await reconcileSettings();
    expect(getAccountUsername("chesscom")).toBe(OWNER);
    expect(getAccountUsername("lichess")).toBe(OWNER_LICHESS);
    expect(localStorage.getItem(NOTATION_STORAGE_KEY)).toBe(
      JSON.stringify("letters")
    );
  });

  it("imports an old export without settings and keeps local names", async () => {
    const old = {
      format: "chess.daro-export",
      schemaVersion: 1,
      exportedAt: "2026-12-01T00:00:00.000Z",
      deviceId: "old",
      records: [
        {
          collection: "activity",
          id: "2026-12-01",
          data: { puzzles: 2 },
          updatedAt: "2026-12-01T00:00:00.000Z",
          deviceId: "old",
        },
      ],
      games: [],
    };
    setAccountUsername("chesscom", OWNER);
    const summary = await importExport(parseExport(JSON.stringify(old)));
    expect(summary.records.added).toBe(1);
    await reconcileSettings();
    expect(getAccountUsername("chesscom")).toBe(OWNER);
    expect(await accountsRecord()).toMatchObject({ chesscom: OWNER });
  });

  it("never writes a record from a browser with nothing set", async () => {
    await reconcileSettings();
    expect(await settingsRecords.get(ACCOUNTS_SETTINGS_ID)).toBeUndefined();
  });

  it("merges on first contact instead of dropping a local name", async () => {
    setAccountUsername("lichess", OWNER_LICHESS);
    await putRecord("settings", ACCOUNTS_SETTINGS_ID, {
      v: 1,
      kind: "accounts",
      chesscom: OWNER,
      lichess: null,
    });
    await reconcileSettings();
    expect(getAccountUsername("chesscom")).toBe(OWNER);
    expect(getAccountUsername("lichess")).toBe(OWNER_LICHESS);
    expect(await accountsRecord()).toMatchObject({
      chesscom: OWNER,
      lichess: OWNER_LICHESS,
    });
  });

  it("shares a cleared name once the browser has synced the group", async () => {
    setAccountUsername("chesscom", OWNER);
    await reconcileSettings();
    setAccountUsername("chesscom", "");
    await reconcileSettings();
    expect(await accountsRecord()).toMatchObject({
      chesscom: null,
      lichess: null,
    });
  });

  it("carries usernames to a second device through GitHub sync", async () => {
    const api = new FakeGitHubApi();
    vi.stubGlobal("fetch", api.fetch);
    const connect = () => {
      saveSyncConfig({
        ...DEFAULT_SYNC_CONFIG,
        enabled: true,
        owner: api.owner,
        repo: api.repo,
        token: api.token,
      });
      refreshSyncStatus();
    };

    connect();
    setAccountUsername("chesscom", OWNER);
    await reconcileSettings();
    expect((await syncNow()).phase).toBe("ok");
    for (const file of api.files().values()) {
      expect(file.content).not.toContain(api.token);
    }

    // Second device, which already saved its Lichess name.
    await newDevice();
    vi.stubGlobal("fetch", api.fetch);
    connect();
    setAccountUsername("lichess", OWNER_LICHESS);
    expect((await syncNow()).phase).toBe("ok");
    await reconcileSettings();
    expect(getAccountUsername("chesscom")).toBe(OWNER);
    expect(getAccountUsername("lichess")).toBe(OWNER_LICHESS);
    expect((await syncNow()).phase).toBe("ok");

    // Back on a third fresh device, both names arrive.
    await newDevice();
    vi.stubGlobal("fetch", api.fetch);
    connect();
    expect((await syncNow()).phase).toBe("ok");
    await reconcileSettings();
    expect(getAccountUsername("chesscom")).toBe(OWNER);
    expect(getAccountUsername("lichess")).toBe(OWNER_LICHESS);
  });
});
