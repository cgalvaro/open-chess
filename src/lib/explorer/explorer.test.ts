import "fake-indexeddb/auto";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { Chess } from "chess.js";
import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import {
  buildExplorerPosition,
  buildUserExplorer,
  chunkName,
  chunkNumber,
  createExplorer,
  loadUserExplorer,
  positionId,
  positionKey,
  splitPercent,
  userSideOf,
  type ChunkFile,
  type ChunkMoveRow,
  type ExplorerIndex,
} from "./index";
import { addGame } from "@/lib/storage/games";
import { resetStorageForTests } from "@/lib/storage/testing";

const START = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
const AFTER_E4 = "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1";

describe("position keys", () => {
  it("keeps the first four fields", () => {
    expect(positionKey(START)).toBe(
      "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq -"
    );
    expect(positionKey("8/8/8/8/8/8/8/K6k w - - 12 70")).toBe(
      "8/8/8/8/8/8/8/K6k w - -"
    );
  });

  it("drops an en passant square nobody can use", () => {
    expect(positionKey(AFTER_E4.replace(" b KQkq - ", " b KQkq e3 "))).toBe(
      "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq -"
    );
    // A black pawn on d4 can capture on e3, so chess.js keeps the square.
    const chess = new Chess(
      "rnbqkbnr/ppp1pppp/8/8/3p4/8/PPPPPPPP/RNBQKBNR w KQkq - 0 3"
    );
    chess.move("e4");
    expect(chess.fen()).toContain(" e3 ");
    expect(positionKey(chess.fen()).endsWith(" e3")).toBe(true);
  });

  it("addresses chunks by hash with fixed width names", () => {
    const key = positionKey(START);
    const n = chunkNumber(key, 8);
    expect(n).toBeGreaterThanOrEqual(0);
    expect(n).toBeLessThan(256);
    expect(chunkName(5, 8)).toBe("05");
    expect(chunkName(255, 8)).toBe("ff");
    expect(chunkName(0, 10)).toBe("000");
    expect(positionId(key)).toBe(
      positionId(positionKey(START.replace("0 1", "7 9")))
    );
    expect(positionId(key)).not.toBe(positionId(positionKey(AFTER_E4)));
  });
});

describe("percentages", () => {
  it("always add up to 100", () => {
    for (const [a, b, c] of [
      [1, 1, 1],
      [5, 3, 2],
      [0, 0, 7],
      [33, 33, 34],
      [1, 0, 999],
      [2, 2, 3],
    ]) {
      const [x, y, z] = splitPercent(a, b, c);
      expect(x + y + z).toBe(100);
    }
    expect(splitPercent(0, 0, 0)).toEqual([0, 0, 0]);
    expect(splitPercent(1, 1, 2)).toEqual([25, 25, 50]);
  });
});

