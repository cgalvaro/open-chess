import { describe, expect, it } from "vitest";
import type { OpeningLinesFile } from "./index";
import { searchOpenings } from "./search";

const file: OpeningLinesFile = {
  version: 1,
  builtAt: "",
  source: "",
  lineCount: 5,
  families: [
    {
      name: "Caro-Kann Defense",
      eco: "B10-B19",
      lines: [
        ["B12", "Advance Variation", "e4 c6 d4 d5 e5"],
        ["B10", "", "e4 c6"],
        [
          "B12",
          "Advance Variation, Short Variation",
          "e4 c6 d4 d5 e5 Bf5 Nf3 e6",
        ],
      ],
    },
    {
      name: "Sicilian Defense",
      eco: "B20-B99",
      lines: [["B50", "Caro-Kann Variation", "e4 c5 Nf3 d6"]],
    },
  ],
};

describe("searchOpenings", () => {
  it("returns nothing for an empty query", () => {
    expect(searchOpenings(file, "  ")).toEqual([]);
  });
  it("puts the family itself first, then shorter lines", () => {
    const names = searchOpenings(file, "caro-kann").map((l) => l.name);
    expect(names[0]).toBe("Caro-Kann Defense");
    expect(names.at(-1)).toBe("Sicilian Defense: Caro-Kann Variation");
  });
  it("matches words in any order", () => {
    const names = searchOpenings(file, "advance caro").map((l) => l.name);
    expect(names[0]).toBe("Caro-Kann Defense: Advance Variation");
  });
  it("finds an ECO code", () => {
    expect(searchOpenings(file, "B50")).toHaveLength(1);
  });
  it("lists a name and code once, with its shortest line", () => {
    const dup: OpeningLinesFile = {
      ...file,
      families: [
        {
          name: "Caro-Kann Defense",
          eco: "B10",
          lines: [
            ["B10", "", "e4 c6 Nc3 d5"],
            ["B10", "", "e4 c6"],
          ],
        },
      ],
    };
    const found = searchOpenings(dup, "caro");
    expect(found).toHaveLength(1);
    expect(found[0].san).toEqual(["e4", "c6"]);
  });
  it("honours the limit", () => {
    expect(searchOpenings(file, "caro", 2)).toHaveLength(2);
  });
});
