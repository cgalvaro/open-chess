// @vitest-environment jsdom
import "fake-indexeddb/auto";
import { Provider, createStore } from "jotai";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { COLLECTIONS, getRecord } from "@/lib/storage";
import { resetStorageForTests } from "@/lib/storage/testing";
import { addLine, loadTree, makeMainLine, ROOT_ID } from "@/lib/tree";
import { EngineName } from "@/types/enums";
import type { EvaluateGameParams, GameEval } from "@/types/eval";

const engineHolder = vi.hoisted(() => ({ engine: null as unknown }));
vi.mock("@/hooks/useEngine", () => ({
  useEngine: () => engineHolder.engine,
}));

vi.mock("@/hooks/usePlayersData", () => ({
  usePlayersData: () => ({
    white: { name: "Ann", rating: 1500 },
    black: { name: "Bob", rating: 1400 },
  }),
}));

const database = vi.hoisted(() => ({
  gameFromUrl: undefined as { id: number } | undefined,
  setGameEval: null as unknown as (id: number, e: unknown) => Promise<void>,
}));
vi.mock("@/hooks/useGameDatabase", () => ({
  useGameDatabase: () => ({
    gameFromUrl: database.gameFromUrl,
    setGameEval: database.setGameEval,
  }),
}));

const activity = vi.hoisted(() => ({ calls: 0 }));
vi.mock("../reviewActivity", async (importOriginal) => {
  const real = await importOriginal<typeof import("../reviewActivity")>();
  return {
    ...real,
    recordReviewActivity: (
      ...args: Parameters<typeof real.recordReviewActivity>
    ) => {
      activity.calls += 1;
      return real.recordReviewActivity(...args);
    },
  };
});

import {
  evaluationProgressAtom,
  gameEvalAtom,
  loadTreeAtom,
  reviewRequestedAtom,
  savedEvalsAtom,
  setTreeAtom,
  treeAtom,
} from "../states";
import AnalyzeButton from "./analyzeButton";

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const resultFor = (params: EvaluateGameParams): GameEval => ({
  positions: params.fens.map((_, i) => ({
    lines: [{ pv: ["e2e4"], depth: 14, multiPv: 1, cp: i }],
    bestMove: "e2e4",
  })),
  accuracy: { white: 90, black: 80 },
  settings: {
    engine: EngineName.Stockfish18Lite,
    depth: 14,
    multiPv: 3,
    date: "2026-01-01",
  },
});

/** A fake engine whose review is held until `finish` or `fail`. */
const fakeEngine = () => {
  const control = {
    ready: true,
    calls: [] as EvaluateGameParams[],
    finish: () => undefined as void,
    fail: ((error: Error) => void error) as (error: Error) => void,
  };
  const engine = {
    name: EngineName.Stockfish18Lite,
    getIsReady: () => control.ready,
    evaluateGame: vi.fn(
      (params: EvaluateGameParams) =>
        new Promise<GameEval>((resolve, reject) => {
          control.calls.push(params);
          control.ready = false;
          params.setEvaluationProgress?.(1);
          control.finish = () => {
            control.ready = true;
            resolve(resultFor(params));
          };
          control.fail = (error) => {
            control.ready = true;
            reject(error);
          };
        })
    ),
    evaluatePositionWithUpdate: vi.fn(async () => ({ lines: [] })),
    stopAllCurrentJobs: vi.fn(async () => undefined),
    getEngineNextMove: vi.fn(),
    shutdown: vi.fn(),
  };
  return { engine, control };
};

let root: Root | undefined;
let container: HTMLDivElement;

const mount = async (store = createStore()) => {
  container = document.createElement("div");
  root = createRoot(container);
  await act(async () => {
    root?.render(
      <Provider store={store}>
        <AnalyzeButton />
      </Provider>
    );
  });
  return store;
};

const button = () => container.querySelector("button");

const settle = () =>
  act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 20));
  });

beforeEach(async () => {
  await resetStorageForTests();
  database.gameFromUrl = undefined;
  database.setGameEval = vi.fn(async () => undefined);
  activity.calls = 0;
});
afterEach(async () => {
  await act(async () => root?.unmount());
  root = undefined;
  await resetStorageForTests();
});

const PGN = "1. e4 e5 2. Nf3 *";

