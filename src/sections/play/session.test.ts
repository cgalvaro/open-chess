import { Chess } from "chess.js";
import { describe, expect, it } from "vitest";
import {
  botReplyApplies,
  detectEnd,
  endSentence,
  finishedGame,
  isPlaySession,
  moveSeed,
  PlaySession,
  pgnHeaders,
  restoreGame,
  uciMoves,
} from "./session";

const session = (over: Partial<PlaySession> = {}): PlaySession => ({
  v: 1,
  uid: "u-1",
  mode: "ladder",
  botId: "pip",
  engine: "daro",
  opponentName: "Pip",
  opponentElo: 600,
  playerColor: "white",
  playerName: "daro",
  playerRating: 812.4,
  moves: [],
  matchNumber: 1,
  gameNumber: 2,
  startedAt: "2026-12-15T10:00:00.000Z",
  ...over,
});

const play = (moves: string) => {
  const chess = new Chess();
  for (const m of moves.split(" ")) chess.move(m);
  return chess;
};

describe("restoreGame and uciMoves", () => {
  it("round-trips moves, promotions included", () => {
    const chess = new Chess("8/P6k/8/8/8/8/8/K7 w - - 0 1");
    chess.move("a8=Q");
    const moves = uciMoves(chess);
    expect(moves).toEqual(["a7a8q"]);
    const back = restoreGame({
      startFen: "8/P6k/8/8/8/8/8/K7 w - - 0 1",
      moves,
    });
    expect(back.fen()).toBe(chess.fen());
  });
  it("stops at an illegal move", () => {
    const back = restoreGame({ moves: ["e2e4", "e2e4", "e7e5"] });
    expect(back.history()).toEqual(["e4"]);
  });
});

describe("detectEnd", () => {
  it("knows who was mated", () => {
    const mate = play("f3 e5 g4 Qh4#");
    expect(detectEnd(mate, "white", false, "t")).toEqual({
      result: "loss",
      reason: "checkmate",
      at: "t",
    });
    expect(detectEnd(mate, "black", false, "t")?.result).toBe("win");
  });
  it("detects draws by rule", () => {
    expect(
      detectEnd(new Chess("7k/5Q2/6K1/8/8/8/8/8 b - - 0 1"), "white")?.reason
    ).toBe("stalemate");
    expect(
      detectEnd(new Chess("7k/8/6K1/8/8/8/8/8 w - - 0 1"), "white")?.reason
    ).toBe("insufficient material");
    expect(
      detectEnd(play("Nf3 Nf6 Ng1 Ng8 Nf3 Nf6 Ng1 Ng8"), "white")?.reason
    ).toBe("threefold repetition");
    expect(
      detectEnd(new Chess("7k/8/6K1/8/8/8/8/R7 w - - 100 80"), "white")?.reason
    ).toBe("fifty-move rule");
  });
  it("returns undefined while the game goes on, resignation when asked", () => {
    expect(detectEnd(new Chess(), "white")).toBeUndefined();
    expect(detectEnd(new Chess(), "white", true)?.reason).toBe("resignation");
  });
  it("writes the end as a sentence", () => {
    const at = "t";
    expect(endSentence({ result: "win", reason: "checkmate", at }, "Pip")).toBe(
      "You won by checkmate"
    );
    expect(
      endSentence({ result: "loss", reason: "checkmate", at }, "Pip")
    ).toBe("Pip won by checkmate");
    expect(
      endSentence({ result: "loss", reason: "resignation", at }, "Pip")
    ).toBe("You resigned");
    expect(
      endSentence({ result: "draw", reason: "stalemate", at }, "Pip")
    ).toBe("Draw by stalemate");
  });
});

describe("pgnHeaders", () => {
  it("names the ladder match and game", () => {
    const h = Object.fromEntries(
      pgnHeaders(session(), {
        result: "win",
        reason: "checkmate",
        at: "2026-12-15T10:20:00.000Z",
      })
    );
    expect(h).toMatchObject({
      Event: "Open Chess ladder, Pip match 1",
      Site: "Open Chess",
      Date: "2026.12.15",
      Round: "1.2",
      White: "daro",
      Black: "Pip",
      Result: "1-0",
      WhiteElo: "812",
      BlackElo: "600",
      Termination: "daro won by checkmate",
    });
  });
  it("puts the player on Black and writes draws", () => {
    const h = Object.fromEntries(
      pgnHeaders(session({ playerColor: "black", mode: "friendly" }), {
        result: "draw",
        reason: "stalemate",
        at: "t",
      })
    );
    expect(h.White).toBe("Pip");
    expect(h.Black).toBe("daro");
    expect(h.Result).toBe("1/2-1/2");
    expect(h.Event).toBe("Open Chess friendly game against Pip");
  });
  it("writes a loss as Black as 1-0", () => {
    const h = Object.fromEntries(
      pgnHeaders(session({ playerColor: "black" }), {
        result: "loss",
        reason: "resignation",
        at: "t",
      })
    );
    expect(h.Result).toBe("1-0");
    expect(h.Termination).toBe("Pip won by resignation");
  });
  it("keeps an open result for an unfinished game", () => {
    const h = Object.fromEntries(
      pgnHeaders(session({ mode: "custom" }), undefined)
    );
    expect(h.Result).toBe("*");
    expect(h.Event).toBe("Open Chess custom game");
    expect(h.Termination).toBeUndefined();
  });
  it("builds a game whose PGN carries the headers and moves", () => {
    const s = session({
      moves: ["f2f3", "e7e5", "g2g4", "d8h4"],
      end: { result: "loss", reason: "checkmate", at: "t" },
    });
    const pgn = finishedGame(s).pgn();
    expect(pgn).toContain('[Result "0-1"]');
    expect(pgn).toContain("2. g4 Qh4#");
  });
});

describe("moveSeed and isPlaySession", () => {
  it("is stable and differs per ply", () => {
    expect(moveSeed("abc", 3)).toBe(moveSeed("abc", 3));
    expect(moveSeed("abc", 3)).not.toBe(moveSeed("abc", 4));
    expect(moveSeed("abc", 3)).toBeGreaterThanOrEqual(0);
  });
  it("accepts sessions and refuses junk", () => {
    expect(isPlaySession(session())).toBe(true);
    expect(isPlaySession({ ...session(), v: 2 })).toBe(false);
    expect(isPlaySession(null)).toBe(false);
    expect(isPlaySession({ ...session(), moves: "e4" })).toBe(false);
  });
});

describe("botReplyApplies", () => {
  const moves = ["e2e4", "g8f6"];

  it("plays a reply to the current position", () => {
    expect(botReplyApplies(session({ moves }), false, moves)).toBe(true);
  });

  it("drops the reply once the owner resigned", () => {
    const resigned = session({
      moves,
      end: detectEnd(new Chess(), "white", true)!,
    });
    expect(botReplyApplies(resigned, false, moves)).toBe(false);
  });

  it("drops a cancelled or outdated reply", () => {
    expect(botReplyApplies(session({ moves }), true, moves)).toBe(false);
    expect(botReplyApplies(session({ moves }), false, ["e2e4"])).toBe(false);
    expect(botReplyApplies(undefined, false, moves)).toBe(false);
  });
});
