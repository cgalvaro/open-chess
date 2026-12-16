// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { mount, type Mounted } from "@/sections/analysis/panelTestUtils";
import { MastersBar, tinyParts } from "./ResultBar";

describe("ResultBar", () => {
  let view: Mounted | undefined;
  afterEach(async () => {
    await view?.unmount();
    view = undefined;
  });

  it("finds the parts too small for a figure", () => {
    const parts = [{ pct: 80 }, { pct: 15 }, { pct: 5 }, { pct: 0 }];
    expect(tinyParts(parts, "md")).toEqual([{ pct: 5 }]);
    expect(tinyParts(parts, "sm")).toEqual([{ pct: 15 }, { pct: 5 }]);
  });

  it("writes the figure of a tiny segment under the bar", async () => {
    view = await mount(
      <MastersBar result={{ white: 3, draws: 40, black: 57 }} />
    );
    expect(view.container.textContent).toContain("3% White");
  });

  it("adds nothing when every segment carries its own figure", async () => {
    view = await mount(
      <MastersBar result={{ white: 30, draws: 30, black: 40 }} />
    );
    expect(view.container.textContent).not.toContain("% White");
  });
});
