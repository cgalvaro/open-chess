import { describe, expect, it } from "vitest";
import {
  ceilsNumber,
  getHarmonicMean,
  getStandardDeviation,
  getWeightedMean,
} from "./math";

describe("ceilsNumber", () => {
  it("clamps inclusively, max first", () => {
    expect(ceilsNumber(15, 0, 10)).toBe(10);
    expect(ceilsNumber(-5, 0, 10)).toBe(0);
    expect(ceilsNumber(10, 0, 10)).toBe(10);
    expect(ceilsNumber(0.5, 1, 1)).toBe(1);
    expect(ceilsNumber(1e9, -1, 1)).toBe(1);
    expect(ceilsNumber(Number.NaN, 0, 1)).toBeNaN();
  });
});

describe("getHarmonicMean", () => {
  it("matches known values", () => {
    expect(getHarmonicMean([1])).toBe(1);
    expect(getHarmonicMean([2, 2])).toBe(2);
    expect(getHarmonicMean([1, 2, 3, 4])).toBeCloseTo(1.92, 12);
    expect(getHarmonicMean([])).toBeNaN();
    expect(getHarmonicMean([0, 1])).toBe(0);
  });
});

describe("getStandardDeviation", () => {
  it("is the population deviation", () => {
    expect(getStandardDeviation([1])).toBe(0);
    expect(getStandardDeviation([1, 2, 3, 4])).toBeCloseTo(
      1.118033988749895,
      12
    );
    expect(getStandardDeviation([100, 1])).toBeCloseTo(49.5, 12);
  });
  it("throws a TypeError on empty input", () => {
    expect(() => getStandardDeviation([])).toThrow(TypeError);
    expect(() => getStandardDeviation([])).toThrow(
      "Reduce of empty array with no initial value"
    );
  });
});

describe("getWeightedMean", () => {
  it("weights and ignores extra weights", () => {
    expect(getWeightedMean([1, 2], [1, 1, 5])).toBe(1.5);
    expect(getWeightedMean([1, 3], [1, 3])).toBe(2.5);
  });
  it("throws when weights are short, NaN on zero sum", () => {
    expect(() => getWeightedMean([1, 2, 3], [1, 1])).toThrow(
      "Weights array is too short"
    );
    expect(getWeightedMean([1], [0])).toBeNaN();
  });
});
