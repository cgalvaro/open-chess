import { createStore } from "jotai";
import { describe, expect, it } from "vitest";
import {
  addLine,
  createTree,
  loadTree,
  makeMainLine,
  ROOT_ID,
} from "@/lib/tree";
import { GameEval } from "@/types/eval";
import { EngineName } from "@/types/enums";
import {
  attachReviewAtom,
  gameEvalAtom,
  reviewedLineAtom,
  setTreeAtom,
  treeAtom,
} from "./states";

const START = createTree().root.fen;

const review = (key: string) => ({
  gameEval: {
    positions: [],
    accuracy: { white: 90, black: 90 },
    settings: {
      engine: EngineName.Stockfish18Lite,
      date: "2026-01-01",
      depth: 14,
      multiPv: 3,
    },
  } as unknown as GameEval,
  rootFen: START,
  key,
});

describe("attachReviewAtom", () => {
  it("attaches a review made on the current main line", () => {
    const store = createStore();
    store.set(setTreeAtom, { tree: loadTree("1. e4 e5 2. Nf3 *") });
    const result = review("e2e4 e7e5 g1f3");
    expect(store.set(attachReviewAtom, result)).toBe(true);
    expect(store.get(gameEvalAtom)).toBe(result.gameEval);
    expect(store.get(reviewedLineAtom)?.key).toBe("e2e4 e7e5 g1f3");
  });

  it("keeps a review when the main line was only extended", () => {
    const store = createStore();
    store.set(setTreeAtom, { tree: loadTree("1. e4 e5 2. Nf3 Nc6 *") });
    expect(store.set(attachReviewAtom, review("e2e4 e7e5 g1f3"))).toBe(true);
  });

  it("drops a review when a variation became the main line meanwhile", () => {
    const store = createStore();
    const tree = loadTree("1. e4 e5 2. Nf3 *");
    store.set(setTreeAtom, { tree });
    // While the review runs: play 1.d4 and make it the main line.
    const { tree: withD4, nodeId } = addLine(store.get(treeAtom), ROOT_ID, [
      "d2d4",
    ]);
    store.set(setTreeAtom, { tree: makeMainLine(withD4, nodeId) });

    expect(store.set(attachReviewAtom, review("e2e4 e7e5 g1f3"))).toBe(false);
    expect(store.get(gameEvalAtom)).toBeUndefined();
    expect(store.get(reviewedLineAtom)).toBeUndefined();
  });

  it("drops a review when another game was loaded meanwhile", () => {
    const store = createStore();
    store.set(setTreeAtom, { tree: loadTree("1. c4 *") });
    expect(store.set(attachReviewAtom, review("e2e4 e7e5 g1f3"))).toBe(false);
    expect(store.get(gameEvalAtom)).toBeUndefined();
  });
});
