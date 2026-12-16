import { Chess } from "chess.js";
import { describe, expect, it } from "vitest";
import {
  checkedKingSquare,
  isPlayablePiece,
  isPromotionMove,
  legalMovesFrom,
  liveStatus,
  sanToParams,
  validateMove,
} from "./rules";

const on = { interactive: true, gameOver: false };

describe("isPlayablePiece", () => {
  it("lets both sides move when canPlay is true", () => {
    expect(isPlayablePiece("wP", { ...on, canPlay: true })).toBe(true);
    expect(isPlayablePiece("bP", { ...on, canPlay: true })).toBe(true);
  });

  it("lets only the named side move", () => {
    expect(isPlayablePiece("wK", { ...on, canPlay: "w" })).toBe(true);
    expect(isPlayablePiece("bK", { ...on, canPlay: "w" })).toBe(false);
  });

  it("lets nobody move without canPlay", () => {
    expect(isPlayablePiece("wK", { ...on, canPlay: undefined })).toBe(false);
    expect(isPlayablePiece("wK", { ...on, canPlay: false })).toBe(false);
  });

  it("freezes a frozen or finished board", () => {
    expect(
      isPlayablePiece("wK", {
        interactive: false,
        gameOver: false,
        canPlay: true,
      })
    ).toBe(false);
    expect(
      isPlayablePiece("wK", {
        interactive: true,
        gameOver: true,
        canPlay: true,
      })
    ).toBe(false);
  });
});

describe("moves", () => {
  it("lists the legal destinations of a piece", () => {
    const targets = legalMovesFrom(new Chess(), "e2").map((m) => m.to);
    expect(targets.sort()).toEqual(["e3", "e4"]);
    expect(legalMovesFrom(new Chess(), "e4")).toEqual([]);
  });

  it("detects promotion moves", () => {
    const game = new Chess("8/P6k/8/8/8/8/8/K7 w - - 0 1");
    expect(isPromotionMove(game, "a7", "a8")).toBe(true);
    expect(isPromotionMove(game, "a1", "a2")).toBe(false);
    expect(isPromotionMove(new Chess(), "e2", "e4")).toBe(false);
  });

  it("validates on a copy", () => {
    const game = new Chess();
    expect(validateMove(game, { from: "e2", to: "e4" })?.san).toBe("e4");
    expect(game.fen()).toBe(new Chess().fen());
    expect(validateMove(game, { from: "e2", to: "e5" })).toBeNull();
    const promo = new Chess("8/P6k/8/8/8/8/8/K7 w - - 0 1");
    expect(validateMove(promo, { from: "a7", to: "a8" })).toBeNull();
    expect(
      validateMove(promo, { from: "a7", to: "a8", promotion: "n" })?.san
    ).toBe("a8=N");
  });

  it("reads SAN", () => {
    expect(sanToParams(new Chess(), "Nf3")).toEqual({
      from: "g1",
      to: "f3",
      promotion: undefined,
    });
    expect(sanToParams(new Chess(), "Nf6")).toBeNull();
  });

  it("finds the checked king", () => {
    expect(checkedKingSquare(new Chess())).toBeUndefined();
    expect(
      checkedKingSquare(new Chess("4k3/8/8/8/8/8/4R3/4K3 b - - 0 1"))
    ).toBe("e8");
  });
});

describe("liveStatus", () => {
  it("names the side to move", () => {
    expect(liveStatus(new Chess())).toBe("White to move.");
  });

  it("adds the last move and check", () => {
    const game = new Chess("4k3/8/8/8/8/8/4R3/4K3 b - - 0 1");
    expect(liveStatus(game, "Re2+")).toBe(
      "Last move Re2+. Black to move, in check."
    );
  });

  it("states mate and draws", () => {
    const mate = new Chess();
    for (const san of ["f3", "e5", "g4", "Qh4#"]) mate.move(san);
    expect(liveStatus(mate, "Qh4#")).toBe(
      "Last move Qh4#. Checkmate. Black wins."
    );
    expect(liveStatus(new Chess("7k/5Q2/6K1/8/8/8/8/8 b - - 0 1"))).toBe(
      "Draw."
    );
  });
});
