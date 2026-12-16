import { describe, expect, it } from "vitest";
import { DaroBot } from "./daroBot";
import { createLadderBot, LADDER } from "./ladder";
import { MaiaBot, maiaRatingFor } from "./maiaBot";
import { engineEloFor } from "./scale";
import { isLegalUci, START_FEN } from "./position";
import { StockfishBot } from "./stockfishBot";
import {
  createInlineDaroEngine,
  fakeStockfish,
  randomPositions,
  sessionMaiaClient,
  stubMaiaSession,
} from "./testing";
import { instantThinking } from "./thinking";
import { BotAbortedError, BotEngine, BotGameOverError } from "./types";

const positions = randomPositions(30, 2026);
const thinking = instantThinking();

const playAll = async (bot: BotEngine, elo: number) => {
  await bot.load();
  for (const [i, p] of positions.entries()) {
    const result = await bot.getMove({
      fen: p.fen,
      history: p.history,
      elo,
      seed: i,
    });
    expect(isLegalUci(p.fen, result.uci), `${p.fen} ${result.uci}`).toBe(true);
    expect(result.thinkMs).toBeGreaterThanOrEqual(0);
  }
};

describe("DaroBot", () => {
  it("plays a legal move in 30 varied positions at three levels", async () => {
    for (const elo of [400, 1000, 1800]) {
      const bot = new DaroBot({
        createEngine: createInlineDaroEngine,
        thinking,
        moveTimeMs: 50,
      });
      await playAll(bot, elo);
      bot.dispose();
    }
  });

  it("is reproducible with a seed", async () => {
    const bot = new DaroBot({ createEngine: createInlineDaroEngine, thinking });
    const p = positions[15];
    const a = await bot.getMove({ fen: p.fen, elo: 700, seed: 5 });
    const b = await bot.getMove({ fen: p.fen, elo: 700, seed: 5 });
    expect(a.uci).toBe(b.uci);
  });
});

describe("StockfishBot", () => {
  it("plays a legal move in 30 positions and searches by move time", async () => {
    const engine = fakeStockfish();
    const bot = new StockfishBot({
      createEngine: async () => engine,
      thinking,
      moveTimeMs: 200,
    });
    await playAll(bot, 2000);
    expect(engine.calls.length).toBeGreaterThan(0);
    for (const call of engine.calls) {
      expect(call.moveTimeMs).toBe(200);
      expect(call.elo).toBe(engineEloFor(2000));
    }
  });

  it("clamps the Elo to UCI_Elo's range", async () => {
    const engine = fakeStockfish();
    const bot = new StockfishBot({
      createEngine: async () => engine,
      thinking,
    });
    await bot.getMove({ fen: positions[12].fen, elo: 900 });
    expect(engine.calls[0].elo).toBe(1320);
    await bot.getMove({ fen: positions[12].fen, elo: 5000 });
    expect(engine.calls[1].elo).toBe(3190);
  });

  it("converts its chess.com label to UCI_Elo", async () => {
    const engine = fakeStockfish();
    const bot = new StockfishBot({
      createEngine: async () => engine,
      thinking,
    });
    await bot.getMove({ fen: positions[12].fen, elo: 1800 });
    expect(engine.calls[0].elo).toBe(engineEloFor(1800));
    expect(engine.calls[0].elo).toBe(2320);
  });

  it("passes the game as start position plus moves", async () => {
    const engine = fakeStockfish();
    const bot = new StockfishBot({
      createEngine: async () => engine,
      thinking,
    });
    const p = positions.find((x) => x.history && x.history.length > 20)!;
    await bot.getMove({ fen: p.fen, history: p.history, elo: 1500 });
    expect(engine.calls[0].fen).toBe(START_FEN);
    expect(engine.calls[0].moves).toEqual(p.history);
  });
});

