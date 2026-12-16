import { describe, expect, it } from "vitest";
import { displayComment, mergeComment } from "./comments";

describe("comments", () => {
  it("hides clock and eval commands", () => {
    expect(displayComment("[%clk 0:09:58]")).toBeUndefined();
    expect(displayComment("Good idea [%eval 0.3] [%clk 0:01:00]")).toBe(
      "Good idea"
    );
    expect(displayComment(undefined)).toBeUndefined();
  });

  it("keeps commands when the text changes", () => {
    expect(mergeComment("New text", "Old [%clk 0:09:58]")).toBe(
      "New text [%clk 0:09:58]"
    );
    expect(mergeComment("", "Old [%clk 0:09:58]")).toBe("[%clk 0:09:58]");
    expect(mergeComment("  Plain  ")).toBe("Plain");
  });
});
