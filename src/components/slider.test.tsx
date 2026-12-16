// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import {
  allByRole,
  byRole,
  mount,
  type Mounted,
} from "@/sections/analysis/panelTestUtils";
import Slider from "./slider";

describe("Slider", () => {
  let view: Mounted | undefined;
  afterEach(async () => {
    await view?.unmount();
    view = undefined;
  });

  it("is named by its visible label, whatever the label's spaces", async () => {
    view = await mount(
      <Slider
        label="Search depth"
        value={12}
        setValue={() => {}}
        min={1}
        max={20}
      />
    );
    byRole(view.container, "slider", "Search depth");
    const labelledBy = allByRole(view.container, "slider")[0].getAttribute(
      "aria-labelledby"
    );
    expect(labelledBy).toBeTruthy();
    expect(labelledBy).not.toMatch(/\s/);
  });

  it("two sliders with the same label keep separate names", async () => {
    view = await mount(
      <>
        <Slider label="Depth" value={1} setValue={() => {}} min={1} max={5} />
        <Slider label="Depth" value={2} setValue={() => {}} min={1} max={5} />
      </>
    );
    expect(allByRole(view.container, "slider")).toHaveLength(2);
  });

  it("marks every marksFilter-th value counting from min", async () => {
    view = await mount(
      <Slider
        label="Lines"
        value={3}
        setValue={() => {}}
        min={1}
        max={10}
        marksFilter={3}
      />
    );
    const marks = Array.from(
      view.container.querySelectorAll(".MuiSlider-markLabel")
    ).map((m) => m.textContent);
    expect(marks).toEqual(["1", "4", "7", "10"]);
  });

  it("draws no marks without a filter", async () => {
    view = await mount(
      <Slider label="Lines" value={3} setValue={() => {}} min={1} max={10} />
    );
    expect(
      view.container.querySelectorAll(".MuiSlider-markLabel")
    ).toHaveLength(0);
  });
});