describe("AnalyzeButton", () => {
  it("renders nothing without moves, then the review label", async () => {
    const { engine } = fakeEngine();
    engineHolder.engine = engine;
    const store = await mount();
    expect(button()).toBeNull();

    await act(async () => {
      store.set(setTreeAtom, { tree: loadTree(PGN) });
    });
    expect(button()?.textContent).toBe("Analyse game");
    expect(button()?.disabled).toBe(false);
    expect(button()?.className).toContain("MuiButton-contained");

    await act(async () => {
      store.set(gameEvalAtom, resultFor({ fens: ["a"], uciMoves: [] }));
    });
    expect(button()?.textContent).toBe("Analyse again");
    expect(button()?.className).toContain("MuiButton-text");
  });

  it("is disabled while the engine is not ready", async () => {
    engineHolder.engine = null;
    const store = createStore();
    store.set(setTreeAtom, { tree: loadTree(PGN) });
    await mount(store);
    expect(button()?.disabled).toBe(true);
  });

  it("reviews the main line and attaches the result", async () => {
    const { engine, control } = fakeEngine();
    engineHolder.engine = engine;
    const store = createStore();
    const { tree } = addLine(loadTree(PGN), ROOT_ID, ["d2d4"]);
    store.set(setTreeAtom, { tree, nodeId: "/d2d4" });
    await mount(store);

    await act(async () => {
      button()?.click();
    });
    expect(control.calls).toHaveLength(1);
    const params = control.calls[0];
    expect(params.uciMoves).toEqual(["e2e4", "e7e5", "g1f3"]);
    expect(params.fens).toHaveLength(4);
    expect(params.depth).toBe(14);
    expect(params.multiPv).toBe(3);
    expect(params.playersRatings).toEqual({ white: 1500, black: 1400 });
    expect(typeof params.workersNb).toBe("number");
    expect(store.get(evaluationProgressAtom)).toBe(1);
    expect(button()).toBeNull();

    await act(async () => control.finish());
    await settle();
    expect(store.get(evaluationProgressAtom)).toBe(0);
    expect(store.get(gameEvalAtom)?.positions).toHaveLength(4);
    expect(activity.calls).toBe(1);
    expect(database.setGameEval).not.toHaveBeenCalled();
    const saved = store.get(savedEvalsAtom);
    expect(saved[params.fens[3]]).toMatchObject({
      engine: EngineName.Stockfish18Lite,
      bestMove: "e2e4",
    });
  });

  it("stores the review on the saved game of ?gameId=", async () => {
    const { engine, control } = fakeEngine();
    engineHolder.engine = engine;
    database.gameFromUrl = { id: 7 };
    const store = createStore();
    store.set(setTreeAtom, { tree: loadTree(PGN) });
    await mount(store);
    await act(async () => button()?.click());
    await act(async () => control.finish());
    await settle();
    expect(database.setGameEval).toHaveBeenCalledWith(
      7,
      store.get(gameEvalAtom)
    );
  });

  it("starts one review by itself when a loaded game asks for it", async () => {
    const { engine, control } = fakeEngine();
    engineHolder.engine = engine;
    const store = await mount();
    await act(async () => {
      store.set(loadTreeAtom, { tree: loadTree(PGN) });
    });
    await settle();
    expect(control.calls).toHaveLength(1);
    expect(store.get(reviewRequestedAtom)).toBe(false);
    await act(async () => control.finish());
    await settle();
    expect(control.calls).toHaveLength(1);
    expect(store.get(gameEvalAtom)).toBeDefined();
  });

  it("drops a review whose line is no longer the main line (WS-1)", async () => {
    const { engine, control } = fakeEngine();
    engineHolder.engine = engine;
    database.gameFromUrl = { id: 3 };
    const store = createStore();
    store.set(setTreeAtom, { tree: loadTree(PGN) });
    await mount(store);
    await act(async () => button()?.click());
    const params = control.calls[0];

    // While it runs, 1. d4 becomes the main line.
    const { tree } = addLine(store.get(treeAtom), ROOT_ID, ["d2d4"]);
    await act(async () => {
      store.set(setTreeAtom, { tree: makeMainLine(tree, "/d2d4") });
    });
    await act(async () => control.finish());
    await settle();

    expect(store.get(gameEvalAtom)).toBeUndefined();
    expect(activity.calls).toBe(0);
    expect(database.setGameEval).not.toHaveBeenCalled();
    expect(store.get(savedEvalsAtom)[params.fens[1]]).toBeDefined();
    expect(store.get(evaluationProgressAtom)).toBe(0);
  });

  it("records the review day once, however many reviews", async () => {
    const { engine, control } = fakeEngine();
    engineHolder.engine = engine;
    const store = createStore();
    store.set(setTreeAtom, { tree: loadTree(PGN) });
    await mount(store);
    for (let i = 0; i < 2; i += 1) {
      await act(async () => button()?.click());
      await act(async () => control.finish());
      await settle();
    }
    expect(control.calls).toHaveLength(2);
    expect(activity.calls).toBe(2);
    const now = new Date();
    const day = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
    const record = await getRecord<{ kinds: string[] }>(
      COLLECTIONS.activity,
      day
    );
    expect(record?.data.kinds.filter((k) => k === "review")).toHaveLength(1);
  });

  it("frees the button when a review fails (decision Q2)", async () => {
    const { engine, control } = fakeEngine();
    engineHolder.engine = engine;
    const errors = vi.spyOn(console, "error").mockImplementation(() => {});
    const store = createStore();
    store.set(setTreeAtom, { tree: loadTree(PGN) });
    await mount(store);
    await act(async () => button()?.click());
    expect(store.get(evaluationProgressAtom)).toBe(1);
    await act(async () => control.fail(new Error("worker crashed")));
    await settle();
    expect(store.get(evaluationProgressAtom)).toBe(0);
    expect(store.get(gameEvalAtom)).toBeUndefined();
    expect(errors).toHaveBeenCalledTimes(1);
    expect(activity.calls).toBe(0);
    expect(button()?.textContent).toBe("Analyse game");
    expect(button()?.disabled).toBe(false);
  });
});
