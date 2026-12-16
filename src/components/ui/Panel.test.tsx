// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { mount, type Mounted } from "@/sections/analysis/panelTestUtils";
import { Panel } from "./Panel";

describe("Panel", () => {
  let view: Mounted | undefined;
  afterEach(async () => {
    await view?.unmount();
    view = undefined;
  });

  it("renders a div by default", async () => {
    view = await mount(<Panel>content</Panel>);
    const el = view.container.querySelector("[data-panel]");
    expect(el?.tagName).toBe("DIV");
  });

  it("renders the element named by `as`, so a labelled section is a region", async () => {
    view = await mount(
      <Panel as="section" aria-label="Engine">
        content
      </Panel>
    );
    const el = view.container.querySelector("[data-panel]");
    expect(el?.tagName).toBe("SECTION");
    expect(el?.hasAttribute("as")).toBe(false);
    expect(el?.getAttribute("aria-label")).toBe("Engine");
  });
});
