import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { Chess } from "chess.js";
import { openings } from "@/data/openings";
import {
  createOpeningLinesLoader,
  findLastOpening,
  findOpening,
  findOpeningByBoard,
  lineFromRecord,
  linesOfFamily,
  openingFamily,
  OPENING_COUNT,
  searchOpeningLines,
  type OpeningLinesFile,
} from "./index";

const fensOf = (moves: string[]) => {
  const chess = new Chess();
  return moves.map((m) => {
    chess.move(m);
    return chess.fen();
  });
};

describe("opening lookup", () => {
  it("names well known positions", () => {
    const fens = fensOf([
      "e4",
      "c5",
      "Nf3",
      "d6",
      "d4",
      "cxd4",
      "Nxd4",
      "Nf6",
      "Nc3",
      "a6",
    ]);
    expect(findOpening(fens[1])?.name).toBe("Sicilian Defense");
    expect(findOpening(fens[1])?.eco).toBe("B20");
    expect(findOpening(fens[9])?.name).toContain("Najdorf");
  });

  it("returns undefined for unnamed or unknown positions", () => {
    expect(
      findOpening("rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1")
    ).toBeUndefined();
    expect(
      findOpening(fensOf(["h4", "h5", "a4", "a5", "Rh3", "Rh6"])[5])
    ).toBeUndefined();
  });

  it("ignores move counters and spurious en passant squares", () => {
    const fen = fensOf(["e4", "c5"])[1];
    expect(findOpening(fen.replace(/ \d+ \d+$/, " 5 40"))).toBeDefined();
    const withEp =
      "rnbqkbnr/pp1ppppp/8/2p5/4P3/8/PPPP1PPP/RNBQKBNR w KQkq c6 0 2";
    expect(findOpening(withEp)?.name).toBe("Sicilian Defense");
  });

  it("finds the opening by board placement as the old data did", () => {
    expect(
      findOpeningByBoard("rnbqkbnr/pp1ppppp/8/2p5/4P3/8/PPPP1PPP/RNBQKBNR")
        ?.name
    ).toBe("Sicilian Defense");
  });

  it("finds the last named opening along a game", () => {
    const fens = fensOf([
      "e4",
      "e5",
      "Nf3",
      "Nc6",
      "Bb5",
      "a6",
      "Ba4",
      "Nf6",
      "h3",
      "h6",
      "a3",
      "a5",
    ]);
    const hit = findLastOpening(fens);
    expect(hit?.opening.name).toContain("Ruy Lopez");
    expect(hit?.index).toBeLessThan(fens.length - 1);
    expect(findLastOpening([])).toBeUndefined();
  });

  it("keeps the legacy openings export working", () => {
    expect(openings).toHaveLength(OPENING_COUNT);
    const sicilian = openings.find(
      (o) => o.fen === "rnbqkbnr/pp1ppppp/8/2p5/4P3/8/PPPP1PPP/RNBQKBNR"
    );
    expect(sicilian?.name).toBe("Sicilian Defense");
  });

  it("is fast: 20,000 lookups take well under a second", () => {
    const fen = fensOf(["e4", "c5", "Nf3"])[2];
    const start = performance.now();
    for (let i = 0; i < 20000; i++) findOpening(fen);
    expect(performance.now() - start).toBeLessThan(1000);
  });

  it("extracts the family", () => {
    expect(openingFamily("Sicilian Defense: Najdorf Variation")).toBe(
      "Sicilian Defense"
    );
    expect(openingFamily("Italian Game")).toBe("Italian Game");
  });
});

describe("opening lines", () => {
  const file = JSON.parse(
    readFileSync(join(__dirname, "../../../public/openings/lines.json"), "utf8")
  ) as OpeningLinesFile;

  it("holds every line and replays legally", () => {
    const total = file.families.reduce((s, f) => s + f.lines.length, 0);
    expect(total).toBe(file.lineCount);
    const italian = file.families.find((f) => f.name === "Italian Game");
    expect(italian).toBeDefined();
    for (const line of linesOfFamily(italian!)) {
      const chess = new Chess();
      for (const san of line.san) chess.move(san);
    }
  });

  it("builds names and searches", () => {
    expect(lineFromRecord("Italian Game", ["C50", "", "e4 e5"]).name).toBe(
      "Italian Game"
    );
    expect(
      lineFromRecord("Italian Game", ["C54", "Giuoco Piano", "e4 e5"]).name
    ).toBe("Italian Game: Giuoco Piano");
    const found = searchOpeningLines(file, "najdorf", 5);
    expect(found.length).toBeGreaterThan(0);
    expect(found.every((l) => l.name.toLowerCase().includes("najdorf"))).toBe(
      true
    );
    expect(searchOpeningLines(file, "")).toEqual([]);
  });

  it("loads once and retries after a failure", async () => {
    let calls = 0;
    let fail = true;
    const load = createOpeningLinesLoader(async (url) => {
      calls++;
      expect(url).toContain("/openings/lines.json");
      if (fail) throw new Error("offline");
      return file;
    });
    await expect(load()).rejects.toThrow("offline");
    fail = false;
    expect((await load()).lineCount).toBe(file.lineCount);
    await load();
    expect(calls).toBe(2);
  });
});
