// @vitest-environment jsdom
import { createStore } from "jotai";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Chess } from "chess.js";
import { treeFromChess } from "@/lib/tree";
import { EngineName, MoveClassification as C } from "@/types/enums";
import type { GameEval } from "@/types/eval";
import { boardAtom, gameEvalAtom, treeAtom } from "../../../states";
import {
  allByRole,
  byRole,
  click,
  mount,
  type Mounted,
} from "../../../panelTestUtils";
import { indicesOf, jumpTarget } from "./recapData";
import MovesClassificationsRecap, { sortedMoveClassfications } from ".";

vi.mock("@/lib/sounds", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/sounds")>()),
  play: vi.fn(async () => undefined),
  playMoveSound: vi.fn(async () => undefined),
  playSoundFromMove: vi.fn(async () => undefined),
}));

vi.mock("@/hooks/usePlayersData", () => ({
  usePlayersData: () => ({
    white: { name: "Ann" },
    black: { name: "Bob" },
  }),
}));

const PLAYED = ["e4", "e5", "Nf3", "Nc6", "Bb5", "a6", "Ba4", "Nf6"];

// Index 0 is the start. White moves are odd, Black moves even.
const classes: (C | undefined)[] = [
  C.Blunder, // index 0: never counted
  C.Mistake, // 1 white
  C.Mistake, // 2 black
  C.Best, // 3 white
  C.Mistake, // 4 black
  C.Mistake, // 5 white
  undefined, // 6
  C.Mistake, // 7 white
  C.Blunder, // 8 black
];

const review = (): GameEval => ({
  positions: classes.map((moveClassification) => ({
    lines: [{ pv: [], depth: 14, multiPv: 1, cp: 0 }],
    moveClassification,
  })),
  accuracy: { white: 90, black: 80 },
  settings: {
    engine: EngineName.Stockfish18Lite,
    depth: 14,
    multiPv: 3,
    date: "2026-01-01",
  },
});

const setup = () => {
  const chess = new Chess();
  for (const san of PLAYED) chess.move(san);
  const store = createStore();
  store.set(treeAtom, treeFromChess(chess));
  store.set(gameEvalAtom, review());
  return store;
};

describe("recap data", () => {
  const positions = review().positions;

  it("counts odd indices for White and even for Black, never index 0", () => {
    expect(indicesOf(positions, C.Mistake, "white")).toEqual([1, 5, 7]);
    expect(indicesOf(positions, C.Mistake, "black")).toEqual([2, 4]);
    expect(indicesOf(positions, C.Blunder, "black")).toEqual([8]);
    expect(indicesOf(positions, C.Blunder, "white")).toEqual([]);
    expect(indicesOf(undefined, C.Mistake, "white")).toEqual([]);
  });

  it("jumps to the next one, wraps, and never lands on the shown move", () => {
    expect(jumpTarget([1, 5, 7], 1)).toBe(5);
    expect(jumpTarget([1, 5, 7], 7)).toBe(1);
    expect(jumpTarget([1, 5, 7], 0)).toBe(1);
    expect(jumpTarget([5], 5)).toBeUndefined();
    expect(jumpTarget([], 3)).toBeUndefined();
    expect(jumpTarget([0], 3)).toBeUndefined();
  });

  it("keeps the order of the table and leaves forced out", () => {
    expect(sortedMoveClassfications).toEqual([
      "splendid",
      "perfect",
      "best",
      "excellent",
      "okay",
      "opening",
      "inaccuracy",
      "mistake",
      "blunder",
    ]);
  });
});

describe("MovesClassificationsRecap", () => {
  let view: Mounted | undefined;
  afterEach(async () => {
    await view?.unmount();
    view = undefined;
  });

  it("draws nothing before a review", async () => {
    view = await mount(<MovesClassificationsRecap />);
    expect(view.container.textContent).toBe("");
  });

  it("lists the header, the nine rows and the counts as named buttons", async () => {
    view = await mount(<MovesClassificationsRecap />, setup());
    const table = byRole(view.container, "table", "Move types per player");
    const heads = allByRole(table, "columnheader").map((h) => h.textContent);
    expect(heads).toEqual(["Move type", "Ann", "Bob"]);
    expect(allByRole(table, "row")).toHaveLength(10);
    const three = byRole(table, "button", "3 mistake by White");
    expect(three.textContent).toBe("3");
    expect((three as HTMLButtonElement).disabled).toBe(false);
    const none = byRole(table, "button", "0 blunder by White");
    expect((none as HTMLButtonElement).disabled).toBe(true);
    byRole(table, "button", "1 blunder by Black");
    byRole(table, "button", "1 best by White");
  });

  it("jumps on click, wraps, and does nothing on a disabled count", async () => {
    const store = setup();
    view = await mount(<MovesClassificationsRecap />, store);
    const shown = () => store.get(boardAtom).history().length;
    expect(shown()).toBe(0);
    await click(byRole(view.container, "button", "0 blunder by White"));
    expect(shown()).toBe(0);
    const white = () => byRole(view!.container, "button", "3 mistake by White");
    await click(white());
    expect(shown()).toBe(1);
    await click(white());
    expect(shown()).toBe(5);
    await click(white());
    expect(shown()).toBe(7);
    await click(white());
    expect(shown()).toBe(1);
    await click(byRole(view.container, "button", "2 mistake by Black"));
    expect(shown()).toBe(2);
  });
});
