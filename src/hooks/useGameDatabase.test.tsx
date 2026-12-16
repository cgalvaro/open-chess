// @vitest-environment jsdom
import "fake-indexeddb/auto";
import { Chess } from "chess.js";
import { Provider, createStore } from "jotai";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as storageGames from "@/lib/storage/games";
import { resetStorageForTests } from "@/lib/storage/testing";
import { EngineName } from "@/types/enums";
import type { GameEval } from "@/types/eval";

const router = vi.hoisted(() => ({
  query: {} as Record<string, string | string[]>,
}));
vi.mock("next/router", () => ({ useRouter: () => router }));

import { useGameDatabase } from "./useGameDatabase";

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

type Db = ReturnType<typeof useGameDatabase>;

const settle = () =>
  act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 20));
  });

/** Mounts one probe per argument, all in one jotai store. */
const mount = async (...args: (boolean | undefined)[]) => {
  const store = createStore();
  const handles = args.map(() => ({}) as { current: Db });
  const probes = args.map((arg, i) => () => {
    handles[i].current = useGameDatabase(arg);
    return null;
  });
  const root = createRoot(document.createElement("div"));
  // New elements on every render, so a rerender reads the router again.
  const render = () =>
    act(async () => {
      root.render(
        <Provider store={store}>
          {probes.map((Probe, i) => (
            <Probe key={i} />
          ))}
        </Provider>
      );
    });
  await render();
  await settle();
  return {
    handles,
    rerender: async () => {
      await render();
      await settle();
    },
    unmount: () => act(async () => root.unmount()),
  };
};

const someEval = (): GameEval => ({
  positions: [],
  accuracy: { white: 90, black: 80 },
  settings: {
    engine: EngineName.Stockfish18Lite,
    depth: 14,
    multiPv: 3,
    date: "2026-01-01",
  },
});

const gameWith = (...sans: string[]) => {
  const game = new Chess();
  for (const san of sans) game.move(san);
  return game;
};

beforeEach(async () => {
  router.query = {};
  await resetStorageForTests();
});
afterEach(async () => {
  await resetStorageForTests();
});

describe("useGameDatabase", () => {
  it("becomes ready and loads nothing without the fetch flag", async () => {
    const t = await mount(undefined);
    expect(t.handles[0].current.isReady).toBe(true);
    await act(async () => {
      await t.handles[0].current.addGame(gameWith("e4"));
    });
    await settle();
    expect(t.handles[0].current.games).toEqual([]);
    await t.unmount();
  });

  it("shares the fetch flag with every instance, and the live list", async () => {
    const t = await mount(undefined, true);
    const [plain, list] = t.handles;
    let id = 0;
    await act(async () => {
      id = await plain.current.addGame(gameWith("e4"));
    });
    await settle();
    expect(plain.current.games.map((g) => g.id)).toEqual([id]);
    expect(list.current.games.map((g) => g.id)).toEqual([id]);

    await act(async () => {
      await plain.current.setGameEval(id, someEval());
    });
    await settle();
    expect(list.current.games[0].eval).toBeDefined();

    await act(async () => {
      await plain.current.deleteGame(id);
    });
    await settle();
    expect(list.current.games).toEqual([]);
    await t.unmount();
  });

  it("stores the tree PGN, or the chess.js PGN when the given one does not read", async () => {
    const t = await mount(true);
    const db = t.handles[0].current;
    const pgn = '[Event "Test"]\n\n1. e4 e5 (1... c5 { Sicilian }) 2. Nf3 *';
    let withTree = 0;
    let broken = 0;
    let none = 0;
    await act(async () => {
      withTree = await db.addGame(gameWith("e4", "e5", "Nf3"), pgn);
      broken = await db.addGame(gameWith("e4"), "not a pgn (((");
      none = await db.addGame(gameWith("e4"), "");
    });
    const stored = await db.getGame(withTree);
    expect(stored?.pgn).toContain("(1... c5 { Sicilian })");
    expect(stored?.pgn).toContain('[Event "Test"]');
    // Names and result come from the chess.js game, not the PGN.
    expect(stored?.event).toBe("?");
    expect((await db.getGame(broken))?.pgn).toBe(gameWith("e4").pgn());
    expect((await db.getGame(none))?.pgn).toBe(gameWith("e4").pgn());
    await t.unmount();
  });

  it("never deduplicates", async () => {
    const t = await mount(true);
    const db = t.handles[0].current;
    let a = 0;
    let b = 0;
    await act(async () => {
      a = await db.addGame(gameWith("d4"));
      b = await db.addGame(gameWith("d4"));
    });
    expect(a).not.toBe(b);
    await t.unmount();
  });

  it("getGame never rejects", async () => {
    const t = await mount(true);
    const db = t.handles[0].current;
    expect(await db.getGame(4242)).toBeUndefined();
    const spy = vi
      .spyOn(storageGames, "getGameById")
      .mockRejectedValueOnce(new Error("boom"));
    expect(await db.getGame(1)).toBeUndefined();
    expect(spy).toHaveBeenCalledWith(1);
    spy.mockRestore();
    await expect(db.setGameEval(4242, someEval())).rejects.toThrow(
      "Game not found"
    );
    await t.unmount();
  });

  it("reads the saved game of ?gameId=", async () => {
    const t = await mount(true);
    let id = 0;
    await act(async () => {
      id = await t.handles[0].current.addGame(gameWith("e4"));
    });
    expect(t.handles[0].current.gameFromUrl).toBeUndefined();

    router.query = { gameId: String(id) };
    await t.rerender();
    expect(t.handles[0].current.gameFromUrl?.id).toBe(id);

    // A change notification reloads it.
    await act(async () => {
      await t.handles[0].current.setGameEval(id, someEval());
    });
    await settle();
    expect(t.handles[0].current.gameFromUrl?.eval).toBeDefined();

    router.query = { gameId: "abc" };
    await t.rerender();
    expect(t.handles[0].current.gameFromUrl).toBeUndefined();

    router.query = { gameId: ["1", "2"] };
    await t.rerender();
    expect(t.handles[0].current.gameFromUrl).toBeUndefined();

    router.query = {};
    await t.rerender();
    expect(t.handles[0].current.gameFromUrl).toBeUndefined();
    await t.unmount();
  });

  it("ignores a result that arrives after the parameter changed", async () => {
    const t = await mount(true);
    let first = 0;
    let second = 0;
    await act(async () => {
      first = await t.handles[0].current.addGame(gameWith("e4"));
      second = await t.handles[0].current.addGame(gameWith("d4"));
    });
    let release: () => void = () => undefined;
    const real = storageGames.getGameById;
    const spy = vi
      .spyOn(storageGames, "getGameById")
      .mockImplementation(async (id: number) => {
        if (id === first) {
          await new Promise<void>((resolve) => {
            release = resolve;
          });
        }
        return real(id);
      });
    router.query = { gameId: String(first) };
    await t.rerender();
    router.query = { gameId: String(second) };
    await t.rerender();
    release();
    await settle();
    expect(t.handles[0].current.gameFromUrl?.id).toBe(second);
    expect(spy).toHaveBeenCalledWith(first);
    spy.mockRestore();
    await t.unmount();
  });
});
