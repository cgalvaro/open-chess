// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import {
  capitalize,
  getPaddedNumber,
  isInViewport,
  logMessageIfLocalhost,
  sleep,
} from "./helpers";

describe("helpers", () => {
  it("pads numbers below 10 only", () => {
    expect(getPaddedNumber(0)).toBe("00");
    expect(getPaddedNumber(9)).toBe("09");
    expect(getPaddedNumber(10)).toBe(10);
    expect(getPaddedNumber(-1)).toBe("0-1");
  });
  it("capitalizes the first character", () => {
    expect(capitalize("")).toBe("");
    expect(capitalize("abc")).toBe("Abc");
    expect(capitalize("élan")).toBe("Élan");
    expect(capitalize(" x")).toBe(" x");
  });
  it("tests the vertical viewport only", () => {
    const el = (top: number, bottom: number) =>
      ({
        getBoundingClientRect: () => ({ top, bottom }),
      }) as unknown as HTMLElement;
    expect(isInViewport(el(0, 768))).toBe(true);
    expect(isInViewport(el(-1, 100))).toBe(false);
    expect(isInViewport(el(0, 769))).toBe(false);
  });
  it("sleeps and resolves undefined", async () => {
    expect(await sleep(3)).toBeUndefined();
  });
  it("logs only on localhost", () => {
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    logMessageIfLocalhost("hi");
    expect(log).toHaveBeenCalledWith("hi");
    log.mockClear();
    vi.stubGlobal("window", { location: { hostname: "example.com" } });
    logMessageIfLocalhost("no");
    expect(log).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
  });
});
