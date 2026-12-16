import { afterEach, describe, expect, it, vi } from "vitest";
import { ENGINE_LABELS } from "@/constants";
import { EngineName } from "@/types/enums";
import { getRecommendedWorkersNb } from "./devices";
import { ENGINE_REGISTRY, getEngineEntry, isEngineSupported } from "./registry";
import { isWasmSupported } from "./support";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("isWasmSupported", () => {
  it("is true when WebAssembly validates the minimal module", () => {
    expect(isWasmSupported()).toBe(true);
  });

  it("is false when WebAssembly is missing", () => {
    vi.stubGlobal("WebAssembly", undefined);
    expect(isWasmSupported()).toBe(false);
  });

  it("is false when validation throws or refuses", () => {
    vi.stubGlobal("WebAssembly", {
      validate: () => {
        throw new Error("blocked");
      },
    });
    expect(isWasmSupported()).toBe(false);
    vi.stubGlobal("WebAssembly", { validate: () => false });
    expect(isWasmSupported()).toBe(false);
  });
});

describe("registry", () => {
  it("has one entry per engine name", () => {
    expect(Object.keys(ENGINE_REGISTRY)).toEqual(Object.values(EngineName));
  });

  it("describes Stockfish 18 Lite", () => {
    const entry = getEngineEntry(EngineName.Stockfish18Lite);
    expect(entry.name).toBe(EngineName.Stockfish18Lite);
    expect(entry.files).toEqual([
      "engines/stockfish-18/stockfish-18-lite-single.js",
      "engines/stockfish-18/stockfish-18-lite-single.wasm",
    ]);
    expect(entry.options).toEqual([]);
    expect(entry.label).toEqual(ENGINE_LABELS[EngineName.Stockfish18Lite]);
    expect(entry.label).toEqual({
      small: "Stockfish 18 Lite",
      full: "Stockfish 18 Lite (7MB)",
      sizeMb: 7,
    });
    expect(entry.cpScale).toBe(1);
    expect(entry.isSupported()).toBe(true);
  });

  it("supports a known engine only, and only with WebAssembly", () => {
    expect(isEngineSupported(EngineName.Stockfish18Lite)).toBe(true);
    expect(isEngineSupported("stockfish_11" as EngineName)).toBe(false);
    expect(() => getEngineEntry("stockfish_11" as EngineName)).toThrow();
    vi.stubGlobal("WebAssembly", undefined);
    expect(isEngineSupported(EngineName.Stockfish18Lite)).toBe(false);
  });
});

describe("getRecommendedWorkersNb", () => {
  const linux = "Mozilla/5.0 (X11; Linux x86_64)";
  const cases: [number | undefined, number | undefined, string, number][] = [
    [1, undefined, linux, 1],
    [4, undefined, linux, 2],
    [8, undefined, linux, 4],
    [16, 8, linux, 8],
    [32, 16, linux, 8],
    [16, 2, linux, 2],
    [16, 4, "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)", 2],
    [16, 8, "Mozilla/5.0 (Linux; Android 14; Pixel 8)", 4],
    [6, undefined, "Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X)", 2],
    [12, 0.5, linux, 1],
    [12, 6, "Opera/9.80 (J2ME/MIDP; Opera Mini/9.80)", 4],
    [
      12,
      undefined,
      "Mozilla/5.0 (iPod touch; CPU iPhone OS 12_0 like Mac OS X)",
      2,
    ],
  ];

  it.each(cases)(
    "cores %s, memory %s, %s gives %s",
    (hardwareConcurrency, deviceMemory, userAgent, expected) => {
      vi.stubGlobal("navigator", {
        hardwareConcurrency,
        deviceMemory,
        userAgent,
      });
      expect(getRecommendedWorkersNb()).toBe(expected);
    }
  );

  it("returns a finite number without a core count or a navigator", () => {
    vi.stubGlobal("navigator", { userAgent: linux });
    expect(getRecommendedWorkersNb()).toBe(1);
    vi.stubGlobal("navigator", undefined);
    expect(getRecommendedWorkersNb()).toBe(1);
  });
});
