import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { Chess } from "chess.js";
import {
  applyUserMove,
  createPuzzleLoader,
  decodeBand,
  expectedMove,
  formatLine,
  isClean,
  isFailed,
  isSolved,
  matchesFilter,
  openingTagName,
  pickPuzzle,
  PUZZLE_THEMES,
  puzzleOutcome,
  restoreFen,
  revealSolution,
  selectPuzzle,
  shortenFen,
  startPuzzle,
  themeDescription,
  themeName,
  uciLineToSan,
  uciToSan,
  useHint,
  type Puzzle,
  type PuzzleIndex,
  type PuzzleRecord,
} from "./index";

const puzzle = (over: Partial<Puzzle> = {}): Puzzle => ({
  id: "00008",
  fen: "r6k/pp2r2p/4Rp1Q/3p4/8/1N1P2R1/PqP2bPP/7K b - - 0 24",
  moves: ["f2g3", "e6e7", "b2b1", "b3c1", "b1c1", "h6c1"],
  rating: 1866,
  themes: ["crushing", "hangingPiece", "long", "middlegame"],
  openingTags: [],
  ...over,
});

const mateIn1 = (): Puzzle =>
  puzzle({
    id: "0000H",
    fen: "r4rk1/pp3ppp/8/2bqp2b/3N4/P2Bn2P/1PPN1P2/R1BQ1RK1 w - - 1 15",
    moves: ["d1h5", "d5g2"],
    rating: 916,
    themes: ["mate", "mateIn1", "middlegame", "oneMove"],
  });

describe("puzzle state machine", () => {
  it("plays the opponent's first move and gives the solver the other colour", () => {
    const state = startPuzzle(puzzle());
    expect(state.userColor).toBe("w");
    expect(state.step).toBe(1);
    expect(state.lastMove).toEqual({ from: "f2", to: "g3", uci: "f2g3" });
    expect(new Chess(state.fen).turn()).toBe("w");
    expect(expectedMove(state)?.uci).toBe("e6e7");
  });

  it("walks a correct line to the end with scripted replies", () => {
    let state = startPuzzle(puzzle());
    const first = applyUserMove(state, "e6e7");
    expect(first.kind).toBe("correct");
    expect(first.reply?.uci).toBe("b2b1");
    expect(first.state.step).toBe(3);
    expect(first.fenAfterUserMove).toBeDefined();
    state = first.state;
    const second = applyUserMove(state, { from: "b3", to: "c1" });
    expect(second.kind).toBe("correct");
    expect(second.reply?.uci).toBe("b1c1");
    const last = applyUserMove(second.state, "h6c1");
    expect(last.kind).toBe("solved");
    expect(isSolved(last.state)).toBe(true);
    expect(isClean(last.state)).toBe(true);
    expect(puzzleOutcome(last.state)).toBe("solved");
    expect(expectedMove(last.state)).toBeUndefined();
  });

  it("does not change the position on a wrong move and counts a mistake", () => {
    const state = startPuzzle(puzzle());
    const result = applyUserMove(state, "h2h3");
    expect(result.kind).toBe("wrong");
    expect(result.state.fen).toBe(state.fen);
    expect(result.state.step).toBe(state.step);
    expect(isFailed(result.state)).toBe(true);
    expect(puzzleOutcome(result.state)).toBe("failed");
    // Retrying with the right move still works, but the puzzle stays failed.
    let next = applyUserMove(result.state, "e6e7");
    expect(next.kind).toBe("correct");
    next = applyUserMove(applyUserMove(next.state, "b3c1").state, "h6c1");
    expect(next.kind).toBe("solved");
    expect(isClean(next.state)).toBe(false);
    expect(puzzleOutcome(next.state)).toBe("failed");
  });

  it("rejects illegal moves without a mistake", () => {
    const state = startPuzzle(puzzle());
    const result = applyUserMove(state, "a8a1");
    expect(result.kind).toBe("illegal");
    expect(result.state).toBe(state);
  });

  it("accepts a different checkmate on the final move", () => {
    const p = puzzle({
      fen: "6k1/2p2ppp/8/8/8/8/1Q6/R5K1 b - - 0 1",
      moves: ["c7c6", "a1a8"],
    });
    const state = startPuzzle(p);
    const alt = applyUserMove(state, "b2b8");
    expect(alt.kind).toBe("solved");
    expect(alt.state.solved).toBe(true);
    expect(applyUserMove(state, "a1a8").kind).toBe("solved");
    // A non mating deviation is still wrong.
    expect(applyUserMove(state, "b2b7").kind).toBe("wrong");
  });

  it("requires the promotion piece to match", () => {
    const p = puzzle({
      fen: "8/P6k/8/8/8/8/8/K7 b - - 0 1",
      moves: ["h7h6", "a7a8q"],
    });
    const state = startPuzzle(p);
    expect(applyUserMove(state, "a7a8n").kind).toBe("wrong");
    expect(applyUserMove(state, "a7a8").kind).toBe("illegal");
    expect(applyUserMove(state, "a7a8q").kind).toBe("solved");
  });

  it("does nothing after the puzzle is solved", () => {
    const solved = applyUserMove(startPuzzle(mateIn1()), "d5g2");
    expect(solved.kind).toBe("solved");
    expect(applyUserMove(solved.state, "a1a2").kind).toBe("illegal");
  });

  it("counts hints and reveals the solution", () => {
    const state = startPuzzle(puzzle());
    const hinted = useHint(state);
    expect(hinted.move?.uci).toBe("e6e7");
    expect(hinted.state.hints).toBe(1);
    const given = revealSolution(hinted.state);
    expect(given.moves.map((m) => m.uci)).toEqual([
      "e6e7",
      "b2b1",
      "b3c1",
      "b1c1",
      "h6c1",
    ]);
    expect(given.moves[0].san).toBe("Rxe7");
    expect(given.state.solved).toBe(true);
    expect(puzzleOutcome(given.state)).toBe("failed");
  });
});

