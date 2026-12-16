import { describe, expect, it } from "vitest";
import { DARO_MIN_ELO } from "@/lib/engines/daro";
import { LADDER, getLadderBot, ladderIndex } from "./ladder";
import { STOCKFISH_MIN_ELO } from "./stockfishBot";

describe("ladder roster", () => {
  it("has eight to ten bots from about 600 to 2200, weakest first", () => {
    expect(LADDER.length).toBeGreaterThanOrEqual(8);
    expect(LADDER.length).toBeLessThanOrEqual(10);
    expect(LADDER[0].elo).toBeLessThanOrEqual(650);
    expect(LADDER[LADDER.length - 1].elo).toBeGreaterThanOrEqual(2150);
    for (let i = 1; i < LADDER.length; i++) {
      expect(LADDER[i].elo).toBeGreaterThan(LADDER[i - 1].elo);
    }
  });

  it("uses Daro at the bottom, Maia in the middle and Stockfish at the top", () => {
    const kinds = LADDER.map((b) => b.engine);
    const firstMaia = kinds.indexOf("maia");
    const lastMaia = kinds.lastIndexOf("maia");
    const firstStockfish = kinds.indexOf("stockfish");
    expect(kinds[0]).toBe("daro");
    expect(firstMaia).toBeGreaterThan(0);
    expect(firstStockfish).toBeGreaterThan(lastMaia);
    expect(kinds.slice(0, firstMaia).every((k) => k === "daro")).toBe(true);
    expect(kinds.slice(firstStockfish).every((k) => k === "stockfish")).toBe(
      true
    );
    // Maia-2 reaches about 1275 to 1635 on the app's scale (A15d): its rungs
    // stay inside that range plus 60 and Daro fills the rest.
    for (const b of LADDER.filter((x) => x.engine === "maia"))
      expect(b.elo).toBeGreaterThanOrEqual(1275 - 60);
    for (const b of LADDER.filter((x) => x.engine === "maia"))
      expect(b.elo).toBeLessThanOrEqual(1635 + 60);
    expect(
      kinds.slice(firstMaia, lastMaia + 1).every((k) => k === "maia")
    ).toBe(true);
  });

  it("keeps every Elo inside its engine's range", () => {
    for (const b of LADDER) {
      if (b.engine === "daro")
        expect(b.elo).toBeGreaterThanOrEqual(DARO_MIN_ELO);
      if (b.engine === "stockfish")
        expect(b.elo).toBeGreaterThanOrEqual(STOCKFISH_MIN_ELO);
    }
  });

  it("has unique ids, names and complete descriptions", () => {
    expect(new Set(LADDER.map((b) => b.id)).size).toBe(LADDER.length);
    expect(new Set(LADDER.map((b) => b.name)).size).toBe(LADDER.length);
    for (const b of LADDER) {
      expect(b.description.length).toBeGreaterThan(10);
      expect(b.habit.length).toBeGreaterThan(10);
      expect(b.description).not.toMatch(/\u2014/);
      expect(b.habit).not.toMatch(/\u2014/);
      expect(Object.keys(b.repertoire.white ?? {}).length).toBeGreaterThan(0);
      expect(Object.keys(b.repertoire.black ?? {}).length).toBeGreaterThan(0);
    }
  });

  it("looks bots up by id", () => {
    expect(getLadderBot(LADDER[2].id)).toBe(LADDER[2]);
    expect(getLadderBot("nobody")).toBeUndefined();
    expect(ladderIndex(LADDER[3].id)).toBe(3);
  });
});
