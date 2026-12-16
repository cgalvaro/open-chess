// @vitest-environment jsdom
import { Provider, createStore } from "jotai";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { findOpening } from "@/lib/openings";
import { getMainLineFens, loadTree, type NodeId } from "@/lib/tree";
import type { UciEngine } from "@/lib/uci";
import { EngineName, MoveClassification } from "@/types/enums";
import type {
  CurrentPosition,
  EvaluatePositionWithUpdateParams,
  GameEval,
  LineEval,
  PositionEval,
} from "@/types/eval";

const review = vi.hoisted(() => ({
  calls: [] as { positions: unknown[]; moves: string[]; fens: string[] }[],
}));
vi.mock("@/lib/review", async (importOriginal) => {
  const real = await importOriginal<typeof import("@/lib/review")>();
  return {
    ...real,
    getMovesClassification: (
      positions: PositionEval[],
      moves: string[],
      fens: string[]
    ) => {
      review.calls.push({ positions, moves, fens });
      return real.getMovesClassification(positions, moves, fens);
    },
  };
});

import {
  cursorAtom,
  engineDepthAtom,
  engineMultiPvAtom,
  gameEvalAtom,
  savedEvalsAtom,
  setTreeAtom,
} from "../states";
import { useCurrentPosition } from "./useCurrentPosition";

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const lines = (n: number, depth = 14): LineEval[] =>
  Array.from({ length: n }, (_, i) => ({
    pv: ["e2e4"],
    depth,
    multiPv: i + 1,
    cp: 30 - i * 10,
  }));

type Answer = (fen: string) => PositionEval | Promise<PositionEval>;

const fakeEngine = (answer: Answer = () => ({ lines: lines(3) })) => {
  const engine = {
    name: EngineName.Stockfish18Lite,
    ready: true,
    getIsReady: () => engine.ready,
    evaluatePositionWithUpdate: vi.fn(
      async (params: EvaluatePositionWithUpdateParams) => {
        const result = await answer(params.fen);
        if (result.lines.length > 0) params.setPartialEval?.(result);
        return result;
      }
    ),
    stopAllCurrentJobs: vi.fn(async () => undefined),
    evaluateGame: vi.fn(),
    getEngineNextMove: vi.fn(),
    shutdown: vi.fn(),
  };
  return engine;
};

const settle = () =>
  act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 10));
  });

const setup = async (
  pgn: string,
  cursor: NodeId,
  engine: ReturnType<typeof fakeEngine> | null,
  prepare?: (store: ReturnType<typeof createStore>) => void
) => {
  const store = createStore();
  store.set(setTreeAtom, { tree: loadTree(pgn), nodeId: cursor });
  prepare?.(store);
  const handle = {} as { current: CurrentPosition };
  const Probe = () => {
    handle.current = useCurrentPosition(engine as unknown as UciEngine | null);
    return null;
  };
  const root = createRoot(document.createElement("div"));
  await act(async () => {
    root.render(
      <Provider store={store}>
        <Probe />
      </Provider>
    );
  });
  await settle();
  return {
    store,
    handle,
    unmount: () => act(async () => root.unmount()),
  };
};

const reviewOf = (n: number): GameEval => ({
  positions: Array.from({ length: n }, (_, i) => ({
    lines: lines(4),
    bestMove: `m${i}`,
  })),
  accuracy: { white: 90, black: 80 },
  settings: {
    engine: EngineName.Stockfish18Lite,
    depth: 14,
    multiPv: 4,
    date: "2026-01-01",
  },
});

beforeEach(() => {
  review.calls = [];
});

