// @vitest-environment jsdom
import { Chess } from "chess.js";
import { createStore } from "jotai";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { addLine, createTree, loadTree, ROOT_ID, writePgn } from "@/lib/tree";
import { EngineName } from "@/types/enums";
import type { GameEval } from "@/types/eval";
import {
  boardOrientationAtom,
  evaluationProgressAtom,
  gameEvalAtom,
  gameLoadedAtom,
  reviewedLineAtom,
  treeAtom,
  treeNoticeAtom,
  cursorAtom,
} from "../states";
import { byRole, click, mount, settle, type Mounted } from "../panelTestUtils";
import LoadGame from "./loadGame";

const env = vi.hoisted(() => ({
  gameFromUrl: undefined as Record<string, unknown> | undefined,
  query: {} as Record<string, string>,
  replace: vi.fn(),
  fetchGame: vi.fn(),
  setGame: undefined as
    | undefined
    | ((game: unknown, pgn: string) => Promise<void>),
  props: undefined as Record<string, unknown> | undefined,
}));

vi.mock("@/hooks/useGameDatabase", () => ({
  useGameDatabase: () => ({ gameFromUrl: env.gameFromUrl }),
}));
vi.mock("next/router", () => ({
  useRouter: () => ({
    pathname: "/analysis",
    query: env.query,
    replace: env.replace,
  }),
}));
vi.mock("@/lib/lichess", () => ({ fetchLichessGame: env.fetchGame }));
vi.mock("@/sections/settings/accountsStore", () => ({
  isMyName: (name?: string) => name === "daro",
}));
vi.mock("@/sections/loadGame/loadGameButton", () => ({
  default: (props: Record<string, unknown>) => {
    env.props = props;
    env.setGame = props.setGame as typeof env.setGame;
    return <button type="button">{props.label as string}</button>;
  },
}));

const PGN =
  '[White "daro"]\n[Black "Bob"]\n\n1. e4 e5 2. Nf3 (2. Bc4) 2... Nc6 *';
const review: GameEval = {
  positions: [],
  accuracy: { white: 1, black: 1 },
  settings: {
    engine: EngineName.Stockfish18Lite,
    depth: 14,
    multiPv: 3,
    date: "2026-01-01",
  },
};

let view: Mounted | undefined;
beforeEach(() => {
  env.gameFromUrl = undefined;
  env.query = {};
  env.replace.mockReset().mockResolvedValue(true);
  env.fetchGame.mockReset();
});
afterEach(async () => {
  await view?.unmount();
  view = undefined;
});

const treePgn = (store: ReturnType<typeof createStore>) =>
  writePgn(store.get(treeAtom));

describe("LoadGame button", () => {
  it("says Load a game as a contained button when nothing is there", async () => {
    view = await mount(<LoadGame />);
    byRole(view.container, "button", "Load a game");
    expect(env.props).toMatchObject({
      label: "Load a game",
      variant: "contained",
      size: "medium",
    });
  });

  it("says Load another, outlined, once a game is there, unless told", async () => {
    const store = createStore();
    store.set(treeAtom, addLine(createTree(), ROOT_ID, ["e2e4"]).tree);
    view = await mount(<LoadGame />, store);
    expect(env.props).toMatchObject({
      label: "Load another",
      variant: "outlined",
    });
    await view.unmount();
    view = await mount(<LoadGame variant="contained" />, store);
    expect(env.props).toMatchObject({ variant: "contained" });
  });

  it("draws nothing while a review runs", async () => {
    const store = createStore();
    store.set(evaluationProgressAtom, 5);
    view = await mount(<LoadGame />, store);
    expect(view.container.textContent).toBe("");
  });
});

describe("LoadGame from the dialog", () => {
  it("clears the query, then loads the pasted text with its variations", async () => {
    const store = createStore();
    view = await mount(<LoadGame />, store);
    await click(byRole(view.container, "button", "Load a game"));
    await env.setGame!(new Chess(), PGN);
    await settle();
    expect(env.replace).toHaveBeenCalledWith(
      { pathname: "/analysis", query: {} },
      undefined,
      { shallow: true, scroll: false }
    );
    expect(treePgn(store)).toBe(writePgn(loadTree(PGN)));
    expect(treePgn(store)).toContain("Bc4");
    expect(store.get(gameLoadedAtom)).toBe(true);
    expect(store.get(cursorAtom)).toBe(ROOT_ID);
    expect(store.get(boardOrientationAtom)).toBe(true);
  });

  it("loads the main line of the game when the text is unreadable", async () => {
    const store = createStore();
    view = await mount(<LoadGame />, store);
    const game = new Chess();
    game.move("d4");
    await env.setGame!(game, "garbage ((( text");
    expect(store.get(treeAtom).root.children[0].move?.san).toBe("d4");
  });

  it("shows a notice and changes nothing when nothing can be read", async () => {
    const store = createStore();
    const before = store.get(treeAtom);
    view = await mount(<LoadGame />, store);
    const broken = { pgn: () => "also garbage" } as unknown as Chess;
    await env.setGame!(broken, "garbage ((( text");
    expect(store.get(treeNoticeAtom)).toEqual({
      message: "This game could not be read",
    });
    expect(store.get(treeAtom)).toBe(before);
  });

  it("loads the same text again each time", async () => {
    const store = createStore();
    view = await mount(<LoadGame />, store);
    await env.setGame!(new Chess(), PGN);
    const first = store.get(treeAtom);
    await env.setGame!(new Chess(), PGN);
    expect(store.get(treeAtom)).not.toBe(first);
  });
});

