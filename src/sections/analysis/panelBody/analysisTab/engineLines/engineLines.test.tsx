// @vitest-environment jsdom
import { Chess } from "chess.js";
import { createStore } from "jotai";
import { afterEach, describe, expect, it, vi } from "vitest";
import { addLine, createTree, ROOT_ID, treeFromChess } from "@/lib/tree";
import type { LineEval } from "@/types/eval";
import {
  currentPositionAtom,
  cursorAtom,
  engineDepthAtom,
  engineMultiPvAtom,
  evaluationProgressAtom,
  treeAtom,
} from "../../../states";
import {
  allByRole,
  byRole,
  click,
  mount,
  type Mounted,
} from "../../../panelTestUtils";
import EngineLines from ".";
import LineEvaluation from "./lineEvaluation";

vi.mock("@/lib/sounds", () => ({ play: vi.fn(async () => undefined) }));
vi.mock("@/sections/engineSettings/engineSettingsDialog", () => ({
  default: () => null,
}));

const PV = [
  "e2e4",
  "e7e5",
  "g1f3",
  "b8c6",
  "f1b5",
  "a7a6",
  "b5a4",
  "g8f6",
  "e1g1",
  "f8e7",
];

const line = (over: Partial<LineEval> = {}): LineEval => ({
  pv: PV,
  cp: 35,
  depth: 14,
  multiPv: 1,
  ...over,
});

let view: Mounted | undefined;
afterEach(async () => {
  await view?.unmount();
  view = undefined;
});

describe("LineEvaluation", () => {
  const moveButtons = () => allByRole(view!.container, "button");

  it("draws skeletons and no tooltip below depth 6", async () => {
    view = await mount(
      <ul>
        <LineEvaluation line={line({ depth: 5 })} top />
      </ul>
    );
    const item = view.container.querySelector("li")!;
    expect(item.getAttribute("title")).toBeNull();
    expect(moveButtons()).toHaveLength(0);
    expect(item.textContent).toBe("");
  });

  it("shows the chip and the moves, with the tooltip", async () => {
    view = await mount(
      <ul>
        <LineEvaluation line={line()} top />
      </ul>
    );
    const item = view.container.querySelector("li")!;
    expect(item.getAttribute("title")).toBe(
      "Click a move to add this line as a variation"
    );
    expect(item.textContent).toContain("+0.35");
    expect(moveButtons()).toHaveLength(10);
  });

  it("adds eight plies as a variation and goes to the clicked move", async () => {
    const store = createStore();
    // 1.d4 is the main line, so the engine line becomes a variation.
    const base = addLine(createTree(), ROOT_ID, ["d2d4"]).tree;
    store.set(treeAtom, base);
    view = await mount(
      <ul>
        <LineEvaluation line={line()} top />
      </ul>,
      store
    );
    await click(moveButtons()[2]);
    const tree = store.get(treeAtom);
    expect(tree.root.children).toHaveLength(2);
    let depth = 0;
    let node = tree.root.children[1];
    while (node) {
      depth += 1;
      node = node.children[0];
    }
    expect(depth).toBe(8);
    expect(store.get(cursorAtom)).toBe(
      tree.root.children[1].children[0].children[0].id
    );
  });

  it("ignores a stale line without changing anything", async () => {
    const store = createStore();
    const base = addLine(createTree(), ROOT_ID, ["d2d4"]).tree;
    store.set(treeAtom, base);
    store.set(cursorAtom, base.root.children[0].id);
    view = await mount(
      <ul>
        <LineEvaluation line={line()} top />
      </ul>,
      store
    );
    await click(moveButtons()[0]);
    expect(store.get(treeAtom)).toBe(base);
    expect(store.get(cursorAtom)).toBe(base.root.children[0].id);
  });
});

describe("EngineLines", () => {
  const checkmate = () => {
    const chess = new Chess();
    for (const san of ["f3", "e5", "g4", "Qh4#"]) chess.move(san);
    return treeFromChess(chess);
  };

  it("draws placeholder lines per setting and the depth 0 header", async () => {
    const store = createStore();
    store.set(engineMultiPvAtom, 4);
    view = await mount(<EngineLines />, store);
    expect(
      view.container.querySelector("[aria-label='Engine']")
    ).not.toBeNull();
    const list = view.container.querySelector("ul[aria-label='Engine lines']")!;
    expect(list.querySelectorAll("li")).toHaveLength(4);
    expect(view.container.textContent).toContain("depth 0");
    expect(byRole(view.container, "status").textContent).toBe("Thinking");
    byRole(view.container, "button", "Engine settings");
  });

  it("says Reviewing while a review runs, nothing when deep enough", async () => {
    const store = createStore();
    store.set(evaluationProgressAtom, 10);
    view = await mount(<EngineLines />, store);
    expect(byRole(view.container, "status").textContent).toBe("Reviewing");
    await view.unmount();

    const deep = createStore();
    deep.set(engineDepthAtom, 14);
    deep.set(currentPositionAtom, {
      eval: { lines: [line({ depth: 14 })] },
    });
    view = await mount(<EngineLines />, deep);
    expect(byRole(view.container, "status").textContent).toBe("");
    expect(view.container.textContent).toContain("depth 14");
    expect(view.container.textContent).toContain("+0.35");
  });

  it("says game over and the checkmate sentence at mate", async () => {
    const store = createStore();
    const tree = checkmate();
    store.set(treeAtom, tree);
    let id = ROOT_ID;
    let node = tree.root;
    while (node.children[0]) {
      node = node.children[0];
      id = node.id;
    }
    store.set(cursorAtom, id);
    view = await mount(<EngineLines />, store);
    expect(view.container.textContent).toContain("game over");
    expect(view.container.textContent).toContain(
      "Checkmate. There is nothing left to calculate."
    );
    expect(byRole(view.container, "status").textContent).toBe("");
  });
});
