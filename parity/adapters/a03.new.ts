// Adapter for A03 (small utilities), new implementation. Output shape follows parity/golden/a03.json.
import { createStore, atom } from "jotai";
import { createElement, type ReactNode } from "react";
import { Provider } from "jotai";
import type { Move } from "chess.js";
import { A03_CEILS, a03Arrays, a03Weights } from "../lib/inputs";
import { installDom, renderHook, act, flush } from "../lib/dom";
import { exportSurfaces } from "../lib/surface";

const SURFACE_FILES = [
  "src/components/LinearProgressBar.tsx",
  "src/components/pageTitle.tsx",
  "src/components/slider.tsx",
  "src/hooks/useAtomLocalStorage.ts",
  "src/hooks/useDebounce.ts",
  "src/hooks/useLocalStorage.ts",
  "src/lib/errors.ts",
  "src/lib/helpers.ts",
  "src/lib/math.ts",
  "src/lib/sounds.ts",
];

const thrown = (fn: () => unknown): string => {
  try {
    fn();
    return "did not throw";
  } catch (e) {
    return (e as Error).message;
  }
};

const mathSection = async () => {
  const m = await import("../../src/lib/math");
  const arrays = a03Arrays();
  return {
    ceils: A03_CEILS.map(([x, lo, hi]) => [
      x,
      lo,
      hi,
      m.ceilsNumber(x, lo, hi),
    ]),
    harmonic: arrays.map((a) => m.getHarmonicMean(a)),
    harmonicEdge: [m.getHarmonicMean([]), m.getHarmonicMean([0, 1])],
    standardDeviation: arrays.map((a) => m.getStandardDeviation(a)),
    standardDeviationEdge: { throws: thrown(() => m.getStandardDeviation([])) },
    weighted: arrays.map((a) => m.getWeightedMean(a, a03Weights(a))),
    weightedLongerWeights: m.getWeightedMean([1, 2], [1, 1, 5]),
    weightedShortWeights: {
      throws: thrown(() => m.getWeightedMean([1, 2, 3], [1, 1])),
    },
    weightedZero: m.getWeightedMean([1, 2], [0, 0]),
  };
};

const helpersSection = async () => {
  const h = await import("../../src/lib/helpers");
  const inViewport = [
    [0, 100],
    [-1, 100],
    [0, 768],
    [0, 769],
    [600, 700],
    [900, 1000],
  ].map(([top, bottom]) => {
    const el = {
      getBoundingClientRect: () => ({ top, bottom }),
    } as unknown as HTMLElement;
    return [top, bottom, h.isInViewport(el)];
  });
  const logs: unknown[] = [];
  const orig = console.log;
  console.log = (...a: unknown[]) => void logs.push(a.length === 1 ? a[0] : a);
  try {
    h.logMessageIfLocalhost("on localhost");
  } finally {
    console.log = orig;
  }
  const t0 = performance.now();
  const slept = await h.sleep(5);
  return {
    capitalize: ["", "a", "abc", "ABC", "élan", " x", "1x"].map((s) => [
      s,
      h.capitalize(s),
    ]),
    inViewport,
    localhostLogs: logs,
    padded: [0, 1, 9, 10, 11, 12].map((n) => [n, h.getPaddedNumber(n)]),
    sleepResolvesUndefined: slept === undefined,
    sleptAtLeast3Ms: performance.now() - t0 >= 3,
  };
};

const logErrorSection = async () => {
  const { logError } = await import("../../src/lib/errors");
  const calls: unknown[][] = [];
  const orig = console.error;
  console.error = (...a: unknown[]) =>
    void calls.push(
      a.map((x) => (x instanceof Error ? `Error:${x.message}` : x))
    );
  try {
    logError(new Error("boom"));
    logError("text", { a: 1 });
    logError({ code: 5 }, {});
    logError(null, { fen: "x" });
  } finally {
    console.error = orig;
  }
  return calls;
};

const pageTitleSection = async () => {
  const p = await import("../../src/components/pageTitle");
  const inputs = [null, "", "Analysis", " Games ", "Play · Ladder"];
  return {
    APP_NAME: p.APP_NAME,
    formatPageTitle: inputs.map((i) => [
      i,
      p.formatPageTitle(i as string | undefined),
    ]),
  };
};

