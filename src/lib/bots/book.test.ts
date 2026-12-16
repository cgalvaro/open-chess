import { describe, expect, it } from "vitest";
import { createRng } from "@/lib/rng";
import { BOOK_LINES, bookCandidates, compiledBook, getBookMove } from "./book";
import { LADDER } from "./ladder";
import { OPENING_PLIES } from "./opening";

describe("opening book", () => {
  it("every line is legal from the start position and ids are unique", () => {
    const lines = compiledBook();
    expect(lines).toHaveLength(BOOK_LINES.length);
    expect(new Set(BOOK_LINES.map((l) => l.id)).size).toBe(BOOK_LINES.length);
    // Every line covers the opening plies the Maia bots never leave to Maia.
    for (const l of lines)
      expect(l.uci.length, l.id).toBeGreaterThanOrEqual(OPENING_PLIES);
  });

  it("every ladder repertoire names existing lines", () => {
    const ids = new Set(BOOK_LINES.map((l) => l.id));
    for (const bot of LADDER) {
      for (const side of ["white", "black"] as const) {
        for (const id of Object.keys(bot.repertoire[side] ?? {})) {
          expect(ids.has(id), `${bot.id} ${side} ${id}`).toBe(true);
        }
      }
    }
  });

  it("gives mainstream first moves", () => {
    const first = bookCandidates([]).map((c) => c.uci);
    expect(first.slice(0, 2).sort()).toEqual(["d2d4", "e2e4"]);
  });

  it("follows the repertoire and still varies", () => {
    const pip = LADDER.find((b) => b.id === "pip")!;
    const rng = createRng(3);
    const seen = new Map<string, number>();
    for (let i = 0; i < 400; i++) {
      // Pip as White after 1.e4 e5: Qh5 or Bc4 most of the time.
      const m = getBookMove(["e2e4", "e7e5"], pip.repertoire, rng)!;
      seen.set(m, (seen.get(m) ?? 0) + 1);
    }
    const favourite = (seen.get("d1h5") ?? 0) + (seen.get("f1c4") ?? 0);
    expect(favourite / 400).toBeGreaterThan(0.6);
    expect(seen.size).toBeGreaterThan(1);
  });

  it("varies the first move by repertoire", () => {
    const theo = LADDER.find((b) => b.id === "theo")!;
    const kasper = LADDER.find((b) => b.id === "kasper")!;
    const top = (rep: typeof theo.repertoire) => bookCandidates([], rep)[0].uci;
    expect(top(theo.repertoire)).toBe("d2d4");
    expect(["c2c4", "g1f3"]).toContain(top(kasper.repertoire));
  });

  it("is out of book after an unknown move", () => {
    expect(getBookMove(["a2a3"], undefined, createRng(1))).toBeNull();
    expect(bookCandidates(["e2e4", "a7a6"])).toEqual([]);
  });
});