describe("useCurrentPosition", () => {
  it("shows the review position on the main line, cut to MultiPV", async () => {
    const engine = fakeEngine();
    const t = await setup("1. e4 e5 *", "/e2e4", engine, (store) =>
      store.set(gameEvalAtom, reviewOf(3))
    );
    expect(t.handle.current.currentMoveIdx).toBe(1);
    expect(t.handle.current.eval?.bestMove).toBe("m1");
    expect(t.handle.current.eval?.lines).toHaveLength(3);
    expect(t.handle.current.lastEval?.bestMove).toBe("m0");
    expect(t.handle.current.lastEval?.lines).toHaveLength(3);
    expect(t.handle.current.lastMove?.san).toBe("e4");
    expect(engine.evaluatePositionWithUpdate).not.toHaveBeenCalled();
    await t.unmount();
  });

  it("has no lastEval at index 0 and no move at the start", async () => {
    const t = await setup("1. e4 *", "/", null, (store) =>
      store.set(gameEvalAtom, reviewOf(2))
    );
    expect(t.handle.current.currentMoveIdx).toBe(0);
    expect(t.handle.current.lastEval).toBeUndefined();
    expect(t.handle.current.lastMove).toBeUndefined();
    await t.unmount();
  });

  it("names the opening from the board when the eval has none", async () => {
    const t = await setup("1. e4 e5 2. Nf3 *", "/e2e4/e7e5/g1f3", null);
    const fens = getMainLineFens(loadTree("1. e4 e5 2. Nf3 *"));
    const expected = [...fens]
      .slice(1)
      .reverse()
      .map((fen) => findOpening(fen)?.name)
      .find(Boolean);
    expect(expected).toBeDefined();
    expect(t.handle.current.opening).toBe(expected);
    await t.unmount();
  });

  it("keeps the eval's own opening field", async () => {
    const gameEval = reviewOf(2);
    gameEval.positions[1] = { ...gameEval.positions[1], opening: "Custom" };
    const t = await setup("1. e4 *", "/e2e4", null, (store) =>
      store.set(gameEvalAtom, gameEval)
    );
    expect(t.handle.current.opening).toBeUndefined();
    expect(t.handle.current.eval?.opening).toBe("Custom");
    await t.unmount();
  });

  it("uses a good cached evaluation instead of the engine", async () => {
    const engine = fakeEngine();
    const start = loadTree("*").root.fen;
    const t = await setup("*", "/", engine, (store) =>
      store.set(savedEvalsAtom, {
        [start]: { lines: lines(5, 20), engine: EngineName.Stockfish18Lite },
      })
    );
    expect(engine.evaluatePositionWithUpdate).not.toHaveBeenCalled();
    expect(t.handle.current.eval?.lines).toHaveLength(3);
    await t.unmount();
  });

  it("asks the engine when the cache is too shallow and caches the answer", async () => {
    const engine = fakeEngine();
    const start = loadTree("*").root.fen;
    const t = await setup("*", "/", engine, (store) =>
      store.set(savedEvalsAtom, {
        [start]: { lines: lines(3, 10), engine: EngineName.Stockfish18Lite },
      })
    );
    expect(engine.evaluatePositionWithUpdate).toHaveBeenCalledTimes(1);
    expect(t.store.get(savedEvalsAtom)[start]?.lines[0].depth).toBe(14);
    expect(t.store.get(savedEvalsAtom)[start]?.engine).toBe(
      EngineName.Stockfish18Lite
    );
    expect(t.handle.current.eval?.lines).toHaveLength(3);
    await t.unmount();
  });

  it("discards a result without lines", async () => {
    const engine = fakeEngine(() => ({ lines: [] }));
    const t = await setup("*", "/", engine);
    expect(engine.evaluatePositionWithUpdate).toHaveBeenCalledTimes(1);
    expect(t.store.get(savedEvalsAtom)).toEqual({});
    expect(t.handle.current.eval).toBeUndefined();
    await t.unmount();
  });

  it("does not evaluate when the engine is busy or the game is over", async () => {
    const busy = fakeEngine();
    busy.ready = false;
    const t = await setup("1. e4 *", "/e2e4", busy);
    expect(busy.evaluatePositionWithUpdate).not.toHaveBeenCalled();
    await t.unmount();

    const engine = fakeEngine();
    const mate = await setup(
      "1. f3 e5 2. g4 Qh4# *",
      "/f2f3/e7e5/g2g4/d8h4",
      engine
    );
    expect(engine.evaluatePositionWithUpdate).not.toHaveBeenCalled();
    await mate.unmount();
  });

  it("an inactive run writes nothing once the position changed", async () => {
    let release: (value: PositionEval) => void = () => undefined;
    const tree = loadTree("1. e4 *");
    const startFen = tree.root.fen;
    let calls = 0;
    // Only the first search (the start position, from the first run) is held.
    const engine = fakeEngine(() =>
      ++calls === 1
        ? new Promise<PositionEval>((resolve) => {
            release = resolve;
          })
        : { lines: lines(3) }
    );
    const t = await setup("1. e4 *", "/", engine);
    await act(async () => {
      t.store.set(cursorAtom, "/e2e4");
    });
    await settle();
    const shown = t.handle.current;
    expect(shown.lastMove?.san).toBe("e4");
    const cachedBefore = t.store.get(savedEvalsAtom)[startFen];
    expect(cachedBefore?.lines[0].cp).toBe(30);
    await act(async () => {
      release({ lines: [{ pv: ["d2d4"], depth: 14, multiPv: 1, cp: -999 }] });
    });
    await settle();
    // The late answer of the first run is neither cached nor shown.
    expect(t.store.get(savedEvalsAtom)[startFen]).toBe(cachedBefore);
    expect(t.handle.current).toBe(shown);
    await t.unmount();
  });

  it("stops the engine on recompute and unmount, only when ready", async () => {
    const engine = fakeEngine();
    const t = await setup("*", "/", engine);
    expect(engine.stopAllCurrentJobs).not.toHaveBeenCalled();
    await act(async () => {
      t.store.set(engineDepthAtom, 16);
    });
    expect(engine.stopAllCurrentJobs).toHaveBeenCalledTimes(1);
    engine.ready = false;
    await act(async () => {
      t.store.set(engineMultiPvAtom, 2);
    });
    expect(engine.stopAllCurrentJobs).toHaveBeenCalledTimes(1);
    engine.ready = true;
    await t.unmount();
    expect(engine.stopAllCurrentJobs).toHaveBeenCalledTimes(2);
  });

  it("classifies the last move on a 3-FEN window when White is to move", async () => {
    const engine = fakeEngine();
    const t = await setup(
      "1. e4 e5 2. Nf3 Nc6 *",
      "/e2e4/e7e5/g1f3/b8c6",
      engine
    );
    expect(review.calls).toHaveLength(1);
    const call = review.calls[0];
    expect(call.fens).toHaveLength(3);
    expect(call.moves).toEqual(["g1f3", "b8c6"]);
    expect(call.positions[0]).toEqual({
      lines: [{ pv: [], depth: 0, multiPv: 1, cp: 1 }],
    });
    expect(engine.evaluatePositionWithUpdate).toHaveBeenCalledTimes(2);
    // The second search, before the last move, publishes no partials.
    expect(
      engine.evaluatePositionWithUpdate.mock.calls[1][0].setPartialEval
    ).toBeUndefined();
    expect(t.handle.current.eval?.moveClassification).toBeDefined();
    expect(t.handle.current.lastEval).toBeDefined();
    await t.unmount();
  });

  it("classifies on a 4-FEN window when Black is to move", async () => {
    const engine = fakeEngine();
    const t = await setup(
      "1. e4 e5 2. Nf3 Nc6 3. Bb5 *",
      "/e2e4/e7e5/g1f3/b8c6/f1b5",
      engine
    );
    expect(review.calls[0].fens).toHaveLength(4);
    expect(review.calls[0].moves).toEqual(["g1f3", "b8c6", "f1b5"]);
    await t.unmount();
  });

  it("uses a shorter window at the first move; MultiPV 1 gives Forced", async () => {
    const engine = fakeEngine((fen) => ({
      lines: lines(1),
      bestMove: fen.slice(0, 3),
    }));
    const pgn =
      '[SetUp "1"]\n[FEN "8/8/4k3/8/8/4K3/8/7R w - - 0 1"]\n\n1. Rh6+ *';
    const t = await setup(pgn, "/h1h6", engine, (store) =>
      store.set(engineMultiPvAtom, 1)
    );
    expect(review.calls[0].fens).toHaveLength(2);
    expect(review.calls[0].moves).toEqual(["h1h6"]);
    expect(t.handle.current.eval?.moveClassification).toBe(
      MoveClassification.Forced
    );
    await t.unmount();
  });
});
