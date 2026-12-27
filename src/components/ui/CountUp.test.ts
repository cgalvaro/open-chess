import { describe, expect, it } from "vitest";
import { countAt } from "./CountUp";

describe("countAt", () => {
  it("starts at the old number and ends exactly on the new one", () => {
    expect(countAt(1000, 1128, 0)).toBe(1000);
    expect(countAt(1000, 1128, 1)).toBe(1128);
    expect(countAt(1000, 1128, 7)).toBe(1128);
  });

  it("only shows whole numbers and never passes the target", () => {
    let last = 1128;
    for (let p = 0; p <= 1; p += 0.05) {
      const n = countAt(1128, 1000, p);
      expect(Number.isInteger(n)).toBe(true);
      expect(n).toBeLessThanOrEqual(last);
      expect(n).toBeGreaterThanOrEqual(1000);
      last = n;
    }
  });
});
