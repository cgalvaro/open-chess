import { describe, expect, it } from "vitest";
import { pageCommands } from "@/sections/command/commands";
import {
  isItemActive,
  MOBILE_MORE,
  NAV_GROUPS,
  sectionLabel,
  sectionOf,
} from "./navConfig";

const items = NAV_GROUPS.flatMap((g) => g.items);
const lit = (path: string) =>
  items.filter((i) => isItemActive(i, path)).map((i) => i.label);

describe("the menu", () => {
  it("lights exactly one place for every page", () => {
    expect(lit("/games")).toEqual(["My games"]);
    expect(lit("/coach")).toEqual(["My games"]);
    expect(lit("/repertoire")).toEqual(["Openings"]);
    expect(lit("/explorer")).toEqual(["Openings"]);
    expect(lit("/analysis")).toEqual(["Analysis"]);
    expect(lit("/play/game")).toEqual(["Play"]);
    expect(sectionLabel("/coach")).toBe("My games");
  });

  it("opens a place with tabs on its first one, and explains every tab", () => {
    for (const item of items.filter((i) => i.tabs)) {
      expect(item.tabs![0].href).toBe(item.href);
      for (const tab of item.tabs!) {
        expect(tab.hint).not.toBe("");
        expect(sectionOf(tab.href)).toBe(item);
      }
    }
    expect(sectionOf("/play")).toBeUndefined();
  });

  it("says what each place under More is for", () => {
    for (const item of MOBILE_MORE) expect(item.hint, item.label).toBeTruthy();
  });

  it("keeps every page one search away", () => {
    const pages = pageCommands();
    for (const [title, href] of [
      ["Games", "/games"],
      ["Coach", "/coach"],
      ["Repertoire", "/repertoire"],
      ["Explorer", "/explorer"],
      ["Analysis", "/analysis"],
    ])
      expect(pages.find((p) => p.title === title)?.href).toBe(href);
    expect(new Set(pages.map((p) => p.id)).size).toBe(pages.length);
  });
});