describe("SAN conversion", () => {
  it("converts single moves and lines", () => {
    const p = puzzle();
    expect(uciToSan(p.fen, "f2g3")).toBe("Bxg3");
    expect(uciToSan(p.fen, "a1a2")).toBeUndefined();
    expect(uciLineToSan(p.fen, p.moves)).toEqual([
      "Bxg3",
      "Rxe7",
      "Qb1+",
      "Nc1",
      "Qxc1+",
      "Qxc1",
    ]);
    expect(uciLineToSan(p.fen, ["f2g3", "zzzz", "e6e7"])).toEqual(["Bxg3"]);
  });

  it("formats a line with move numbers", () => {
    const p = puzzle();
    expect(formatLine(p.fen, p.moves.slice(0, 3))).toBe(
      "24... Bxg3 25. Rxe7 Qb1+"
    );
    expect(formatLine(mateIn1().fen, mateIn1().moves)).toBe("15. Qxh5 Qg2#");
  });
});

describe("selection", () => {
  const pool: Puzzle[] = [
    puzzle({
      id: "a",
      rating: 1000,
      themes: ["fork"],
      openingTags: ["Sicilian_Defense"],
    }),
    puzzle({ id: "b", rating: 1050, themes: ["pin"], openingTags: [] }),
    puzzle({
      id: "c",
      rating: 1100,
      themes: ["fork", "pin"],
      openingTags: ["Italian_Game"],
    }),
    puzzle({ id: "d", rating: 1900, themes: ["fork"], openingTags: [] }),
  ];

  it("filters by theme, opening tag and excluded ids", () => {
    expect(matchesFilter(pool[0], { themes: ["pin"] })).toBe(false);
    expect(
      matchesFilter(pool[2], { themes: ["fork", "pin"], themeMode: "all" })
    ).toBe(true);
    expect(
      matchesFilter(pool[0], { themes: ["fork", "pin"], themeMode: "all" })
    ).toBe(false);
    expect(matchesFilter(pool[0], { openingTags: ["Sicilian_Defense"] })).toBe(
      true
    );
    expect(matchesFilter(pool[1], { openingTags: ["Sicilian_Defense"] })).toBe(
      false
    );
    expect(matchesFilter(pool[0], { excludeIds: ["a"] })).toBe(false);
  });

  it("prefers puzzles near the target rating", () => {
    const rng = () => 0;
    expect(selectPuzzle(pool, 1900, {}, { minPool: 1, rng })?.id).toBe("d");
    expect(
      selectPuzzle(pool, 1060, {}, { minPool: 1, window: 20, rng })?.id
    ).toBe("b");
  });

  it("grows the pool to minPool and honours the rng", () => {
    const seen = new Set<string>();
    for (const r of [0, 0.4, 0.7, 0.99]) {
      seen.add(
        selectPuzzle(pool, 1050, {}, { minPool: 3, window: 0, rng: () => r })!
          .id
      );
    }
    expect(seen).toEqual(new Set(["a", "b", "c"]));
  });

  it("returns undefined when nothing matches", () => {
    expect(selectPuzzle(pool, 1000, { themes: ["skewer"] })).toBeUndefined();
    expect(
      selectPuzzle(pool, 1000, { excludeIds: new Set(pool.map((p) => p.id)) })
    ).toBeUndefined();
    expect(selectPuzzle([], 1000)).toBeUndefined();
  });
});

