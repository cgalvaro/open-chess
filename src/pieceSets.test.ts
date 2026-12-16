import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { PIECE_SETS } from "./constants";

const root = join(__dirname, "..");
const notices = readFileSync(join(root, "THIRD_PARTY_NOTICES.md"), "utf8");

describe("piece sets", () => {
  for (const set of PIECE_SETS) {
    it(`${set} has 12 SVGs and a licence row`, () => {
      for (const side of ["w", "b"])
        for (const piece of "KQRBNP")
          expect(
            existsSync(join(root, "public/piece", set, `${side}${piece}.svg`))
          ).toBe(true);
      expect(notices).toContain(`public/piece/${set}`);
    });
  }

  it("has no folder outside PIECE_SETS", () => {
    const dirs = readdirSync(join(root, "public/piece"));
    expect([...dirs].sort()).toEqual([...PIECE_SETS].sort());
  });
});
