import { describe, expect, it } from "vitest";
import { wrongMoveAdvice } from "./copy";

describe("lesson feedback copy", () => {
  it("mentions arrows only when the step draws some", () => {
    expect(wrongMoveAdvice(true)).toMatch(/arrows/);
    expect(wrongMoveAdvice(false)).not.toMatch(/arrow/);
  });
});
