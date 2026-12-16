import "fake-indexeddb/auto";
import { openDB } from "idb";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { resetStorageForTests } from "./testing";
import {
  addGame,
  deleteGame,
  getGameById,
  getGameByUid,
  getGamesDb,
  listGames,
  mergeGames,
  mergeGameVersions,
  PortableGame,
  setGameEval,
  setGamePgn,
  toPortableGame,
} from "./games";
import { GameEval } from "@/types/eval";

beforeEach(resetStorageForTests);
afterEach(resetStorageForTests);

const baseGame = {
  pgn: "1. e4 e5 *",
  white: { name: "Me" },
  black: { name: "Bot" },
  result: "*",
};

const evalOf = (accuracy: number): GameEval =>
  ({
    positions: [],
    accuracy: { white: accuracy, black: accuracy },
    settings: { engine: "x", date: "d", depth: 10, multiPv: 2 },
  }) as unknown as GameEval;

describe("games database", () => {
  it("migrates version 1 rows lazily, giving them a uid and updatedAt", async () => {
    const v1 = await openDB("games", 1, {
      upgrade(db) {
        db.createObjectStore("games", { keyPath: "id", autoIncrement: true });
      },
    });
    await v1.add("games", { ...baseGame });
    await v1.add("games", { ...baseGame, pgn: "1. d4 *", eval: evalOf(80) });
    v1.close();

    const games = await listGames();
    expect(games).toHaveLength(2);
    for (const g of games) {
      expect(g.uid).toMatch(/^[0-9a-f-]{36}$/);
      expect(Date.parse(g.updatedAt)).not.toBeNaN();
    }
    expect(games[0].uid).not.toBe(games[1].uid);
    expect(games[1].evalUpdatedAt).toBeTruthy();
    expect(await getGameByUid(games[0].uid)).toMatchObject({ id: games[0].id });
  });

  it("uses one shared connection", async () => {
    expect(await getGamesDb()).toBe(await getGamesDb());
  });

  it("adds, evaluates and deletes games with tombstones", async () => {
    const id = await addGame(baseGame);
    const added = await getGameById(id);
    expect(added?.uid).toBeTruthy();

    await setGameEval(id, evalOf(90));
    const evaluated = await getGameById(id);
    expect(evaluated?.eval).toBeTruthy();
    expect(evaluated?.updatedAt).toBe(added?.updatedAt);
    expect(evaluated?.evalUpdatedAt).toBeTruthy();

    await deleteGame(id);
    expect(await getGameById(id)).toBeUndefined();
    expect(await listGames()).toHaveLength(0);
    const all = await listGames({ includeDeleted: true });
    expect(all[0]).toMatchObject({ uid: added?.uid, deleted: true, pgn: "" });
  });
});

describe("mergeGameVersions", () => {
  const a: PortableGame = {
    ...baseGame,
    uid: "u1",
    updatedAt: "2026-01-01T00:00:00.000Z",
    deviceId: "a",
  };

  it("keeps a local evaluation when the other side has none", () => {
    const withEval = {
      ...a,
      eval: evalOf(70),
      evalUpdatedAt: "2026-01-01T00:00:00.000Z",
    };
    const newerMeta = {
      ...a,
      updatedAt: "2026-02-01T00:00:00.000Z",
      black: { name: "Renamed" },
    };
    const merged = mergeGameVersions(withEval, newerMeta);
    expect(merged.black.name).toBe("Renamed");
    expect(merged.eval).toEqual(evalOf(70));
    expect(mergeGameVersions(newerMeta, withEval)).toEqual(merged);
  });

  it("takes the newest evaluation", () => {
    const e1 = { ...a, eval: evalOf(1), evalUpdatedAt: "2026-01-01T00:00:00Z" };
    const e2 = { ...a, eval: evalOf(2), evalUpdatedAt: "2026-03-01T00:00:00Z" };
    expect(mergeGameVersions(e1, e2).eval).toEqual(evalOf(2));
  });

  it("lets a newer delete win and drops the evaluation", () => {
    const dead: PortableGame = {
      uid: "u1",
      pgn: "",
      white: { name: "" },
      black: { name: "" },
      updatedAt: "2026-05-01T00:00:00.000Z",
      deleted: true,
    };
    const merged = mergeGameVersions({ ...a, eval: evalOf(5) }, dead);
    expect(merged.deleted).toBe(true);
    expect(merged.eval).toBeUndefined();
  });
});

describe("mergeGames", () => {
  it("adds unknown games, updates older ones and keeps newer local ones", async () => {
    const id = await addGame(baseGame);
    const local = (await getGameById(id))!;
    const portable = toPortableGame(local);

    const result = await mergeGames([
      { ...portable, updatedAt: "2000-01-01T00:00:00Z", result: "1-0" },
      {
        ...baseGame,
        pgn: "1. c4 *",
        uid: "remote-1",
        updatedAt: "2026-01-01T00:00:00Z",
      },
      { nonsense: true },
    ]);
    expect(result).toMatchObject({ added: 1, unchanged: 1, invalid: 1 });
    expect((await getGameById(id))?.result).toBe("*");

    const later = new Date(Date.now() + 60_000).toISOString();
    const second = await mergeGames([
      { ...portable, updatedAt: later, result: "0-1" },
    ]);
    expect(second.updated).toBe(1);
    expect((await getGameById(id))?.result).toBe("0-1");
    expect(await listGames()).toHaveLength(2);
  });

  it("skips duplicate games from old exports without uid", async () => {
    await addGame(baseGame);
    const result = await mergeGames([
      { ...baseGame },
      { ...baseGame, pgn: "1. f4 *" },
    ]);
    expect(result).toMatchObject({ added: 1, unchanged: 1 });
  });
});

describe("setGamePgn", () => {
  it("replaces the PGN and moves updatedAt forward", async () => {
    const id = await addGame({ ...baseGame });
    const before = await getGameById(id);
    await setGamePgn(id, "1. e4 e5 (1... c5) *");
    const after = await getGameById(id);
    expect(after?.pgn).toBe("1. e4 e5 (1... c5) *");
    expect((after?.updatedAt ?? "") > (before?.updatedAt ?? "")).toBe(true);
    expect(after?.white.name).toBe("Me");
  });

  it("refuses a deleted game", async () => {
    const id = await addGame({ ...baseGame });
    await deleteGame(id);
    await expect(setGamePgn(id, "1. d4 *")).rejects.toThrow();
  });
});
