// Adapter for A09 (analysis state and engine glue), new implementation.
// Output shape follows parity/golden/a09.json; the scenarios are those of
// docs/cleanroom/specs/A09.md section 13.
import "fake-indexeddb/auto";
import { Chess } from "chess.js";
import { Provider, atom, createStore, type PrimitiveAtom } from "jotai";
import { RouterContext } from "next/dist/shared/lib/router-context.shared-runtime";
import type { NextRouter } from "next/router";
import { createElement, type ReactNode } from "react";
import { installClock, loadGames, type FxGame } from "../lib/common";
import { act, flush, installDom, renderHook } from "../lib/dom";
import { exportSurfaces } from "../lib/surface";
import { formatGameToDatabase } from "../../src/lib/chess";
import { renderSound, type SoundName } from "../../src/lib/soundSynth";
import {
  resetDeviceIdCache,
  DEVICE_ID_KEY,
} from "../../src/lib/storage/deviceId";
import {
  addGame as storeAddGame,
  getGameById,
  listGames,
  setGameEval as storeSetGameEval,
} from "../../src/lib/storage/games";
import {
  createMemoryStorage,
  resetStorageForTests,
} from "../../src/lib/storage/testing";
import { loadTree, writePgn } from "../../src/lib/tree";
import type { EngineName } from "../../src/types/enums";
import type { GameEval } from "../../src/types/eval";
import type { StoredGame } from "../../src/lib/storage/games";

export const item = "a09";

export const sources = [
  "src/hooks/useChessActions.ts",
  "src/hooks/useGameDatabase.ts",
  "src/sections/analysis/states.ts",
  "src/sections/analysis/hooks/useCurrentPosition.ts",
  "src/sections/analysis/panelHeader/analyzeButton.tsx",
];

type G = Record<string, unknown>;

const EVAL: GameEval = {
  positions: [{ lines: [{ pv: ["e2e4"], cp: 20, depth: 14, multiPv: 1 }] }],
  accuracy: { white: 90, black: 80 },
  settings: {
    engine: "stockfish_18_lite" as EngineName,
    depth: 14,
    multiPv: 3,
    date: "2026-12-16T10:00:00.000Z",
  },
};

const errorText = (error: unknown): string =>
  error instanceof Error ? error.message : String(error);

const show = (part: unknown): string =>
  part instanceof Error
    ? `Error:${part.message}`
    : typeof part === "string"
      ? part
      : JSON.stringify(part);

/** The fixture games with the given ids, in loadGames() order. */
const fixtures = (ids: string[]): FxGame[] =>
  loadGames().filter((game) => ids.includes(game.id));

