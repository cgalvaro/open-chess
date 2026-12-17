// @vitest-environment jsdom
import { createStore } from "jotai";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { addLine, createTree, getNode, ROOT_ID, writePgn } from "@/lib/tree";
import { commentEditorAtom, cursorAtom, treeAtom } from "../states";
import {
  byRole,
  click,
  mount,
  press,
  queryByRole,
  type Mounted,
} from "../panelTestUtils";
import PanelToolBar from ".";

vi.mock("@/lib/sounds", () => ({ play: vi.fn(async () => undefined) }));
vi.mock("./saveButton", () => ({
  default: () => null,
  useSaveGame: () => ({
    visible: false,
    label: "",
    done: false,
    save: vi.fn(),
    enabled: false,
  }),
}));

let view: Mounted | undefined;
afterEach(async () => {
  await view?.unmount();
  view = undefined;
});

const tree = addLine(createTree(), ROOT_ID, ["e2e4", "e7e5", "g1f3"]).tree;
const ids = () => {
  const out: string[] = [];
  let node = tree.root;
  while (node.children[0]) {
    node = node.children[0];
    out.push(node.id);
  }
  return out;
};

const disabled = (name: string) =>
  (byRole(view!.container, "button", name) as HTMLButtonElement).disabled;

const setup = async (cursor: string, ui = <PanelToolBar />) => {
  const store = createStore();
  store.set(treeAtom, tree);
  store.set(cursorAtom, cursor);
  view = await mount(ui, store);
  return store;
};

describe("PanelToolBar", () => {
  it("is a named toolbar with the four navigation buttons", async () => {
    await setup(ROOT_ID);
    byRole(view!.container, "toolbar", "Move navigation");
    for (const name of [
      "First position",
      "Previous move",
      "Next move",
      "Last position",
      "Flip board",
    ]) {
      byRole(view!.container, "button", name);
    }
  });

  it("disables by position: start, middle and end", async () => {
    await setup(ROOT_ID);
    expect(disabled("First position")).toBe(true);
    expect(disabled("Previous move")).toBe(true);
    expect(disabled("Next move")).toBe(false);
    expect(disabled("Last position")).toBe(false);
    await view!.unmount();

    await setup(ids()[1]);
    expect(disabled("First position")).toBe(false);
    expect(disabled("Previous move")).toBe(false);
    expect(disabled("Next move")).toBe(false);
    expect(disabled("Last position")).toBe(false);
    await view!.unmount();

    await setup(ids()[2]);
    expect(disabled("Next move")).toBe(true);
    expect(disabled("Last position")).toBe(true);
    expect(disabled("Previous move")).toBe(false);
  });

  it("navigates with the buttons and the keys", async () => {
    const store = await setup(ROOT_ID);
    await click(byRole(view!.container, "button", "Next move"));
    expect(store.get(cursorAtom)).toBe(ids()[0]);
    await press("ArrowRight");
    expect(store.get(cursorAtom)).toBe(ids()[1]);
    await press("End");
    expect(store.get(cursorAtom)).toBe(ids()[2]);
    await press("ArrowLeft");
    expect(store.get(cursorAtom)).toBe(ids()[1]);
    await press("Home");
    expect(store.get(cursorAtom)).toBe(ROOT_ID);
  });

  it("opens the comment editor with c, but not on the start position", async () => {
    const store = await setup(ROOT_ID);
    await press("c");
    expect(store.get(commentEditorAtom)).toBeUndefined();
    await view!.unmount();
    const second = await setup(ids()[0]);
    await press("c");
    expect(second.get(commentEditorAtom)).toBe(ids()[0]);
    expect(getNode(tree, ids()[0])).toBeDefined();
  });

  it("hides the key hint when compact and keeps the Flip name", async () => {
    await setup(ROOT_ID, <PanelToolBar compact />);
    expect(view!.container.querySelector("kbd")).toBeNull();
    byRole(view!.container, "button", "Flip board");
  });

  it("keeps the phone dock to four keys: previous, next, flip, more", async () => {
    await setup(ids()[0], <PanelToolBar compact />);
    const names = Array.from(
      view!.container.querySelectorAll("[role=toolbar] button")
    ).map((b) => b.getAttribute("aria-label"));
    expect(names).toEqual([
      "Previous move",
      "Next move",
      "Flip board",
      "More actions",
    ]);
  });

  describe("Copy PGN", () => {
    beforeEach(() =>
      vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] })
    );
    afterEach(() => vi.useRealTimers());

    it("is disabled without moves", async () => {
      const store = createStore();
      view = await mount(<PanelToolBar />, store);
      expect(disabled("Copy PGN")).toBe(true);
    });

    it("writes the PGN, says PGN copied, then goes back after 1.6 s", async () => {
      const writeText = vi.fn(async () => undefined);
      Object.defineProperty(navigator, "clipboard", {
        value: { writeText },
        configurable: true,
      });
      await setup(ROOT_ID);
      await click(byRole(view!.container, "button", "Copy PGN"));
      expect(writeText).toHaveBeenCalledWith(writePgn(tree));
      byRole(view!.container, "button", "PGN copied");
      const { act } = await import("react");
      await act(async () => {
        vi.advanceTimersByTime(1700);
      });
      expect(
        queryByRole(view!.container, "button", "PGN copied")
      ).toBeUndefined();
      byRole(view!.container, "button", "Copy PGN");
    });

    it("stays as it was when the clipboard rejects", async () => {
      Object.defineProperty(navigator, "clipboard", {
        value: {
          writeText: vi.fn(async () => {
            throw new Error("denied");
          }),
        },
        configurable: true,
      });
      await setup(ROOT_ID);
      await click(byRole(view!.container, "button", "Copy PGN"));
      byRole(view!.container, "button", "Copy PGN");
    });
  });
});
