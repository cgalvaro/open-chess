// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { MoveClassification, EngineName } from "@/types/enums";
import type { GameEval, PositionEval } from "@/types/eval";
import { gameEvalAtom } from "../../states";
import { byRole, mount, queryByRole, type Mounted } from "../../panelTestUtils";
import { graphName, pointLabel, toChartData } from "./graphData";
import GraphTab from ".";
import CustomTooltip from "./tooltip";

vi.mock("@/hooks/useChessActions", () => ({
  useChessActions: () => ({ goToMove: vi.fn() }),
}));

beforeAll(() => {
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
});

const pos = (
  line?: { cp?: number; mate?: number },
  moveClassification?: MoveClassification
): PositionEval => ({
  lines: line ? [{ pv: [], depth: 14, multiPv: 1, ...line }] : [],
  moveClassification,
});

const review = (positions: PositionEval[]): GameEval => ({
  positions,
  accuracy: { white: 90, black: 80 },
  settings: {
    engine: EngineName.Stockfish18Lite,
    depth: 14,
    multiPv: 3,
    date: "2026-01-01",
  },
});

describe("graph points", () => {
  it("clamps centipawns, plots mates at the clamp and no value at 0", () => {
    const data = toChartData([
      pos({ cp: 50 }),
      pos({ cp: 1000 }),
      pos({ cp: -1000 }),
      pos({ mate: 2 }),
      pos({ mate: -4 }),
      pos(),
    ]);
    expect(data.map((d) => d.value)).toEqual([0.5, 3, -3, 3, -3, 0]);
    expect(data.map((d) => d.moveNb)).toEqual([0, 1, 2, 3, 4, 5]);
  });

  it("names the chart with correct singular and plural", () => {
    const I = MoveClassification.Inaccuracy;
    const M = MoveClassification.Mistake;
    const B = MoveClassification.Blunder;
    expect(
      graphName([pos(), pos({ cp: 1 }, I), pos({ cp: 1 }, M), pos({}, B)])
    ).toBe("Evaluation over the game. 1 inaccuracy, 1 mistake, 1 blunder.");
    expect(graphName([pos()])).toBe(
      "Evaluation over the game. 0 inaccuracies, 0 mistakes, 0 blunders."
    );
    expect(
      graphName([
        pos({}, I),
        pos({}, I),
        pos({}, M),
        pos({}, M),
        pos({}, B),
        pos({}, B),
      ])
    ).toBe("Evaluation over the game. 2 inaccuracies, 2 mistakes, 2 blunders.");
  });

  it("labels points Start, 1., 1… and 12.", () => {
    expect(pointLabel(0)).toBe("Start");
    expect(pointLabel(1)).toBe("1.");
    expect(pointLabel(2)).toBe("1…");
    expect(pointLabel(23)).toBe("12.");
  });
});

describe("CustomTooltip", () => {
  const render = async (props: Record<string, unknown>) =>
    mount(<CustomTooltip {...(props as object)} />);

  it("draws nothing when inactive or without payload", async () => {
    const a = await render({ active: false, payload: [] });
    expect(a.container.textContent).toBe("");
    const b = await render({ active: true, payload: [] });
    expect(b.container.textContent).toBe("");
  });

  it("shows the label then the evaluation, ? without one", async () => {
    const a = await render({
      active: true,
      payload: [{ payload: { moveNb: 2, value: 0, cp: -120 } }],
    });
    expect(a.container.textContent).toBe("1…−1.20");
    const b = await render({
      active: true,
      payload: [{ payload: { moveNb: 0, value: 0 } }],
    });
    expect(b.container.textContent).toBe("Start?");
  });
});

describe("GraphTab", () => {
  let view: Mounted | undefined;
  afterEach(async () => {
    await view?.unmount();
    view = undefined;
  });

  it("draws nothing without a review", async () => {
    view = await mount(<GraphTab />);
    expect(view.container.textContent).toBe("");
  });

  it("names the chart and labels it once a review exists", async () => {
    const { createStore } = await import("jotai");
    const store = createStore();
    store.set(
      gameEvalAtom,
      review([pos({ cp: 0 }), pos({ cp: 30 }, MoveClassification.Blunder)])
    );
    view = await mount(<GraphTab />, store);
    byRole(
      view.container,
      "img",
      "Evaluation over the game. 0 inaccuracies, 0 mistakes, 1 blunder."
    );
    byRole(view.container, "region", "Evaluation graph");
    expect(view.container.textContent).toContain("Evaluation");
  });

  it("omits the label row when label is false", async () => {
    const { createStore } = await import("jotai");
    const store = createStore();
    store.set(gameEvalAtom, review([pos({ cp: 0 }), pos({ cp: 30 })]));
    view = await mount(<GraphTab label={false} />, store);
    expect(view.container.textContent).not.toContain("Evaluation");
    expect(queryByRole(view.container, "img")).toBeDefined();
  });
});