describe("LoadGame from Games", () => {
  const saved = (over: Record<string, unknown> = {}) => ({
    id: 4,
    pgn: PGN,
    white: { name: "Bob" },
    black: { name: "daro" },
    ...over,
  });

  it("loads the game with its review and seats the owner at the bottom", async () => {
    env.gameFromUrl = saved({ eval: review });
    const store = createStore();
    view = await mount(<LoadGame />, store);
    expect(treePgn(store)).toBe(writePgn(loadTree(PGN)));
    expect(store.get(gameEvalAtom)).toBe(review);
    expect(store.get(boardOrientationAtom)).toBe(false);
    expect(store.get(gameLoadedAtom)).toBe(true);
  });

  it("keeps White at the bottom for a game without an owner", async () => {
    env.gameFromUrl = saved({
      white: { name: "Ann" },
      black: { name: "Bob" },
    });
    const store = createStore();
    store.set(boardOrientationAtom, false);
    view = await mount(<LoadGame />, store);
    expect(store.get(boardOrientationAtom)).toBe(true);
  });

  it("does not replace the board when the saved game comes back equal", async () => {
    env.gameFromUrl = saved();
    const store = createStore();
    store.set(treeAtom, loadTree(PGN));
    store.set(cursorAtom, store.get(treeAtom).root.children[0].id);
    const cursor = store.get(cursorAtom);
    view = await mount(<LoadGame />, store);
    expect(store.get(cursorAtom)).toBe(cursor);
    expect(store.get(gameLoadedAtom)).toBe(true);
    expect(store.get(gameEvalAtom)).toBeUndefined();
  });

  it("attaches the stored review to an equal board only when none is shown", async () => {
    env.gameFromUrl = saved({ eval: review });
    const store = createStore();
    store.set(treeAtom, loadTree(PGN));
    view = await mount(<LoadGame />, store);
    expect(store.get(gameEvalAtom)).toBe(review);
    expect(store.get(reviewedLineAtom)).toBeDefined();
    await view.unmount();

    const other = { ...review, accuracy: { white: 2, black: 2 } };
    const shown = createStore();
    shown.set(treeAtom, loadTree(PGN));
    shown.set(gameEvalAtom, other);
    view = await mount(<LoadGame />, shown);
    expect(shown.get(gameEvalAtom)).toBe(other);
  });

  it("shows the notice for a saved game that cannot be read", async () => {
    env.gameFromUrl = saved({ pgn: "(((" });
    const store = createStore();
    view = await mount(<LoadGame />, store);
    expect(store.get(treeNoticeAtom)?.message).toBe(
      "This game could not be read"
    );
  });
});

describe("LoadGame from Lichess", () => {
  it("fetches, loads with White at the bottom, and honours orientation=black", async () => {
    env.query = { lichessGameId: "abc" };
    env.fetchGame.mockResolvedValue(PGN);
    const store = createStore();
    store.set(boardOrientationAtom, false);
    view = await mount(<LoadGame />, store);
    await settle();
    expect(env.fetchGame).toHaveBeenCalledWith("abc");
    expect(treePgn(store)).toBe(writePgn(loadTree(PGN)));
    expect(store.get(boardOrientationAtom)).toBe(true);
    await view.unmount();

    env.query = { lichessGameId: "abd", orientation: "black" };
    const black = createStore();
    view = await mount(<LoadGame />, black);
    await settle();
    expect(black.get(boardOrientationAtom)).toBe(false);
  });

  it("does nothing when the fetch does not give a string", async () => {
    env.query = { lichessGameId: "abc" };
    env.fetchGame.mockResolvedValue({ error: "nope" });
    const store = createStore();
    const before = store.get(treeAtom);
    view = await mount(<LoadGame />, store);
    await settle();
    expect(store.get(treeAtom)).toBe(before);
    expect(store.get(treeNoticeAtom)).toBeUndefined();
  });
});