const hooksSection = async () => {
  const { useDebounce } = await import("../../src/hooks/useDebounce");
  const { useLocalStorage } = await import("../../src/hooks/useLocalStorage");
  const { useAtomLocalStorage } = await import(
    "../../src/hooks/useAtomLocalStorage"
  );
  const delay = 40;

  // debounce
  const seen: unknown[] = [];
  let input: unknown = "a";
  const d = await renderHook(() => useDebounce<unknown>(input, delay));
  seen.push(d.current);
  input = "b";
  await d.rerender();
  seen.push(d.current);
  await flush(delay * 5);
  seen.push(d.current);
  input = "c";
  await d.rerender();
  input = "d";
  await d.rerender();
  await flush(delay * 5);
  seen.push(d.current);
  await d.unmount();

  let z: unknown = "";
  const zi = await renderHook(() => useDebounce<unknown>(z, delay));
  z = 5;
  await zi.rerender();
  const fromZeroImmediate = zi.current;
  await zi.unmount();
  let z2: unknown = 0;
  const zl = await renderHook(() => useDebounce<unknown>(z2, delay));
  z2 = 5;
  await zl.rerender();
  await flush(delay * 5);
  const fromZeroLater = zl.current;
  await zl.unmount();

  // useLocalStorage
  const read: Record<string, unknown> = {};
  const stored: [string, string | null][] = [
    ["k-missing", null],
    ["k-number", "42"],
    ["k-zero", "0"],
    ["k-false", "false"],
    ["k-empty-string", '""'],
    ["k-object", '{"a":[1,2]}'],
    ["k-null", "null"],
    ["k-undefined-text", "undefined"],
    ["k-broken", "{not json"],
  ];
  for (const [key, text] of stored) {
    if (text !== null) localStorage.setItem(key, text);
    const r = await renderHook(() => useLocalStorage<unknown>(key, "default"));
    read[key] = {
      storageAfterRead: localStorage.getItem(key),
      value: r.current[0],
    };
    await r.unmount();
  }
  const early = await renderHook(() => useLocalStorage<unknown>("k-early", 1));
  const earlyOut = {
    firstRenderAfterEffects: early.current[0],
    hasSetter: typeof early.current[1],
  };
  await early.unmount();
  const setter = await renderHook(() => useLocalStorage<unknown>("k-set", 1));
  await act(async () => setter.current[1](7));
  const afterSet = [setter.current[0], localStorage.getItem("k-set")];
  await act(async () => setter.current[1]((v: unknown) => (v as number) + 1));
  const afterUpdater = [setter.current[0], localStorage.getItem("k-set")];
  await act(async () => setter.current[1]({ nested: [true, null, "x"] }));
  const afterObject = [setter.current[0], localStorage.getItem("k-set")];
  await setter.unmount();

  // useAtomLocalStorage
  const cases: [string, string | null][] = [
    ["missing", null],
    ["broken", "{not json"],
    ["storedNull", "null"],
    ["stored", '"saved"'],
    ["storedFalse", "false"],
    ["storedZero", "0"],
  ];
  const atomOut: Record<string, unknown> = {};
  for (const [name, text] of cases) {
    const key = `atom-${name}`;
    if (text !== null) localStorage.setItem(key, text);
    const store = createStore();
    const a = atom<unknown>("initial");
    const wrapper = (c: ReactNode) => createElement(Provider, { store }, c);
    const r = await renderHook(
      () => useAtomLocalStorage<unknown>(key, a),
      wrapper
    );
    await flush(0);
    const afterMount = {
      atom: store.get(a),
      stored: localStorage.getItem(key),
      value: r.current[0],
    };
    await act(async () => r.current[1]("changed"));
    await flush(0);
    const afterSetOut = {
      atom: store.get(a),
      stored: localStorage.getItem(key),
      value: r.current[0],
    };
    atomOut[name] = { afterMount, afterSet: afterSetOut };
    await r.unmount();
  }

  return {
    debounce: { fromZeroImmediate, fromZeroLater, seen },
    useAtomLocalStorage: atomOut,
    useLocalStorage: {
      afterObject,
      afterSet,
      afterUpdater,
      early: earlyOut,
      read,
    },
  };
};

const soundsSection = async () => {
  const sounds = await import("../../src/lib/sounds");
  let events: string[] = [];
  const g = globalThis as unknown as Record<string, unknown>;
  class FakeContext {
    state = "suspended";
    destination = { name: "destination" };
    constructor() {
      events.push(`new AudioContext ${this.state}`);
    }
    async resume() {
      events.push("resume");
      this.state = "running";
    }
    sampleRate = 44100;
    createBuffer(channels: number, length: number, rate: number) {
      events.push(`createBuffer ${channels}ch ${length} frames @${rate}`);
      const data = new Float32Array(length);
      return { frames: length, getChannelData: () => data };
    }
    createBufferSource() {
      const s = {
        buffer: undefined as unknown,
        connect: (_to: unknown) => void events.push("source -> gain"),
        start: () => void events.push(`start ${JSON.stringify(s.buffer)}`),
      };
      return s;
    }
    createGain() {
      const gn = {
        gain: { value: 1 },
        connect: (_to: unknown) =>
          void events.push(`gain ${gn.gain.value} -> destination`),
      };
      return gn;
    }
  }
  const sizes: Record<string, number> = {
    "/sounds/move.mp3": 16,
    "/sounds/capture.mp3": 19,
    "/sounds/error.mp3": 17,
  };
  g.AudioContext = FakeContext;
  g.fetch = async (url: string) => {
    events.push(`fetch ${url}`);
    return { arrayBuffer: async () => new ArrayBuffer(sizes[url] ?? 0) };
  };
  const out: unknown[] = [];
  const step = async (name: string, fn: () => Promise<unknown>) => {
    events = [];
    const r = fn();
    const value = await r;
    await new Promise((res) => setTimeout(res, 30));
    out.push({
      events,
      returns: `promise of ${JSON.stringify(value ?? null)}`,
      step: name,
    });
  };
  await step("playSoundFromMove(null)", () => sounds.playSoundFromMove(null));
  await step("playSoundFromMove(capture)", () =>
    sounds.playSoundFromMove({ captured: "p" } as Move)
  );
  await step("playSoundFromMove(quiet)", () =>
    sounds.playSoundFromMove({ san: "e4" } as Move)
  );
  await step("playMoveSound again (cached)", () => sounds.playMoveSound());
  await step("playCaptureSound", () => sounds.playCaptureSound());
  await step("playIllegalMoveSound", () => sounds.playIllegalMoveSound());
  await step("play(move)", () => sounds.play("move"));
  await step("three calls at once: only the last plays", async () => {
    void sounds.play("move");
    void sounds.play("capture");
    return sounds.play("illegalMove");
  });
  return out;
};

export const run = async (): Promise<unknown> => {
  const env = installDom("http://localhost/");
  try {
    return {
      helpers: await helpersSection(),
      hooks: await hooksSection(),
      logError: await logErrorSection(),
      math: await mathSection(),
      pageTitle: await pageTitleSection(),
      sounds: await soundsSection(),
      surface: exportSurfaces(SURFACE_FILES),
    };
  } finally {
    env.restore();
  }
};