/** crypto.randomUUID as a counter; returns the restore function. */
const installCounterUuids = (): (() => void) => {
  let n = 0;
  const spy = () => {
    n += 1;
    return `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
  };
  const original = crypto.randomUUID;
  Object.defineProperty(crypto, "randomUUID", {
    configurable: true,
    writable: true,
    value: spy,
  });
  return () => {
    Object.defineProperty(crypto, "randomUUID", {
      configurable: true,
      writable: true,
      value: original,
    });
  };
};

// ---- actions ----------------------------------------------------------------

/**
 * The file each sound was played from before A16, by sound name. Castling,
 * checks and promotions had no sound of their own then: a plain move.
 */
const SOUND_FILES: Record<Exclude<SoundName, "gameEnd">, string> = {
  move: "/sounds/move.mp3",
  capture: "/sounds/capture.mp3",
  castle: "/sounds/move.mp3",
  check: "/sounds/move.mp3",
  promotion: "/sounds/move.mp3",
  illegalMove: "/sounds/error.mp3",
};

/**
 * A fake AudioContext that reports, for every sound rendered (once per sound,
 * the module caches buffers), the file string of that sound, recognised by
 * the length of the synthesised buffer. `fetch` is recorded too.
 */
const installAudio = (heard: string[]) => {
  const g = globalThis as unknown as G;
  const saved = { AudioContext: g.AudioContext, fetch: g.fetch };
  const rate = 44100;
  const byFrames = new Map<number, string>();
  for (const name of Object.keys(SOUND_FILES) as (keyof typeof SOUND_FILES)[]) {
    byFrames.set(renderSound(name, rate).length, SOUND_FILES[name]);
  }
  class FakeContext {
    state = "suspended";
    sampleRate = rate;
    destination = {};
    async resume() {
      this.state = "running";
    }
    createBuffer(_channels: number, length: number) {
      heard.push(byFrames.get(length) ?? `unknown sound ${length}`);
      const data = new Float32Array(length);
      return { getChannelData: () => data };
    }
    createBufferSource() {
      return {
        buffer: undefined,
        connect: () => undefined,
        start: () => undefined,
      };
    }
    createGain() {
      return { gain: { value: 1 }, connect: () => undefined };
    }
  }
  g.AudioContext = FakeContext;
  g.fetch = async (url: string) => {
    heard.push(String(url));
    return { arrayBuffer: async () => new ArrayBuffer(0) };
  };
  return () => {
    g.AudioContext = saved.AudioContext;
    g.fetch = saved.fetch;
  };
};

const actionsSection = async () => {
  const dom = installDom();
  const restoreClock = installClock("2026-12-16T10:00:00.000Z", 0);
  const heard: string[] = [];
  const restoreAudio = installAudio(heard);
  const { useChessActions } = await import("../../src/hooks/useChessActions");

  const mount = async (chessAtom: PrimitiveAtom<Chess>) => {
    const store = createStore();
    const wrapper = (children: ReactNode) =>
      createElement(Provider, { store }, children);
    const handle = await renderHook(() => useChessActions(chessAtom), wrapper);
    return { store, handle };
  };

  try {
    const base = atom(new Chess());
    const { store, handle } = await mount(base);
    const current = () => store.get(base);
    const log: unknown[] = [];
    const step = async (name: string, call: string, fn: () => unknown) => {
      heard.length = 0;
      let result: unknown;
      await act(async () => {
        result = fn();
      });
      await flush(10);
      const game = current();
      log.push({
        step: name,
        call,
        result:
          result && typeof result === "object" && "san" in result
            ? (result as { san: string }).san
            : (result ?? null),
        history: game.history(),
        fen: game.fen(),
        sounds: [...heard],
      });
    };
    const a = () => handle.current;

    await step("e4", 'playMove({ from: "e2", to: "e4" })', () =>
      a().playMove({ from: "e2", to: "e4" })
    );
    await step("illegal", 'playMove({ from: "e2", to: "e5" })', () =>
      a().playMove({ from: "e2", to: "e5" })
    );
    await step("d5", 'playMove({ from: "d7", to: "d5" })', () =>
      a().playMove({ from: "d7", to: "d5" })
    );
    await step("capture exd5", 'playMove({ from: "e4", to: "d5" })', () =>
      a().playMove({ from: "e4", to: "d5" })
    );
    await step(
      "comment",
      'playMove({ from: "d8", to: "d5", comment: "recapture" })',
      () => a().playMove({ from: "d8", to: "d5", comment: "recapture" })
    );
    await step("undo", "undoMove()", () => a().undoMove());
    await step("addMoves", 'addMoves(["Qxd5", "Nc3", "Qa5"])', () =>
      a().addMoves(["Qxd5", "Nc3", "Qa5"])
    );
    await step("goToMove 2", "goToMove(2, <current game>)", () =>
      a().goToMove(2, current())
    );
    await step("goToMove out of range", "goToMove(99, <current game>)", () =>
      a().goToMove(99, current())
    );
    await step("goToMove negative", "goToMove(-1, <current game>)", () =>
      a().goToMove(-1, current())
    );
    await step("reset", "reset()", () => a().reset());
    await step(
      "reset fen no headers",
      'reset({ fen: "8/8/4k3/8/8/4K3/8/7R w - - 0 1", noHeaders: true })',
      () =>
        a().reset({ fen: "8/8/4k3/8/8/4K3/8/7R w - - 0 1", noHeaders: true })
    );
    await step(
      "reset with players",
      'reset({ white: { name: "Casey", rating: 1500 }, black: { name: "Bot" } })',
      () =>
        a().reset({
          white: { name: "Casey", rating: 1500 },
          black: { name: "Bot" },
        })
    );
    const sequence = { log, headers: current().getHeaders() };
    await handle.unmount();

    const pgnLoading: Record<string, unknown> = {};
    for (const game of fixtures([
      "tree-opera-annotated",
      "tree-black-to-move",
      "chesscom-style-01",
      "daro-600-s1",
    ])) {
      const chessAtom = atom(new Chess());
      const mounted = await mount(chessAtom);
      const now = () => mounted.store.get(chessAtom);
      const attempt = async (
        fn: () => void,
        record: () => unknown
      ): Promise<unknown> => {
        try {
          await act(async () => {
            fn();
          });
          return record();
        } catch (error) {
          return { throws: errorText(error) };
        }
      };
      const actions = () => mounted.handle.current;
      pgnLoading[game.id] = {
        setPgn: await attempt(
          () => actions().setPgn(game.pgn),
          () => ({ history: now().history().length, fen: now().fen() })
        ),
        resetToStart: await attempt(
          () => actions().resetToStartingPosition(),
          () => ({
            history: now().history().length,
            fen: now().fen(),
            headers: now().getHeaders(),
          })
        ),
        resetWithPgn: await attempt(
          () => actions().resetToStartingPosition(game.pgn),
          () => ({ history: now().history().length, fen: now().fen() })
        ),
      };
      await mounted.handle.unmount();
    }

    return { sequence, pgnLoading };
  } finally {
    restoreAudio();
    restoreClock();
    dom.restore();
  }
};

// ---- saved games (storage path of addGame, no hook) ------------------------

const savedGamesSection = async () => {
  const g = globalThis as unknown as G;
  const hadStorage = "localStorage" in g;
  const previousStorage = g.localStorage;
  const memory = createMemoryStorage();
  memory.setItem(DEVICE_ID_KEY, "22222222-2222-4222-8222-222222222222");
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    writable: true,
    value: memory,
  });
  resetDeviceIdCache();
  const restoreUuids = installCounterUuids();
  const restoreClock = installClock("2026-12-16T10:00:00.000Z", 1000);
  try {
    await resetStorageForTests();
    const saved: unknown[] = [];
    for (const fixture of fixtures([
      "tree-opera-annotated",
      "chesscom-style-02",
      "daro-1200-s2",
    ])) {
      const game = new Chess();
      game.loadPgn(fixture.pgn);
      const record = formatGameToDatabase(game);
      let pgn: string;
      try {
        pgn = writePgn(loadTree(fixture.pgn));
      } catch {
        pgn = record.pgn;
      }
      const id = await storeAddGame({ ...record, pgn });
      await storeSetGameEval(id, EVAL);
      saved.push({ game: fixture.id, id, stored: await getGameById(id) });
    }
    const list = (await listGames()).map((game) => ({
      id: game.id,
      uid: game.uid,
      updatedAt: game.updatedAt,
      evalUpdatedAt: game.evalUpdatedAt,
    }));
    return { saved, list };
  } finally {
    restoreClock();
    restoreUuids();
    await resetStorageForTests();
    resetDeviceIdCache();
    if (hadStorage) g.localStorage = previousStorage;
    else delete g.localStorage;
  }
};

// ---- useGameDatabase rendered with a router --------------------------------

const gameDatabaseHookSection = async () => {
  const dom = installDom();
  localStorage.setItem(DEVICE_ID_KEY, "33333333-3333-4333-8333-333333333333");
  resetDeviceIdCache();
  const restoreUuids = installCounterUuids();
  const restoreClock = installClock("2026-12-16T11:00:00.000Z", 0);
  const logged: string[] = [];
  const realError = console.error;
  console.error = (...parts: unknown[]) => {
    logged.push(parts.map(show).join(" ").slice(0, 160));
  };
  const out: Record<string, unknown> = {};

  try {
    await resetStorageForTests();
    const { useGameDatabase } = await import("../../src/hooks/useGameDatabase");
    const router = {
      query: {} as Record<string, string>,
      pathname: "/analysis",
      asPath: "/analysis",
      isReady: true,
    };
    const store = createStore();
    const wrapper = (children: ReactNode) =>
      createElement(
        RouterContext.Provider,
        { value: router as unknown as NextRouter },
        createElement(Provider, { store }, children)
      );
    const handle = await renderHook(() => useGameDatabase(true), wrapper);
    await flush(20);

    const view = () => {
      const { isReady, games, gameFromUrl } = handle.current;
      return {
        isReady,
        games: games.map((game: StoredGame) => ({
          id: game.id,
          uid: game.uid,
          white: game.white,
          black: game.black,
          result: game.result,
          pgnLength: game.pgn.length,
          hasEval: !!game.eval,
        })),
        gameFromUrl: gameFromUrl
          ? { id: gameFromUrl.id, uid: gameFromUrl.uid }
          : null,
      };
    };

    out.initial = view();

    const ids: number[] = [];
    for (const fixture of fixtures([
      "tree-opera-annotated",
      "tree-deep-nested",
      "chesscom-style-02",
    ])) {
      const game = new Chess();
      for (const uci of fixture.uci) {
        game.move({
          from: uci.slice(0, 2),
          to: uci.slice(2, 4),
          promotion: uci.slice(4, 5) || undefined,
        });
      }
      let id = 0;
      await act(async () => {
        id = await handle.current.addGame(game, fixture.pgn);
      });
      ids.push(id);
      out[`added ${fixture.id}`] = {
        id,
        stored: await handle.current.getGame(id),
      };
    }

    const plain = new Chess();
    plain.move("e4");
    let withoutPgn = 0;
    let withBrokenPgn = 0;
    await act(async () => {
      withoutPgn = await handle.current.addGame(plain);
    });
    await act(async () => {
      withBrokenPgn = await handle.current.addGame(
        plain,
        "this is not a pgn ((("
      );
    });
    await flush(20);
    out.afterAdds = view();
    out.addedWithoutPgn = await handle.current.getGame(withoutPgn);
    out.addedWithBrokenPgn = await handle.current.getGame(withBrokenPgn);

    await act(async () => {
      await handle.current.setGameEval(ids[0], EVAL);
    });

    router.query = { gameId: String(ids[1]) };
    await handle.rerender();
    await flush(20);
    out.fromUrl = view();

    router.query = { gameId: "999" };
    await handle.rerender();
    await flush(20);
    out.fromUrlMissing = view();

    await act(async () => {
      await handle.current.deleteGame(ids[2]);
    });
    await flush(20);
    out.afterDelete = view();

    out.getMissing = (await handle.current.getGame(424242)) ?? null;
    await handle.unmount();
    out.consoleErrors = [...logged];
    return out;
  } finally {
    console.error = realError;
    restoreClock();
    restoreUuids();
    await resetStorageForTests();
    resetDeviceIdCache();
    dom.restore();
  }
};

export const run = async (): Promise<unknown> => ({
  actions: await actionsSection(),
  savedGames: await savedGamesSection(),
  gameDatabaseHook: await gameDatabaseHookSection(),
  surface: exportSurfaces(sources),
});