describe("MaiaBot (stub model)", () => {
  it("plays a legal move in 30 positions", async () => {
    const client = sessionMaiaClient(stubMaiaSession());
    const bot = new MaiaBot({ client, thinking });
    await playAll(bot, 1300);
    expect(client.queries.length).toBeGreaterThan(0);
    for (const q of client.queries)
      expect(q.eloSelf).toBe(maiaRatingFor(engineEloFor(1300)));
  });

  it("maps app Elo to Maia's range", () => {
    expect(maiaRatingFor(100)).toBe(1100);
    expect(maiaRatingFor(5000)).toBe(2000);
    let last = 0;
    for (let elo = 400; elo <= 2400; elo += 50) {
      const r = maiaRatingFor(elo);
      expect(r).toBeGreaterThanOrEqual(last);
      last = r;
    }
  });

  it("asks Maia-2 for the measured request of each Maia rung", () => {
    // Chess.com labels through the engine scale (scale.ts) to the A15d map.
    expect(maiaRatingFor(engineEloFor(1050))).toBe(1508);
    expect(maiaRatingFor(engineEloFor(1125))).toBe(1915);
    expect(maiaRatingFor(engineEloFor(1200))).toBe(2000);
  });

  it("maps engine Elo to the measured requests (A15d)", () => {
    expect(maiaRatingFor(1272)).toBe(1100);
    expect(maiaRatingFor(1300)).toBe(1213);
    expect(maiaRatingFor(1450)).toBe(1819);
    expect(maiaRatingFor(1470)).toBe(1900);
    expect(maiaRatingFor(1600)).toBe(2000);
  });
});

describe("shared pipeline", () => {
  it("answers a forced move without asking the engine", async () => {
    const engine = fakeStockfish();
    const bot = new StockfishBot({
      createEngine: async () => engine,
      thinking,
    });
    // Black king on h8: g8 and g7 are covered, Kh7 is the only move.
    const forced = "7k/8/5K2/8/8/8/8/6R1 b - - 0 1";
    const r = await bot.getMove({ fen: forced, elo: 2000 });
    expect(r.source).toBe("forced");
    expect(engine.calls).toHaveLength(0);
  });

  it("throws BotGameOverError on a finished game", async () => {
    const bot = new DaroBot({ createEngine: createInlineDaroEngine, thinking });
    await expect(
      bot.getMove({
        fen: "rnb1kbnr/pppp1ppp/8/4p3/6Pq/5P2/PPPPP2P/RNBQKBNR w KQkq - 1 3",
        elo: 1000,
      })
    ).rejects.toBeInstanceOf(BotGameOverError);
  });

  it("plays book moves from the repertoire early on", async () => {
    const bot = createLadderBot(LADDER.find((b) => b.id === "theo")!, {
      thinking,
      daro: { createEngine: createInlineDaroEngine },
    });
    let d4 = 0;
    for (let seed = 0; seed < 40; seed++) {
      const r = await bot.getMove({
        fen: START_FEN,
        history: [],
        elo: 1000,
        seed,
      });
      expect(r.source).toBe("book");
      if (r.uci === "d2d4") d4++;
    }
    // The London player opens 1.d4 most of the time, not always.
    expect(d4).toBeGreaterThan(20);
    expect(d4).toBeLessThan(40);
  });

  it("rejects with BotAbortedError when aborted", async () => {
    const engine = fakeStockfish();
    const bot = new StockfishBot({
      createEngine: async () => engine,
      thinking,
    });
    const controller = new AbortController();
    controller.abort();
    await expect(
      bot.getMove({
        fen: positions[13].fen,
        elo: 1500,
        signal: controller.signal,
      })
    ).rejects.toBeInstanceOf(BotAbortedError);
  });

  it("builds every ladder bot", () => {
    for (const b of LADDER) {
      const bot = createLadderBot(b, {
        thinking,
        maiaClient: sessionMaiaClient(stubMaiaSession()),
        daro: { createEngine: createInlineDaroEngine },
        stockfish: { createEngine: async () => fakeStockfish() },
      });
      expect(bot.kind).toBe(b.engine);
      expect(bot.id).toBe(b.id);
    }
  });
});
