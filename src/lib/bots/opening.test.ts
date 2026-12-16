import { existsSync, readFileSync } from "node:fs";
import { Chess } from "chess.js";
import { describe, expect, it } from "vitest";
import { createRng } from "@/lib/rng";
import { buildExplorerPosition, createExplorer } from "@/lib/explorer/lookup";
import type { ChunkMoveRow, ExplorerPosition } from "@/lib/explorer/types";
import { LADDER } from "./ladder";
import { MaiaBot } from "./maiaBot";
import {
  EXPLORER_MIN_SHARE,
  explorerCandidates,
  getExplorerMove,
  OPENING_PLIES,
  OpeningExplorer,
} from "./opening";
import { legalUciMoves, parseUci, START_FEN } from "./position";
import { sessionMaiaClient, stubMaiaSession } from "./testing";
import { instantThinking } from "./thinking";
import type { MoveSource } from "./types";

const row = (uci: string, games: number): ChunkMoveRow => [
  uci,
  games,
  Math.round(games / 3),
  Math.round(games / 3),
  games - 2 * Math.round(games / 3),
  2400,
  2025,
];

const AFTER_E4 = "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1";

/** A fake database: one position per FEN key, counting lookups. */
const fakeExplorer = (
  table: Record<string, ChunkMoveRow[]>
): OpeningExplorer & { lookups: { fen: string; elo: number }[] } => {
  const lookups: { fen: string; elo: number }[] = [];
  return {
    lookups,
    lookup: async (fen, elo) => {
      lookups.push({ fen, elo });
      const key = fen.split(" ").slice(0, 2).join(" ");
      const rows = table[key];
      return rows ? buildExplorerPosition(fen, rows) : undefined;
    },
  };
};

describe("explorer candidates", () => {
  const position: ExplorerPosition = buildExplorerPosition(AFTER_E4, [
    row("c7c5", 500),
    row("e7e5", 300),
    row("e7e6", 180),
    row("a7a6", 15),
    row("e2e3", 5),
  ]);
  const legal = legalUciMoves(AFTER_E4);

  it("weights legal moves by games and drops the rare ones", () => {
    const c = explorerCandidates(position, legal);
    expect(c).toEqual([
      { uci: "c7c5", weight: 500 },
      { uci: "e7e5", weight: 300 },
      { uci: "e7e6", weight: 180 },
    ]);
    // a7a6 has 15 of 995 games, under the 2% floor; e2e3 is not legal.
    expect(15 / 995).toBeLessThan(EXPLORER_MIN_SHARE);
  });

  it("is empty without a position", () => {
    expect(explorerCandidates(undefined, legal)).toEqual([]);
  });

  it("samples in proportion to games", async () => {
    const db = fakeExplorer({
      [AFTER_E4.split(" ").slice(0, 2).join(" ")]: [
        row("c7c5", 600),
        row("e7e5", 400),
      ],
    });
    const rng = createRng(4);
    let c5 = 0;
    for (let i = 0; i < 2000; i++) {
      if ((await getExplorerMove(db, AFTER_E4, 1500, legal, rng)) === "c7c5")
        c5++;
    }
    expect(c5 / 2000).toBeGreaterThan(0.56);
    expect(c5 / 2000).toBeLessThan(0.64);
    expect(db.lookups[0].elo).toBe(1500);
  });

  it("returns null when the database fails", async () => {
    const broken: OpeningExplorer = {
      lookup: async () => {
        throw new Error("offline");
      },
    };
    expect(
      await getExplorerMove(broken, AFTER_E4, 1500, legal, createRng(1))
    ).toBeNull();
  });
});

describe("Maia bot opening rule", () => {
  const thinking = instantThinking();
  const makeBot = (
    db: OpeningExplorer | null,
    options: {
      repertoire?: (typeof LADDER)[number]["repertoire"];
      bookMaxPly?: number;
    } = {}
  ) => {
    const session = stubMaiaSession();
    const bot = new MaiaBot({
      client: sessionMaiaClient(session),
      thinking,
      openingExplorer: db,
      ...options,
    });
    return { bot, session };
  };

  it("plays the book first, even past the bot's bookMaxPly", async () => {
    const db = fakeExplorer({});
    const { bot, session } = makeBot(db, { bookMaxPly: 0 });
    const r = await bot.getMove({
      fen: AFTER_E4,
      history: ["e2e4"],
      elo: 1300,
      seed: 1,
    });
    expect(r.source).toBe("book");
    expect(session.calls).toBe(0);
    expect(db.lookups).toHaveLength(0);
  });

  it("uses the database when the book has no line", async () => {
    // 1.a3 is in no book line.
    const fen = "rnbqkbnr/pppppppp/8/8/8/P7/1PPPPPPP/RNBQKBNR b KQkq - 0 1";
    const db = fakeExplorer({
      [fen.split(" ").slice(0, 2).join(" ")]: [row("d7d5", 50)],
    });
    const { bot, session } = makeBot(db);
    const r = await bot.getMove({ fen, history: ["a2a3"], elo: 1300, seed: 2 });
    expect(r).toMatchObject({ uci: "d7d5", source: "explorer" });
    expect(session.calls).toBe(0);
  });

  it("asks Maia only when book and database have nothing", async () => {
    const fen = "rnbqkbnr/pppppppp/8/8/8/P7/1PPPPPPP/RNBQKBNR b KQkq - 0 1";
    const { bot, session } = makeBot(fakeExplorer({}));
    const r = await bot.getMove({ fen, history: ["a2a3"], elo: 1300, seed: 3 });
    expect(r.source).toBe("engine");
    expect(session.calls).toBe(1);
  });

  it("leaves the database after ply 10", async () => {
    const chess = new Chess();
    const history = [
      "a2a3",
      "a7a6",
      "b2b3",
      "b7b6",
      "c2c3",
      "c7c6",
      "d2d3",
      "d7d6",
      "e2e3",
      "e7e6",
    ];
    for (const m of history) chess.move(parseUci(m));
    expect(history).toHaveLength(OPENING_PLIES);
    const db = fakeExplorer({
      [chess.fen().split(" ").slice(0, 2).join(" ")]: [row("g1f3", 50)],
    });
    const { bot } = makeBot(db);
    const r = await bot.getMove({
      fen: chess.fen(),
      history,
      elo: 1300,
      seed: 4,
    });
    expect(r.source).toBe("engine");
    expect(db.lookups).toHaveLength(0);
  });
});

