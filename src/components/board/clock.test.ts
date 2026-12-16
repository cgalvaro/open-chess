import { Chess } from "chess.js";
import { describe, expect, it } from "vitest";
import { clockFor, parseClockComment } from "./clock";

describe("parseClockComment", () => {
  it("reads hours, minutes and seconds", () => {
    expect(parseClockComment("[%clk 0:03:07]")).toEqual({
      hours: 0,
      minutes: 3,
      seconds: 7,
      tenths: 0,
    });
  });

  it("reads the fraction digits as a whole number", () => {
    expect(parseClockComment("{ x [%clk 0:00:09.5] y }")?.tenths).toBe(5);
    expect(parseClockComment("[%clk 0:00:09.05]")?.tenths).toBe(5);
    expect(parseClockComment("[%clk 0:00:09.45]")?.tenths).toBe(45);
  });

  it("returns nothing without a clock", () => {
    expect(parseClockComment("a comment")).toBeUndefined();
    expect(parseClockComment("[%eval 0.3]")).toBeUndefined();
  });
});

const withClocks = () => {
  const game = new Chess();
  game.move("e4");
  game.setComment("[%clk 0:03:00]");
  game.move("e5");
  game.setComment("[%clk 0:02:55]");
  game.move("Nf3");
  game.setComment("[%clk 0:02:50]");
  return game;
};

describe("clockFor", () => {
  it("shows the comment of the current position for the side that just moved", () => {
    // Black is to move: White's clock is on the current position.
    expect(clockFor(withClocks(), "w")?.seconds).toBe(50);
  });

  it("shows the side's own previous move for the side to move", () => {
    // Black is to move: its own last move was e5.
    expect(clockFor(withClocks(), "b")?.seconds).toBe(55);
  });

  it("has none at the start of a game or without a comment", () => {
    expect(clockFor(new Chess(), "w")).toBeUndefined();
    expect(clockFor(new Chess(), "b")).toBeUndefined();
    const game = new Chess();
    game.move("e4");
    expect(clockFor(game, "w")).toBeUndefined();
  });
});
