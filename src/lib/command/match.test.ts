import { describe, expect, it } from "vitest";
import { normalise, score, search } from "./match";

const items = [
  { title: "Caro-Kann", words: "course opening" },
  { title: "King's Indian", words: "course opening" },
  { title: "Pin", words: "puzzles" },
  { title: "Openings that pin", words: "puzzles" },
  { title: "Against Müller", words: "game Sicilian Defense B90" },
];
const titles = (q: string) => search(items, q).map((i) => i.title);

describe("command search", () => {
  it("ignores case, accents and apostrophes", () => {
    expect(normalise("Müller’s  Gambit!")).toBe("mullers gambit");
    expect(titles("muller")).toEqual(["Against Müller"]);
    expect(titles("kings")).toEqual(["King's Indian"]);
  });

  it("puts the exact name first, then names that start with it", () => {
    expect(titles("pin")[0]).toBe("Pin");
    expect(titles("caro")).toEqual(["Caro-Kann"]);
  });

  it("needs every word, wherever it is", () => {
    expect(titles("sicilian game")).toEqual(["Against Müller"]);
    expect(titles("sicilian puzzles")).toEqual([]);
  });

  it("lists everything in order for an empty query and honours the limit", () => {
    expect(titles("")).toHaveLength(items.length);
    expect(search(items, "", 2).map((i) => i.title)).toEqual([
      "Caro-Kann",
      "King's Indian",
    ]);
    expect(score(items[0], "zz")).toBe(0);
  });
});