const EXPLORER_DIR = "public/explorer";
const hasExplorer = existsSync(`${EXPLORER_DIR}/index.json`);

describe.skipIf(!hasExplorer)("opening rule over 200 simulated games", () => {
  it("takes every move of plies 1 to 10 from the book or the database", async () => {
    const db = createExplorer(async (url) =>
      JSON.parse(readFileSync(`public${url}`, "utf8"))
    );
    const maiaRungs = LADDER.filter((b) => b.engine === "maia");
    expect(maiaRungs.length).toBeGreaterThan(0);
    const session = stubMaiaSession();
    const client = sessionMaiaClient(session);
    const bots = maiaRungs.map((rung) => ({
      rung,
      bot: new MaiaBot({
        id: rung.id,
        client,
        thinking: instantThinking(),
        repertoire: rung.repertoire,
        bookMaxPly: rung.bookMaxPly,
        sampling: rung.sampling,
        openingExplorer: db,
      }),
    }));
    const counts: Record<MoveSource, number> = {
      book: 0,
      explorer: 0,
      engine: 0,
      forced: 0,
    };
    const offending: string[] = [];
    for (let game = 0; game < 200; game++) {
      const white = bots[game % bots.length];
      const black = bots[(game * 3 + 1) % bots.length];
      const chess = new Chess(START_FEN);
      const history: string[] = [];
      for (let ply = 0; ply < OPENING_PLIES && !chess.isGameOver(); ply++) {
        const side = ply % 2 === 0 ? white : black;
        const other = ply % 2 === 0 ? black : white;
        const r = await side.bot.getMove({
          fen: chess.fen(),
          history,
          elo: side.rung.elo,
          opponentElo: other.rung.elo,
          seed: game * 100 + ply,
        });
        counts[r.source]++;
        if (r.source === "engine")
          offending.push(`${game}: ${history.join(" ")}`);
        chess.move(parseUci(r.uci));
        history.push(r.uci);
      }
    }
    expect(offending).toEqual([]);
    expect(counts.engine).toBe(0);
    expect(session.calls).toBe(0);
    expect(counts.book + counts.explorer + counts.forced).toBe(
      200 * OPENING_PLIES
    );
  }, 120_000);

  it("answers an off-book opponent from the database", async () => {
    // The opponent plays any database move (2% floor) with equal chance, so
    // the game leaves the book lines early and the bot has to use the
    // database. A bot move may come from Maia only where neither the book
    // nor the database knows the position.
    const db = createExplorer(async (url) =>
      JSON.parse(readFileSync(`public${url}`, "utf8"))
    );
    const rungs = LADDER.filter((b) => b.engine === "maia");
    const session = stubMaiaSession();
    const client = sessionMaiaClient(session);
    const counts: Record<MoveSource, number> = {
      book: 0,
      explorer: 0,
      engine: 0,
      forced: 0,
    };
    const rng = createRng(77);
    for (let game = 0; game < 200; game++) {
      const rung = rungs[game % rungs.length];
      const bot = new MaiaBot({
        client,
        thinking: instantThinking(),
        repertoire: rung.repertoire,
        bookMaxPly: rung.bookMaxPly,
        openingExplorer: db,
      });
      const botIsWhite = game % 2 === 0;
      const chess = new Chess(START_FEN);
      const history: string[] = [];
      for (let ply = 0; ply < OPENING_PLIES && !chess.isGameOver(); ply++) {
        const fen = chess.fen();
        const legal = legalUciMoves(fen);
        let uci: string;
        if ((ply % 2 === 0) === botIsWhite) {
          const r = await bot.getMove({
            fen,
            history,
            elo: rung.elo,
            seed: game * 100 + ply,
          });
          counts[r.source]++;
          if (r.source === "engine") {
            const known = explorerCandidates(await db.lookup(fen), legal);
            expect(known, `${game}: ${history.join(" ")}`).toEqual([]);
          }
          uci = r.uci;
        } else {
          const known = explorerCandidates(await db.lookup(fen), legal);
          uci = known.length
            ? known[Math.floor(rng() * known.length)].uci
            : legal[Math.floor(rng() * legal.length)];
        }
        chess.move(parseUci(uci));
        history.push(uci);
      }
    }
    expect(counts.explorer).toBeGreaterThan(100);
    expect(counts.engine).toBeLessThan(
      (counts.book + counts.explorer + counts.forced) / 10
    );
  }, 120_000);
});
