// @vitest-environment jsdom
import { createStore } from "jotai";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { addLine, createTree, ROOT_ID, writePgn } from "@/lib/tree";
import { evaluationProgressAtom, gameEvalAtom, treeAtom } from "../states";
import {
  byRole,
  click,
  mount,
  queryByRole,
  settle,
  type Mounted,
} from "../panelTestUtils";
import SaveButton from "./saveButton";

const db = vi.hoisted(() => ({
  gameFromUrl: undefined as { id: number; pgn: string } | undefined,
  addGame: vi.fn(),
  setGameEval: vi.fn(),
  setGamePgn: vi.fn(),
  findStoredGame: vi.fn(),
  replace: vi.fn(),
}));

vi.mock("@/hooks/useGameDatabase", () => ({
  useGameDatabase: () => ({
    addGame: db.addGame,
    setGameEval: db.setGameEval,
    gameFromUrl: db.gameFromUrl,
  }),
}));
vi.mock("@/lib/storage/games", () => ({ setGamePgn: db.setGamePgn }));
vi.mock("@/sections/loadGame/duplicates", () => ({
  findStoredGame: db.findStoredGame,
}));
vi.mock("next/router", () => ({
  useRouter: () => ({ pathname: "/analysis", replace: db.replace }),
}));

let view: Mounted | undefined;
beforeEach(() => {
  db.gameFromUrl = undefined;
  db.addGame.mockReset().mockResolvedValue(7);
  db.setGameEval.mockReset().mockResolvedValue(undefined);
  db.setGamePgn.mockReset().mockResolvedValue(undefined);
  db.findStoredGame.mockReset().mockResolvedValue(undefined);
  db.replace.mockReset().mockResolvedValue(true);
});
afterEach(async () => {
  await view?.unmount();
  view = undefined;
});

const played = addLine(createTree(), ROOT_ID, ["e2e4", "e7e5"]).tree;
const withVariation = addLine(played, ROOT_ID, ["d2d4"]).tree;

const review = { positions: [], accuracy: { white: 1, black: 1 } } as never;

const button = (name: string) =>
  byRole(view!.container, "button", name) as HTMLButtonElement;

describe("SaveButton states", () => {
  it("is not drawn with nothing to save", async () => {
    view = await mount(<SaveButton />);
    expect(queryByRole(view.container, "button")).toBeUndefined();
  });

  it("is not drawn while a review runs", async () => {
    const store = createStore();
    store.set(treeAtom, played);
    store.set(evaluationProgressAtom, 30);
    view = await mount(<SaveButton />, store);
    expect(queryByRole(view.container, "button")).toBeUndefined();
  });

  it("offers Save to Games for moves that are not saved", async () => {
    const store = createStore();
    store.set(treeAtom, played);
    view = await mount(<SaveButton />, store);
    expect(button("Save to Games").disabled).toBe(false);
  });

  it("shows Saved in Games, disabled, when the stored PGN equals the board's", async () => {
    const store = createStore();
    store.set(treeAtom, played);
    db.gameFromUrl = { id: 3, pgn: writePgn(played) };
    view = await mount(<SaveButton />, store);
    expect(button("Saved in Games").disabled).toBe(true);
  });

  it("offers Save changes to Games when the board differs", async () => {
    const store = createStore();
    store.set(treeAtom, withVariation);
    db.gameFromUrl = { id: 3, pgn: writePgn(played) };
    view = await mount(<SaveButton />, store);
    expect(button("Save changes to Games").disabled).toBe(false);
  });

  it("counts an unreadable stored PGN as equal", async () => {
    const store = createStore();
    store.set(treeAtom, played);
    db.gameFromUrl = { id: 3, pgn: "not a pgn at all" };
    view = await mount(<SaveButton />, store);
    expect(button("Saved in Games").disabled).toBe(true);
  });
});

describe("SaveButton clicks", () => {
  it("updates a saved game's PGN and nothing else", async () => {
    const store = createStore();
    store.set(treeAtom, withVariation);
    store.set(gameEvalAtom, review);
    db.gameFromUrl = { id: 3, pgn: writePgn(played) };
    view = await mount(<SaveButton />, store);
    await click(button("Save changes to Games"));
    await settle();
    expect(db.setGamePgn).toHaveBeenCalledWith(3, writePgn(withVariation));
    expect(db.addGame).not.toHaveBeenCalled();
    expect(db.setGameEval).not.toHaveBeenCalled();
    expect(db.replace).not.toHaveBeenCalled();
  });

  it("adds a new game, stores its review and opens it by id", async () => {
    const store = createStore();
    store.set(treeAtom, played);
    store.set(gameEvalAtom, review);
    view = await mount(<SaveButton />, store);
    await click(button("Save to Games"));
    await settle();
    expect(db.addGame).toHaveBeenCalledTimes(1);
    expect(db.setGameEval).toHaveBeenCalledWith(7, review);
    expect(db.replace).toHaveBeenCalledWith(
      { query: { gameId: 7 }, pathname: "/analysis" },
      undefined,
      { shallow: true, scroll: false }
    );
    // The app's headers went onto the tree that is on the board.
    expect(store.get(treeAtom).headers.Site).toBe("Open Chess");
    expect(store.get(treeAtom).headers.Date).toBeDefined();
  });

  it("updates a live duplicate instead of adding a second copy", async () => {
    const store = createStore();
    store.set(treeAtom, played);
    db.findStoredGame.mockResolvedValue({ kind: "live", id: 11, uid: "u" });
    view = await mount(<SaveButton />, store);
    await click(button("Save to Games"));
    await settle();
    expect(db.addGame).not.toHaveBeenCalled();
    expect(db.setGamePgn).toHaveBeenCalledTimes(1);
    expect(db.setGamePgn.mock.calls[0][0]).toBe(11);
    expect(db.replace).toHaveBeenCalledWith(
      { query: { gameId: 11 }, pathname: "/analysis" },
      undefined,
      { shallow: true, scroll: false }
    );
  });

  it("releases the busy flag when saving fails", async () => {
    const store = createStore();
    store.set(treeAtom, played);
    db.addGame.mockRejectedValue(new Error("disk full"));
    const unhandled = vi.fn();
    process.on("unhandledRejection", unhandled);
    view = await mount(<SaveButton />, store);
    await click(button("Save to Games"));
    await settle();
    process.off("unhandledRejection", unhandled);
    expect(button("Save to Games").disabled).toBe(false);
  });
});
