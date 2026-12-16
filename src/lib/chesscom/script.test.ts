import "fake-indexeddb/auto";
import {
  mkdtemp,
  readdir,
  readFile,
  rm,
  writeFile,
  mkdir,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { getGameByUid, listGames, mergeGames } from "@/lib/storage/games";
import { resetStorageForTests } from "@/lib/storage/testing";
import { parseGameFile, serialiseGameFile } from "@/lib/sync/layout";
import { mapChessComGame } from "./mapGame";
import {
  blitzLoss,
  dailyDraw,
  fakeFetch,
  OWNER,
  rapidWin,
  standardRoutes,
  uuids,
  variantGame,
} from "./fixtures";

interface ScriptModule {
  run: (
    env: Record<string, string | undefined>,
    deps?: { fetchImpl?: typeof fetch; wait?: (ms: number) => Promise<void> }
  ) => Promise<{ created: number; existing: number; skipped: number }>;
  mapGame: (raw: unknown, owner: string) => unknown;
  serialiseGameFile: (game: unknown) => string;
  safeFolder: (folder: string | undefined) => string;
}

const loadScript = async (): Promise<ScriptModule> => {
  const file = path.resolve(process.cwd(), "scripts/fetch-chesscom.mjs");
  return import(/* @vite-ignore */ pathToFileURL(file).href);
};

let dir: string;
beforeEach(async () => {
  await resetStorageForTests();
  dir = await mkdtemp(path.join(tmpdir(), "chesscom-"));
});
afterEach(async () => {
  await resetStorageForTests();
  await rm(dir, { recursive: true, force: true });
});

const wait = async () => {};

describe("scripts/fetch-chesscom.mjs", () => {
  it("maps and serialises exactly like the library and the sync layout", async () => {
    const script = await loadScript();
    for (const raw of [rapidWin, blitzLoss, dailyDraw, variantGame]) {
      const lib = mapChessComGame(raw, OWNER);
      expect(script.mapGame(raw, OWNER)).toEqual(lib);
      if (lib) {
        expect(script.serialiseGameFile(lib)).toBe(
          serialiseGameFile(lib, false)
        );
      }
    }
  });

  it("does nothing without a username", async () => {
    const script = await loadScript();
    const { fetch, calls } = fakeFetch({});
    const res = await script.run(
      { CHESSCOM_USERNAME: " ", SYNC_ROOT: dir },
      { fetchImpl: fetch, wait }
    );
    expect(res.created).toBe(0);
    expect(calls).toHaveLength(0);
    expect(await readdir(dir)).toEqual([]);
  });

  it("writes one file per standard game that the app merge code accepts", async () => {
    const script = await loadScript();
    const { fetch } = fakeFetch(standardRoutes());
    const env = {
      CHESSCOM_USERNAME: OWNER,
      SYNC_ROOT: dir,
      CHESSCOM_MONTHS: "3",
    };
    const res = await script.run(env, { fetchImpl: fetch, wait });
    expect(res).toMatchObject({ created: 4, existing: 0, skipped: 2 });

    const gamesDir = path.join(dir, "progress", "games");
    const files = (await readdir(gamesDir)).sort();
    expect(files).toHaveLength(4);
    expect(files).toContain(`chesscom-${uuids.A}.json`);

    const games = [];
    for (const f of files) {
      const uid = f.replace(/\.json$/, "");
      games.push(
        parseGameFile(uid, await readFile(path.join(gamesDir, f), "utf8"))
      );
    }
    const counts = await mergeGames(games, "sync");
    expect(counts).toMatchObject({ added: 4, invalid: 0 });
    expect(await listGames()).toHaveLength(4);
    const stored = await getGameByUid(`chesscom-${uuids.C}`);
    expect(stored).toMatchObject({ ownerResult: "draw", timeClass: "daily" });

    // Merging the same files again changes nothing.
    expect(await mergeGames(games, "sync")).toMatchObject({
      added: 0,
      updated: 0,
      unchanged: 4,
    });
  });

  it("never overwrites an existing file, such as a tombstone", async () => {
    const script = await loadScript();
    const gamesDir = path.join(dir, "progress", "games");
    await mkdir(gamesDir, { recursive: true });
    const tombstone = path.join(gamesDir, `chesscom-${uuids.A}.json`);
    const content = JSON.stringify({
      format: "chess.daro-game",
      schemaVersion: 1,
      game: {
        uid: `chesscom-${uuids.A}`,
        deleted: true,
        updatedAt: "2030-01-01T00:00:00.000Z",
      },
    });
    await writeFile(tombstone, content);
    const { fetch } = fakeFetch(standardRoutes());
    const res = await script.run(
      { CHESSCOM_USERNAME: OWNER, SYNC_ROOT: dir },
      { fetchImpl: fetch, wait }
    );
    expect(res).toMatchObject({ created: 3, existing: 1 });
    expect(await readFile(tombstone, "utf8")).toBe(content);
  });

  it("uses SYNC_FOLDER, limits months and games, and rejects unsafe folders", async () => {
    const script = await loadScript();
    const { fetch, calls } = fakeFetch(standardRoutes());
    const res = await script.run(
      {
        CHESSCOM_USERNAME: OWNER,
        SYNC_ROOT: dir,
        SYNC_FOLDER: "data/chess",
        CHESSCOM_MONTHS: "1",
        CHESSCOM_MAX_GAMES: "2",
      },
      { fetchImpl: fetch, wait }
    );
    expect(res.created).toBe(2);
    expect(calls).toHaveLength(2);
    expect(
      await readdir(path.join(dir, "data", "chess", "games"))
    ).toHaveLength(2);
    expect(() => script.safeFolder("../x")).toThrow();
    expect(() => script.safeFolder("a/../b")).toThrow();
    expect(script.safeFolder("/progress/")).toBe("progress");
    expect(script.safeFolder(undefined)).toBe("progress");
  });

  it("retries on 429 and fails clearly on an unknown user", async () => {
    const script = await loadScript();
    const url = "https://api.chess.com/pub/player/casey_rook/games/archives";
    const routes = standardRoutes();
    const flaky = fakeFetch({
      ...routes,
      [url]: [{ status: 429, headers: { "retry-after": "1" } }, routes[url]],
    });
    const res = await script.run(
      { CHESSCOM_USERNAME: OWNER, SYNC_ROOT: dir },
      { fetchImpl: flaky.fetch, wait }
    );
    expect(res.created).toBe(4);

    await expect(
      script.run(
        { CHESSCOM_USERNAME: "nobody_here", SYNC_ROOT: dir },
        { fetchImpl: fakeFetch({}).fetch, wait }
      )
    ).rejects.toThrow(/404/);
  });
});
