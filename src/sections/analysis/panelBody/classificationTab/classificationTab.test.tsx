// @vitest-environment jsdom
import { createStore } from "jotai";
import { act } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { addLine, createTree, ROOT_ID } from "@/lib/tree";
import { currentPositionAtom, treeAtom, treeNoticeAtom } from "../../states";
import { byRole, click, mount, type Mounted } from "../../panelTestUtils";
import ClassificationTab from ".";

vi.mock("../../moveTree", () => ({
  default: () => <div data-testid="move-tree" />,
}));

let view: Mounted | undefined;
afterEach(async () => {
  vi.useRealTimers();
  await view?.unmount();
  view = undefined;
});

const status = () => byRole(view!.container, "status");

describe("ClassificationTab", () => {
  it("says what to do when the tree has no moves", async () => {
    view = await mount(<ClassificationTab />);
    byRole(view.container, "region", "Moves");
    expect(view.container.textContent).toContain(
      "No moves yet. Play one on the board or load a game. A different move at any point becomes a variation, so nothing is lost."
    );
    expect(view.container.querySelector("[data-testid=move-tree]")).toBeNull();
  });

  it("shows the move tree and the opening name when there are moves", async () => {
    const store = createStore();
    store.set(treeAtom, addLine(createTree(), ROOT_ID, ["e2e4"]).tree);
    store.set(currentPositionAtom, { opening: "King's Pawn Game" });
    view = await mount(<ClassificationTab />, store);
    expect(
      view.container.querySelector("[data-testid=move-tree]")
    ).not.toBeNull();
    expect(view.container.textContent).toContain("King's Pawn Game");
    expect(view.container.textContent).not.toContain("No moves yet");
  });

  describe("notice strip", () => {
    beforeEach(() => vi.useFakeTimers());

    it("is hidden without a notice and clears after 3.2 s", async () => {
      const store = createStore();
      view = await mount(<ClassificationTab />, store);
      expect(getComputedStyle(status()).display).toBe("none");
      await act(async () => {
        store.set(treeNoticeAtom, { message: "Move deleted" });
      });
      expect(getComputedStyle(status()).display).toBe("flex");
      expect(status().textContent).toBe("Move deleted");
      await act(async () => {
        vi.advanceTimersByTime(3100);
      });
      expect(store.get(treeNoticeAtom)).toBeDefined();
      await act(async () => {
        vi.advanceTimersByTime(200);
      });
      expect(store.get(treeNoticeAtom)).toBeUndefined();
    });

    it("keeps a notice with an undo for 8 s and Undo restores", async () => {
      const store = createStore();
      const tree = addLine(createTree(), ROOT_ID, ["e2e4"]).tree;
      view = await mount(<ClassificationTab />, store);
      await act(async () => {
        store.set(treeNoticeAtom, {
          message: "Deleted",
          undo: { tree, cursor: ROOT_ID },
        });
      });
      await act(async () => {
        vi.advanceTimersByTime(7900);
      });
      expect(store.get(treeNoticeAtom)).toBeDefined();
      await click(byRole(view.container, "button", "Undo"));
      expect(store.get(treeAtom)).toBe(tree);
      expect(store.get(treeNoticeAtom)?.message).toBe("Restored");
    });
  });
});
