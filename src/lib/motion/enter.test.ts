// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { enterDelay, pageBlocks } from "./enter";

describe("enterDelay", () => {
  it("follows reading order and never makes anyone wait", () => {
    expect(enterDelay(0, 0, 900)).toBe(0);
    expect(enterDelay(450, 0, 900)).toBeGreaterThan(enterDelay(100, 0, 900));
    expect(enterDelay(100, 900, 900)).toBeGreaterThan(enterDelay(100, 0, 900));
    expect(enterDelay(9000, 9000, 900)).toBe(260);
    expect(enterDelay(-50, 0, 0)).toBe(0);
  });
});

describe("pageBlocks", () => {
  const page = (html: string) => {
    const root = document.createElement("main");
    root.innerHTML = html;
    return pageBlocks(root).map((el) => el.id);
  };

  it("takes the parts of the page, not the wrapper around them", () => {
    expect(
      page('<div><header id="a"></header><section id="b"></section></div>')
    ).toEqual(["a", "b"]);
  });

  it("goes down to the framed parts but not inside them", () => {
    expect(
      page(
        '<div id="x"><div id="t"></div><div id="c" data-card><p id="in"></p></div></div><p id="z"></p>'
      )
    ).toEqual(["t", "c", "z"]);
  });
});
