import { describe, expect, it } from "vitest";
import { moveNumberLabel, parseSan, SanPart, sideOfPly } from "./san";

const piece = (p: string): SanPart => ({ kind: "piece", piece: p }) as SanPart;
const text = (t: string): SanPart => ({ kind: "text", text: t });
const join = (parts: SanPart[]) =>
  parts.map((p) => (p.kind === "piece" ? p.piece : p.text)).join("");

describe("parseSan", () => {
  it("draws no figurine for a pawn move", () => {
    const r = parseSan("e4");
    expect(r.parts).toEqual([text("e4")]);
    expect(r.piece).toBeUndefined();
    expect(r.capture).toBe(false);
  });

  it("splits a piece move", () => {
    expect(parseSan("Nf3").parts).toEqual([piece("N"), text("f3")]);
    expect(parseSan("Kxe2").parts).toEqual([piece("K"), text("xe2")]);
    expect(parseSan("Kxe2").capture).toBe(true);
  });

  it("keeps pawn captures as text, not a bishop", () => {
    const r = parseSan("bxc6");
    expect(r.parts).toEqual([text("bxc6")]);
    expect(r.piece).toBeUndefined();
    expect(parseSan("Bxc6").parts).toEqual([piece("B"), text("xc6")]);
  });

  it("keeps disambiguation by file, rank or square", () => {
    expect(parseSan("Nbd7").parts).toEqual([piece("N"), text("bd7")]);
    expect(parseSan("R1e2").parts).toEqual([piece("R"), text("1e2")]);
    expect(parseSan("Qh4xe1").parts).toEqual([piece("Q"), text("h4xe1")]);
  });

  it("shows the promoted piece", () => {
    const r = parseSan("e8=Q");
    expect(r.parts).toEqual([text("e8="), piece("Q")]);
    expect(r.promotion).toBe("Q");
    expect(parseSan("exd1=N+").parts).toEqual([
      text("exd1="),
      piece("N"),
      text("+"),
    ]);
    expect(parseSan("a1R").parts).toEqual([text("a1"), piece("R")]);
  });

  it("keeps castling as text, with the check mark", () => {
    expect(parseSan("O-O")).toMatchObject({
      parts: [text("O-O")],
      castle: "short",
    });
    expect(parseSan("O-O-O+")).toMatchObject({
      parts: [text("O-O-O+")],
      castle: "long",
      check: "+",
    });
    expect(parseSan("0-0-0").castle).toBe("long");
  });

  it("reads check, mate and annotation glyphs", () => {
    expect(parseSan("Qxf7#")).toMatchObject({
      parts: [piece("Q"), text("xf7#")],
      check: "#",
      capture: true,
    });
    expect(parseSan("Bb5+").check).toBe("+");
    expect(parseSan("Nxe5!?").parts).toEqual([piece("N"), text("xe5!?")]);
    expect(parseSan("Rd8+??").check).toBe("+");
  });

  it("always joins back to the input", () => {
    for (const san of [
      "e4",
      "Nf3",
      "exd8=Q#",
      "O-O-O",
      "Nbxd7+",
      "R1a3",
      "gxh1=B",
      "Kxe2",
      "Qxf7#",
      "e8Q+",
    ]) {
      expect(join(parseSan(san).parts)).toBe(san);
    }
  });
});

describe("move numbers", () => {
  it("labels White moves and a Black move that opens a line", () => {
    expect(moveNumberLabel(0)).toBe("1.");
    expect(moveNumberLabel(1)).toBe("");
    expect(moveNumberLabel(1, true)).toBe("1...");
    expect(moveNumberLabel(26)).toBe("14.");
    expect(moveNumberLabel(27, true)).toBe("14...");
  });

  it("knows the side of each ply", () => {
    expect(sideOfPly(0)).toBe("w");
    expect(sideOfPly(1)).toBe("b");
    expect(sideOfPly(26)).toBe("w");
  });
});
