import { describe, expect, it } from "vitest";
import { reachedPositionText } from "./copy";

describe("explorer copy", () => {
  it("keeps the plural noun after 'of your'", () => {
    expect(reachedPositionText(1)).toBe(
      "1 of your games reached this position"
    );
    expect(reachedPositionText(4)).toBe(
      "4 of your games reached this position"
    );
  });
});