describe("loader", () => {
  const index: PuzzleIndex = {
    version: 1,
    builtAt: "2026-01-01",
    source: "test",
    total: 3,
    bandSize: 100,
    bands: [
      { start: 600, count: 1, file: "b600.json" },
      { start: 700, count: 1, file: "b700.json" },
      { start: 800, count: 1, file: "b800.json" },
    ],
    themes: [
      { key: "fork", count: 2 },
      { key: "pin", count: 1 },
    ],
    openings: [{ key: "Italian_Game", count: 1 }],
    filters: {},
  };
  const record = (
    id: string,
    rating: number,
    themes: number[],
    openings: number[]
  ): PuzzleRecord => [
    id,
    shortenFen(mateIn1().fen),
    "d1h5 d5g2",
    rating,
    themes,
    openings,
  ];
  const files: Record<string, unknown> = {
    "/puzzles/index.json": index,
    "/puzzles/b600.json": [record("p1", 650, [0], [])],
    "/puzzles/b700.json": [record("p2", 750, [0, 1], [0])],
    "/puzzles/b800.json": [record("p3", 850, [1], [])],
  };

  const makeLoader = () => {
    const calls: string[] = [];
    const loader = createPuzzleLoader(async (url) => {
      calls.push(url);
      if (!(url in files)) throw new Error(`missing ${url}`);
      return files[url];
    });
    return { loader, calls };
  };

  it("decodes records through the index vocabularies", () => {
    const [decoded] = decodeBand([record("p2", 750, [0, 1], [0])], index);
    expect(decoded.themes).toEqual(["fork", "pin"]);
    expect(decoded.openingTags).toEqual(["Italian_Game"]);
    expect(decoded.fen).toBe(restoreFen(shortenFen(mateIn1().fen)));
    expect(decoded.moves).toEqual(["d1h5", "d5g2"]);
  });

  it("fetches only the band it needs and caches it", async () => {
    const { loader, calls } = makeLoader();
    const first = await loader.loadBand(720);
    expect(first.map((p) => p.id)).toEqual(["p2"]);
    await loader.loadBand(799);
    expect(calls).toEqual(["/puzzles/index.json", "/puzzles/b700.json"]);
  });

  it("clamps ratings outside the covered range", async () => {
    const { loader } = makeLoader();
    expect((await loader.loadBand(100))[0].id).toBe("p1");
    expect((await loader.loadBand(5000))[0].id).toBe("p3");
  });

  it("loads neighbouring bands", async () => {
    const { loader, calls } = makeLoader();
    const near = await loader.loadNear(750, 1);
    expect(near.map((p) => p.id)).toEqual(["p1", "p2", "p3"]);
    expect(calls.filter((c) => c.endsWith("b600.json"))).toHaveLength(1);
  });

  it("retries after a failed fetch", async () => {
    let fail = true;
    const loader = createPuzzleLoader(async (url) => {
      if (fail) throw new Error("offline");
      return files[url];
    });
    await expect(loader.loadBand(700)).rejects.toThrow("offline");
    fail = false;
    expect((await loader.loadBand(700))[0].id).toBe("p2");
  });

  it("widens the search until the filter finds something", async () => {
    const { loader } = makeLoader();
    const pick = await pickPuzzle(
      loader,
      600,
      { themes: ["pin"] },
      { rng: () => 0 }
    );
    expect(["p2", "p3"]).toContain(pick?.id);
    expect(
      await pickPuzzle(loader, 600, { themes: ["skewer"] })
    ).toBeUndefined();
  });
});

describe("themes", () => {
  it("names a theme and falls back for unknown keys", () => {
    expect(themeName("backRankMate")).toBe("Back rank mate");
    expect(themeName("someNewTheme")).toBe("Some new theme");
    expect(themeDescription("fork")).toContain("attacks two");
    expect(themeDescription("nope")).toBe("");
    expect(openingTagName("Sicilian_Defense_Najdorf")).toBe(
      "Sicilian Defense Najdorf"
    );
  });

  it("covers every theme and valid data in the bundled puzzle set", () => {
    const dir = join(__dirname, "../../../public/puzzles");
    const index = JSON.parse(
      readFileSync(join(dir, "index.json"), "utf8")
    ) as PuzzleIndex;
    expect(index.total).toBeGreaterThan(40000);
    for (const { key } of index.themes) {
      expect(PUZZLE_THEMES[key], `theme ${key}`).toBeDefined();
      expect(themeDescription(key).length).toBeGreaterThan(10);
    }
    expect(index.bands.reduce((s, b) => s + b.count, 0)).toBe(index.total);
    // Spot check one band: every puzzle starts and plays legally.
    const band = JSON.parse(
      readFileSync(join(dir, "b1500.json"), "utf8")
    ) as PuzzleRecord[];
    const puzzles = decodeBand(band.slice(0, 200), index);
    for (const p of puzzles) {
      const state = startPuzzle(p);
      expect(state.userColor).toMatch(/[wb]/);
      expect(uciLineToSan(p.fen, p.moves)).toHaveLength(p.moves.length);
    }
  });
});
