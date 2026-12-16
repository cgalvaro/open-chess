import { describe, expect, it } from "vitest";
import { endHeadline } from "./endActions";

const at = "2026-01-01T00:00:00.000Z";

describe("endHeadline", () => {
  it("names checkmate and the winner", () => {
    expect(endHeadline({ result: "win", reason: "checkmate", at }, "Pip")).toBe(
      "Checkmate. You win"
    );
    expect(
      endHeadline({ result: "loss", reason: "checkmate", at }, "Pip")
    ).toBe("Checkmate. Pip wins");
  });
  it("names draws", () => {
    expect(
      endHeadline({ result: "draw", reason: "stalemate", at }, "Pip")
    ).toBe("Stalemate. Draw");
    expect(
      endHeadline({ result: "draw", reason: "threefold repetition", at }, "Pip")
    ).toBe("Draw by repetition");
    expect(
      endHeadline({ result: "draw", reason: "fifty-move rule", at }, "Pip")
    ).toBe("Draw by fifty-move rule");
  });
  it("names resignation", () => {
    expect(
      endHeadline({ result: "loss", reason: "resignation", at }, "Pip")
    ).toBe("You resigned");
  });
});
