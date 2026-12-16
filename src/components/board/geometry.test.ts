import { describe, expect, it } from "vitest";
import {
  arrowGeometry,
  badgePosition,
  coordinateLabels,
  fitBoardSize,
  isLightSquare,
  parseUciMove,
  squareToXY,
  xyToSquare,
} from "./geometry";

describe("board geometry", () => {
  it("maps squares to display cells in both orientations", () => {
    expect(squareToXY("a8", "white")).toEqual([0, 0]);
    expect(squareToXY("h1", "white")).toEqual([7, 7]);
    expect(squareToXY("a8", "black")).toEqual([7, 7]);
    expect(squareToXY("e2", "black")).toEqual([3, 1]);
    expect(xyToSquare(3, 1, "black")).toBe("e2");
    expect(xyToSquare(4, 6, "white")).toBe("e2");
  });

  it("puts ranks on the left edge and files on the bottom edge", () => {
    expect(coordinateLabels("a1", "white")).toEqual({ rank: "1", file: "a" });
    expect(coordinateLabels("a5", "white")).toEqual({
      rank: "5",
      file: undefined,
    });
    expect(coordinateLabels("h8", "black")).toEqual({ rank: "8", file: "h" });
    expect(coordinateLabels("e4", "white")).toEqual({
      rank: undefined,
      file: undefined,
    });
  });

  it("knows square colours", () => {
    expect(isLightSquare("a1")).toBe(false);
    expect(isLightSquare("h1")).toBe(true);
    expect(isLightSquare("a8")).toBe(true);
    expect(isLightSquare("e4")).toBe(true);
  });

  it("clamps badges inside the board", () => {
    // h8 from White: the top-right corner of the board.
    const corner = badgePosition("h8", "white", 800, 38);
    expect(corner.left).toBeLessThanOrEqual(800 - 38);
    expect(corner.top).toBeGreaterThanOrEqual(0);
    // c2 sits on the corner of its square, overlapping the next square.
    const inner = badgePosition("c2", "white", 800, 38);
    expect(inner.left).toBeCloseTo(300 - 38 * 0.62);
    expect(inner.top).toBeCloseTo(600 - 38 * 0.38);
  });

  it("draws arrows from centre to near the target centre", () => {
    const g = arrowGeometry("e2", "e4", "white");
    expect(g).not.toBeNull();
    expect(g!.x1).toBeCloseTo(4.5);
    expect(g!.y1).toBeLessThan(6.5);
    expect(g!.y2).toBeGreaterThan(4.5);
    expect(arrowGeometry("e2", "e2", "white")).toBeNull();
  });

  it("fits boards to multiples of eight", () => {
    expect(fitBoardSize(803, undefined)).toBe(800);
    expect(fitBoardSize(900, 745)).toBe(744);
    expect(fitBoardSize(40, 40)).toBe(160);
  });

  it("parses UCI moves and leaves SAN alone", () => {
    expect(parseUciMove("e7e8q")).toEqual({
      from: "e7",
      to: "e8",
      promotion: "q",
    });
    expect(parseUciMove("g1f3")).toEqual({
      from: "g1",
      to: "f3",
      promotion: undefined,
    });
    expect(parseUciMove("Nf3")).toBeUndefined();
  });
});
