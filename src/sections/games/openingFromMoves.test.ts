import { describe, expect, it } from "vitest";
import { getOpening } from "./gameSummary";
import { openingFromMoves } from "./openingFromMoves";

describe("opening from moves", () => {
  it("names a game with no Opening header from its moves", () => {
    const pgn =
      '[Event "Ladder"]\n[White "You"]\n[Black "Stockfish 1500"]\n\n1. d4 d5 2. c4 e6 3. Nc3 Nf6 1/2-1/2';
    const found = openingFromMoves(pgn);
    expect(found?.name).toMatch(/Queen's Gambit Declined/);
    expect(getOpening({ pgn }, openingFromMoves).name).toBe(found?.name);
  });

  it("keeps a header name first and leaves unknown games unnamed", () => {
    expect(
      getOpening(
        { pgn: '[Opening "Italian Game"]\n\n1. d4 d5' },
        openingFromMoves
      ).name
    ).toBe("Italian Game");
    expect(
      openingFromMoves('[FEN "8/8/8/4k3/8/8/4K3/8 w - - 0 1"]\n\n1. Kd2 Kd5')
    ).toBeUndefined();
    expect(openingFromMoves("1. e4 garbage")?.name).toMatch(/King's Pawn/);
  });
});
