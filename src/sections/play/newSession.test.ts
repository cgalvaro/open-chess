import { describe, expect, it } from "vitest";
import { deriveLadderState, LadderGame } from "@/lib/bots";
import {
  clampStockfishElo,
  customSession,
  ladderSession,
  BotUnavailableError,
  parseStartPosition,
  requirePlayableBot,
  substituteEngines,
} from "./newSession";

const game = (
  botId: string,
  result: LadderGame["result"],
  playerColor: LadderGame["playerColor"],
  at: string
): LadderGame => ({ v: 1, botId, botElo: 600, playerColor, result, at });

const player = { name: "You", rating: 812 };

describe("ladderSession", () => {
  it("starts game 1 with White against the current bot", () => {
    const state = deriveLadderState([]);
    const s = ladderSession(state.bots[0], player, "u", "2026-12-15T10:00:00Z");
    expect(s).toMatchObject({
      mode: "ladder",
      botId: "pip",
      engine: "daro",
      opponentName: "Pip",
      opponentElo: 600,
      playerColor: "white",
      gameNumber: 1,
      moves: [],
    });
  });

  it("alternates colours and counts games against the bot", () => {
    const state = deriveLadderState([
      game("pip", "draw", "white", "2026-12-15T10:00:00Z"),
    ]);
    const s = ladderSession(state.bots[0], player, "u", "t");
    expect(s.mode).toBe("ladder");
    expect(s.playerColor).toBe("black");
    expect(s.gameNumber).toBe(2);
    // A draw or a loss keeps the bot current; the colours keep alternating.
    const again = deriveLadderState([
      game("pip", "draw", "white", "2026-12-15T10:00:00Z"),
      game("pip", "loss", "black", "2026-12-15T11:00:00Z"),
    ]);
    const t = ladderSession(again.bots[0], player, "u", "t");
    expect(t).toMatchObject({
      mode: "ladder",
      playerColor: "white",
      gameNumber: 3,
    });
  });

  it("makes a friendly game against a beaten bot", () => {
    const state = deriveLadderState([
      game("pip", "win", "white", "2026-12-15T10:00:00Z"),
    ]);
    const s = ladderSession(state.bots[0], player, "u", "t");
    expect(s.mode).toBe("friendly");
    expect(s.gameNumber).toBeUndefined();
    expect(ladderSession(state.bots[1], player, "u", "t").mode).toBe("ladder");
  });
});

describe("customSession", () => {
  it("plays Stockfish at a clamped Elo", () => {
    const s = customSession(
      { opponent: "stockfish", elo: 900, color: "black" },
      player,
      "u",
      "t"
    );
    expect(s).toMatchObject({
      mode: "custom",
      engine: "stockfish",
      opponentName: "Stockfish 1020",
      opponentElo: 1020,
      playerColor: "black",
    });
    expect(s.botId).toBeUndefined();
  });

  it("plays a bot at its own Elo, with a random colour and a position", () => {
    const fen = "8/8/8/8/8/5k2/8/4K2R w K - 0 1";
    const s = customSession(
      { opponent: "bruno", elo: 2000, color: "random", fen },
      player,
      "u",
      "t",
      () => 0.9
    );
    expect(s).toMatchObject({
      botId: "bruno",
      engine: "maia",
      opponentElo: 1050,
      playerColor: "black",
      startFen: fen,
    });
  });

  it("clamps Elo and offers stand-ins by strength", () => {
    expect(clampStockfishElo(undefined)).toBe(1500);
    expect(clampStockfishElo(5000)).toBe(2670);
    expect(substituteEngines(1000)).toEqual(["daro"]);
    expect(substituteEngines(1050)).toEqual(["daro", "stockfish"]);
  });
});

describe("parseStartPosition", () => {
  it("reads FEN and PGN, and nothing for empty input", () => {
    expect(parseStartPosition("  ")).toBeUndefined();
    expect(
      parseStartPosition(
        "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1"
      )
    ).toContain("4P3");
    expect(parseStartPosition("1. e4 e5 2. Nf3")).toContain("5N2");
  });
  it("refuses bad input and finished games", () => {
    expect(() => parseStartPosition("not a position")).toThrow();
    expect(() => parseStartPosition("1. f3 e5 2. g4 Qh4#")).toThrow(
      "already over"
    );
  });
});

describe("requirePlayableBot", () => {
  const { bots } = deriveLadderState([]);
  it("returns the current bot", () => {
    expect(requirePlayableBot(bots, "pip").bot.id).toBe("pip");
  });
  it("lets a locked bot be played as a friendly game", () => {
    const locked = bots.find((b) => !b.playable)!;
    const state = requirePlayableBot(bots, locked.bot.id);
    expect(state.bot.id).toBe(locked.bot.id);
    const session = ladderSession(state, { name: "You" }, "u", "now");
    expect(session.mode).toBe("friendly");
  });
  it("refuses an unknown bot", () => {
    expect(() => requirePlayableBot(bots, "nobody")).toThrow(
      BotUnavailableError
    );
  });
});
