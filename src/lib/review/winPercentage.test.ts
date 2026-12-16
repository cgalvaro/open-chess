import { describe, expect, it } from "vitest";
import type { LineEval } from "@/types/eval";
import {
  getLineWinPercentage,
  getPositionWinPercentage,
} from "./winPercentage";

const cpLine = (cp: number): LineEval => ({ pv: [], cp, depth: 1, multiPv: 1 });
const mateLine = (mate: number): LineEval => ({
  pv: [],
  mate,
  depth: 1,
  multiPv: 1,
});

describe("getLineWinPercentage", () => {
  it.each([
    [-5000, 2.4552563658567763],
    [-1000, 2.4552563658567763],
    [-999, 2.4640903050102025],
    [-500, 13.692834003181723],
    [-100, 40.89741028083871],
    [-1, 49.90794810400108],
    [0, 50],
    [1, 50.09205189599892],
    [100, 59.10258971916129],
    [500, 86.30716599681827],
    [999, 97.53590969498981],
    [1000, 97.54474363414323],
    [5000, 97.54474363414323],
  ])("cp %d gives %d", (cp, expected) => {
    expect(getLineWinPercentage(cpLine(cp))).toBe(expected);
  });

  it("gives 100 for a positive mate and 0 otherwise", () => {
    expect(getLineWinPercentage(mateLine(1))).toBe(100);
    expect(getLineWinPercentage(mateLine(7))).toBe(100);
    expect(getLineWinPercentage(mateLine(0))).toBe(0);
    expect(getLineWinPercentage(mateLine(-1))).toBe(0);
    expect(getLineWinPercentage(mateLine(-3))).toBe(0);
  });

  it("lets cp win over mate", () => {
    expect(
      getLineWinPercentage({ pv: [], cp: 0, mate: 3, depth: 1, multiPv: 1 })
    ).toBe(50);
  });

  it("throws without cp and mate", () => {
    expect(() =>
      getLineWinPercentage({ pv: [], depth: 1, multiPv: 1 })
    ).toThrow(new Error("No cp or mate in line"));
  });
});

describe("getPositionWinPercentage", () => {
  it("reads the first line only", () => {
    expect(
      getPositionWinPercentage({
        lines: [
          { pv: [], cp: 120, depth: 1, multiPv: 1 },
          { pv: [], cp: -300, depth: 1, multiPv: 2 },
        ],
      })
    ).toBe(60.86996650452808);
  });

  it("throws a TypeError without lines", () => {
    expect(() => getPositionWinPercentage({ lines: [] })).toThrow(TypeError);
  });
});
