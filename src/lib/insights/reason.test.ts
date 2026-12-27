import { describe, expect, it } from "vitest";
import type { LineEval } from "@/types/eval";
import { exchangeGain, gridFromFen, squareIndex } from "./grid";
import { explainMistake, type MistakeReason } from "./reason";

const line = (pv: string, score: Partial<LineEval> = { cp: 0 }): LineEval => ({
  pv: pv.split(" ").filter(Boolean),
  depth: 14,
  multiPv: 1,
  ...score,
});

const text = (r?: MistakeReason) =>
  r?.parts.map((p) => (typeof p === "string" ? p : p.san)).join("");

describe("exchangeGain", () => {
  it("wins a free piece, and nothing from a guarded pawn", () => {
    const free = gridFromFen("4k3/8/8/3n4/8/8/8/3RK3 w - - 0 1");
    expect(exchangeGain(free, squareIndex("d5"), "w")).toBe(3);
    const guarded = gridFromFen("4k3/8/2p5/3p4/8/8/8/3RK3 w - - 0 1");
    expect(exchangeGain(guarded, squareIndex("d5"), "w")).toBe(0);
  });

  it("counts attackers lined up behind each other", () => {
    const battery = gridFromFen("3rk3/8/8/3n4/8/8/3R4/3RK3 w - - 0 1");
    expect(exchangeGain(battery, squareIndex("d5"), "w")).toBe(3);
  });
});

describe("explainMistake", () => {
  it("names a back rank mate that was allowed", () => {
    const r = explainMistake({
      fenBefore: "4r1k1/5ppp/8/8/8/8/5PPP/R5K1 w - - 0 1",
      played: "a1a7",
      bestLine: line("h2h3", { cp: 0 }),
      replyLine: line("e8e1", { mate: -1 }),
    });
    expect(r?.kind).toBe("allowedMate");
    expect(r?.theme).toBe("backRankMate");
    expect(text(r)).toBe("Allows back rank mate: Re1#.");
  });

  it("names a missed mate", () => {
    const r = explainMistake({
      fenBefore: "6k1/5ppp/8/8/8/8/5PPP/R5K1 w - - 0 1",
      played: "h2h3",
      bestLine: line("a1a8", { mate: 1 }),
      replyLine: line("h7h6", { cp: 500 }),
    });
    expect(r?.kind).toBe("missedMate");
    expect(text(r)).toBe("Misses back rank mate: Ra8#.");
  });

  it("sees a piece put where it can be taken", () => {
    const r = explainMistake({
      fenBefore: "4k3/8/3p4/8/8/5N2/8/4K3 w - - 0 1",
      played: "f3e5",
      bestLine: line("e1e2 e8e7"),
      replyLine: line("d6e5 e1e2 e8e7", { cp: -400 }),
    });
    expect(r?.kind).toBe("movedIntoDanger");
    expect(r?.points).toBe(3);
    expect(text(r)).toBe(
      "Puts the knight on e5, where dxe5 takes it for free."
    );
  });

  it("tells a piece left hanging from one whose guard walked away", () => {
    const hanging = explainMistake({
      fenBefore: "3rk3/8/8/8/3N4/8/7P/4K3 w - - 0 1",
      played: "h2h3",
      bestLine: line("d4f3 e8e7"),
      replyLine: line("d8d4 e1e2 e8e7", { cp: -500 }),
    });
    expect(hanging?.kind).toBe("leftHanging");

    const guard = explainMistake({
      fenBefore: "3rk3/8/8/8/3N4/4B3/8/4K3 w - - 0 1",
      played: "e3c1",
      bestLine: line("e1e2 e8e7"),
      replyLine: line("d8d4 e1e2 e8e7", { cp: -200 }),
    });
    expect(guard?.kind).toBe("unprotected");
    expect(text(guard)).toBe(
      "The bishop was guarding the knight on d4. Once it moves, Rxd4 wins it."
    );
  });

  it("names a fork only when the line collects on it", () => {
    const fen = "r3k3/8/8/3N4/8/8/7p/4K3 w - - 0 1";
    const fork = explainMistake({
      fenBefore: fen,
      played: "e1f2",
      bestLine: line("d5c7 e8e7 c7a8 e7e6", { cp: 300 }),
      replyLine: line("e8d7 f2g2 a8h8", { cp: 0 }),
    });
    expect(fork?.kind).toBe("missedFork");
    expect(fork?.theme).toBe("fork");
    expect(text(fork)).toBe(
      "Misses Nc7+, a fork of the king and the rook on a8. It wins a rook."
    );

    const noProof = explainMistake({
      fenBefore: fen,
      played: "e1f2",
      bestLine: line("d5c7 e8e7", { cp: 300 }),
      replyLine: line("e8d7 f2g2 a8h8", { cp: 0 }),
    });
    expect(noProof?.kind).toBe("quiet");
  });

  it("names a skewer against the king", () => {
    const r = explainMistake({
      fenBefore: "4q3/8/8/4k3/8/8/8/R5K1 w - - 0 1",
      played: "g1f2",
      bestLine: line("a1e1 e5d6 e1e8 d6d7", { cp: 500 }),
      replyLine: line("e8h5 f2g2", { cp: -300 }),
    });
    expect(r?.kind).toBe("missedSkewer");
    expect(text(r)).toContain("once the king moves, the queen on e8 falls");
  });

  it("does not blame a move for material that was gone anyway", () => {
    const r = explainMistake({
      fenBefore: "3rk3/8/8/8/3N4/8/7P/4K3 w - - 0 1",
      played: "h2h3",
      bestLine: line("h2h4 d8d4 e1e2 e8e7", { cp: -480 }),
      replyLine: line("d8d4 e1e2 e8e7", { cp: -520 }),
    });
    expect(r?.kind).toBe("quiet");
  });

  it("does not count an exchange the line stops in the middle of", () => {
    const r = explainMistake({
      fenBefore: "4k3/8/2p5/3p4/8/2N5/8/3RK3 w - - 0 1",
      played: "e1e2",
      bestLine: line("c3d5", { cp: 100 }),
      replyLine: line("e8e7", { cp: 0 }),
    });
    expect(r?.kind).toBe("quiet");
  });

  it("calls a stalemate by its name", () => {
    const r = explainMistake({
      fenBefore: "7k/8/8/6Q1/8/8/8/K7 w - - 0 1",
      played: "g5g6",
      bestLine: line("a1b2 h8h7", { cp: 900 }),
    });
    expect(r?.kind).toBe("stalemate");
  });

  it("returns nothing for a move that cannot be played", () => {
    expect(
      explainMistake({
        fenBefore: "7k/8/8/6Q1/8/8/8/K7 w - - 0 1",
        played: "a1h8",
      })
    ).toBeUndefined();
  });
});