describe("master explorer", () => {
  const rows: ChunkMoveRow[] = [
    ["d2d4", 30, 12, 12, 6, 2610, 2025],
    ["e2e4", 60, 30, 20, 10, 2640, 2026],
    ["c2c4", 10, 4, 4, 2, 2590, 2024],
  ];

  it("sorts by games and computes shares and percentages", () => {
    const position = buildExplorerPosition(START, rows);
    expect(position.games).toBe(100);
    expect(position.moves.map((m) => m.san)).toEqual(["e4", "d4", "c4"]);
    expect(position.moves.map((m) => m.sharePct)).toEqual([60, 30, 10]);
    expect(position.whiteWins).toBe(46);
    expect(
      position.resultPct.white +
        position.resultPct.draws +
        position.resultPct.black
    ).toBe(100);
    expect(position.moves[0]).toMatchObject({
      uci: "e2e4",
      avgRating: 2640,
      lastYear: 2026,
    });
  });

  const index: ExplorerIndex = {
    version: 1,
    builtAt: "2026-01-01",
    source: "test",
    files: 1,
    firstFile: "a",
    lastFile: "b",
    gamesSeen: 10,
    gamesKept: 5,
    filters: {
      minRating: 2200,
      maxRating: 2900,
      minPlies: 20,
      maxPly: 30,
      minGamesPerPosition: 5,
    },
    positions: 1,
    moves: 3,
    bits: 2,
    chunks: 1,
    bytes: 100,
    maxChunkBytes: 100,
  };
  const startKey = positionKey(START);
  const chunk: ChunkFile = { [positionId(startKey)]: rows };
  const chunkUrl = `/explorer/c/${chunkName(chunkNumber(startKey, 2), 2)}.json`;

  const makeExplorer = () => {
    const calls: string[] = [];
    const ex = createExplorer(async (url) => {
      calls.push(url);
      if (url === "/explorer/index.json") return index;
      if (url === chunkUrl) return chunk;
      return {};
    });
    return { ex, calls };
  };

  it("looks a position up with a fetch of one chunk, then from memory", async () => {
    const { ex, calls } = makeExplorer();
    const first = await ex.lookup(START);
    expect(first?.moves[0].san).toBe("e4");
    // A different spelling of the same position hits the cache.
    await ex.lookup(START.replace("0 1", "4 9"));
    expect(calls).toEqual(["/explorer/index.json", chunkUrl]);
  });

  it("returns undefined for positions that are not in the chunk", async () => {
    const { ex } = makeExplorer();
    expect(await ex.lookup(AFTER_E4)).toBeUndefined();
  });

  it("retries a failed chunk fetch", async () => {
    let fail = true;
    const ex = createExplorer(async (url) => {
      if (url.endsWith("index.json")) return index;
      if (fail) throw new Error("offline");
      return chunk;
    });
    await expect(ex.lookup(START)).rejects.toThrow("offline");
    fail = false;
    expect((await ex.lookup(START))?.games).toBe(100);
  });

  const built = join(__dirname, "../../../public/explorer/index.json");
  it.runIf(existsSync(built))("reads the real bundled database", async () => {
    const dir = join(__dirname, "../../../public/explorer");
    const ex = createExplorer(async (url) =>
      JSON.parse(
        readFileSync(join(dir, url.replace(/^\/explorer\//, "")), "utf8")
      )
    );
    const real = await ex.lookup(START);
    expect(real).toBeDefined();
    expect(real!.moves[0].san).toBe("e4");
    expect(real!.games).toBeGreaterThan(50000);
    const e4 = await ex.lookup(AFTER_E4);
    expect(e4!.moves.map((m) => m.san)).toContain("c5");
    const sum = real!.moves.reduce((s, m) => s + m.games, 0);
    expect(sum).toBe(real!.games);
  });
});

describe("user games explorer", () => {
  const game = (
    pgn: string,
    white: string,
    black: string,
    result: string,
    date = "2026.01.05"
  ) => ({
    pgn,
    white: { name: white },
    black: { name: black },
    result,
    date,
  });
  const games = [
    game(
      "1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 1-0",
      "You",
      "Bot",
      "1-0",
      "2026.01.05"
    ),
    game(
      "1. e4 e5 2. Nf3 Nf6 3. Nxe5 d6 0-1",
      "You",
      "Bot",
      "0-1",
      "2026.02.10"
    ),
    game("1. d4 d5 2. c4 e6 1/2-1/2", "Rival", "You", "1/2-1/2"),
    game("1. e4 c5 2. Nf3 d6 0-1", "Rival", "me", "0-1"),
    game("1. e4 e5 *", "You", "Bot", "*"),
    game("1. e4 e5 1-0", "Someone", "Other", "1-0"),
    game("not a pgn at all ???", "You", "Bot", "1-0"),
  ];

  it("works out which side the user played", () => {
    expect(userSideOf({ white: { name: "You" }, black: { name: "x" } })).toBe(
      "w"
    );
    expect(
      userSideOf({ white: { name: "x" }, black: { name: "Magnus" } }, [
        "magnus",
      ])
    ).toBe("b");
    expect(
      userSideOf({ white: { name: "a" }, black: { name: "b" } })
    ).toBeUndefined();
    expect(
      userSideOf({ white: { name: "You" }, black: { name: "me" } })
    ).toBeUndefined();
  });

  it("counts results from the user's point of view", () => {
    const ex = buildUserExplorer(games);
    expect(ex.games).toBe(4);
    expect(ex.skipped).toBe(3);
    const start = ex.lookup(START)!;
    expect(start.games).toBe(4);
    expect(
      start.moves.map((m) => [m.san, m.games, m.wins, m.draws, m.losses])
    ).toEqual([
      ["e4", 3, 2, 0, 1],
      ["d4", 1, 0, 1, 0],
    ]);
    // As black the loss of game four is the user's win.
    const afterE4 = ex.lookup(AFTER_E4)!;
    expect(afterE4.moves.find((m) => m.san === "c5")).toMatchObject({
      wins: 1,
      losses: 0,
      byUser: true,
    });
    expect(afterE4.moves.find((m) => m.san === "e5")).toMatchObject({
      wins: 1,
      losses: 1,
      byUser: false,
    });
    expect(
      afterE4.resultPct.wins +
        afterE4.resultPct.draws +
        afterE4.resultPct.losses
    ).toBe(100);
  });

  it("counts the games in which the user played the move itself", () => {
    const pgn = (white: string, black: string) =>
      `[White "${white}"]\n[Black "${black}"]\n[Result "1-0"]\n\n1. e4 e5 1-0`;
    const mk = (white: string, black: string) => ({
      pgn: pgn(white, black),
      white: { name: white },
      black: { name: black },
      result: "1-0",
    });
    const ex = buildUserExplorer([
      mk("Mila", "You"),
      mk("Leo", "You"),
      mk("You", "Sam"),
    ]);
    const e4 = ex.lookup(START)!.moves.find((m) => m.san === "e4")!;
    expect(e4.games).toBe(3);
    expect(e4.userGames).toBe(1);
    expect(e4.byUser).toBe(true);
  });

  it("keeps the latest date and returns undefined for unseen positions", () => {
    const ex = buildUserExplorer(games);
    expect(ex.lookup(START)!.moves[0].lastDate).toBe("2026-02-10");
    expect(ex.lookup("8/8/8/8/8/8/8/K6k w - - 0 1")).toBeUndefined();
  });

  it("honours known names, maxPly and deleted games", () => {
    const named = [game("1. e4 e5 2. Nf3 Nc6 1-0", "hikaru", "x", "1-0")];
    expect(buildUserExplorer(named).games).toBe(0);
    const ex = buildUserExplorer(named, { names: ["Hikaru"], maxPly: 2 });
    expect(ex.games).toBe(1);
    expect(ex.positions).toBe(2);
    const gone = [{ ...named[0], white: { name: "You" }, deleted: true }];
    expect(buildUserExplorer(gone).games).toBe(0);
  });

  describe("from the games store", () => {
    beforeEach(resetStorageForTests);
    afterEach(resetStorageForTests);

    it("builds statistics from saved games", async () => {
      await addGame({
        pgn: "1. e4 e5 2. Nf3 Nc6 1-0",
        white: { name: "You" },
        black: { name: "Bot" },
        result: "1-0",
      });
      await addGame({
        pgn: "1. d4 d5 0-1",
        white: { name: "You" },
        black: { name: "Bot" },
        result: "0-1",
      });
      const ex = await loadUserExplorer();
      expect(ex.games).toBe(2);
      expect(
        ex
          .lookup(START)
          ?.moves.map((m) => m.san)
          .sort()
      ).toEqual(["d4", "e4"]);
    });
  });
});
