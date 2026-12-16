// A3 small utilities, current code as a black box: src/lib/{helpers,math,
// errors,sounds}.ts and src/hooks/{useDebounce,useLocalStorage,
// useAtomLocalStorage}.ts, plus the export surface of the three components.
import { atom, createStore, Provider } from "jotai";
import { createElement, type ReactNode } from "react";
import { useAtomLocalStorage } from "@/hooks/useAtomLocalStorage";
import { useDebounce } from "@/hooks/useDebounce";
import { useLocalStorage } from "@/hooks/useLocalStorage";
import { logError } from "@/lib/errors";
import { capitalize, getPaddedNumber, isInViewport, logMessageIfLocalhost, sleep } from "@/lib/helpers";
import { ceilsNumber, getHarmonicMean, getStandardDeviation, getWeightedMean } from "@/lib/math";
import { play, playCaptureSound, playIllegalMoveSound, playMoveSound, playSoundFromMove } from "@/lib/sounds";
import { APP_NAME, formatPageTitle } from "@/components/pageTitle";
import { A03_CEILS, a03Arrays, a03Weights } from "../lib/inputs";
import { act, flush, installDom, renderHook } from "../lib/dom";
import { exportSurfaces } from "../lib/surface";

export const item = "a03";
export const sources = [
  "src/lib/helpers.ts", "src/lib/math.ts", "src/lib/errors.ts", "src/lib/sounds.ts",
  "src/hooks/useDebounce.ts", "src/hooks/useLocalStorage.ts", "src/hooks/useAtomLocalStorage.ts",
  "src/components/slider.tsx", "src/components/LinearProgressBar.tsx", "src/components/pageTitle.tsx",
];

const attempt = <T>(fn: () => T): T | { throws: string } => {
  try {
    return fn();
  } catch (e) {
    return { throws: (e as Error).message };
  }
};

const math = () => {
  const arrays = a03Arrays();
  return {
    ceils: A03_CEILS.map(([n, lo, hi]) => [n, lo, hi, ceilsNumber(n, lo, hi)]),
    harmonic: arrays.map((a) => getHarmonicMean(a)),
    harmonicEdge: [attempt(() => getHarmonicMean([])), getHarmonicMean([0, 5])],
    standardDeviation: arrays.map((a) => getStandardDeviation(a)),
    standardDeviationEdge: attempt(() => getStandardDeviation([])),
    weighted: arrays.map((a) => getWeightedMean(a, a03Weights(a))),
    weightedLongerWeights: getWeightedMean([1, 2], [1, 1, 1, 100]),
    weightedShortWeights: attempt(() => getWeightedMean([1, 2, 3], [1, 2])),
    weightedZero: getWeightedMean([1, 2], [0, 0]),
  };
};

const helpers = async () => {
  const dom = installDom("http://localhost:3000/");
  try {
    const logs: string[] = [];
    const log = console.log;
    console.log = (m: unknown) => void logs.push(String(m));
    try {
      logMessageIfLocalhost("on localhost");
    } finally {
      console.log = log;
    }
    const rect = (top: number, bottom: number) => ({ getBoundingClientRect: () => ({ top, bottom }) }) as unknown as HTMLElement;
    const t0 = performance.now();
    await sleep(5);
    return {
      padded: [0, 1, 9, 10, 11, 12].map((n) => [n, getPaddedNumber(n)]),
      capitalize: ["", "a", "abc", "ABC", "élan", " x", "1x"].map((s) => [s, capitalize(s)]),
      sleepResolvesUndefined: (await sleep(1)) === undefined,
      sleptAtLeast3Ms: performance.now() - t0 >= 3,
      localhostLogs: logs,
      inViewport: [
        [0, 100], [-1, 100], [0, 768], [0, 769], [600, 700], [900, 1000],
      ].map(([t, b]) => [t, b, isInViewport(rect(t, b))]),
    };
  } finally {
    dom.restore();
  }
};

const logErrors = () => {
  const calls: unknown[][] = [];
  const err = console.error;
  console.error = (...a: unknown[]) => void calls.push(a.map((x) => (x instanceof Error ? `Error:${x.message}` : x)));
  try {
    logError(new Error("boom"));
    logError("text", { a: 1 });
    logError({ code: 5 }, {});
    logError(undefined, { fen: "x" });
  } finally {
    console.error = err;
  }
  return calls;
};

const hooks = async () => {
  const dom = installDom();
  try {
    const out: Record<string, unknown> = {};

    // useDebounce: values over time with fake timers off, small real delays.
    {
      let value = "a";
      const h = await renderHook(() => useDebounce(value, 10));
      const seen: string[] = [h.current];
      value = "b";
      await h.rerender();
      seen.push(h.current);
      await flush(120);
      seen.push(h.current);
      value = "c";
      await h.rerender();
      value = "d";
      await h.rerender();
      await flush(120);
      seen.push(h.current);
      await h.unmount();
      const z = { v: 0 };
      const h2 = await renderHook(() => useDebounce(z.v, 10));
      z.v = 5;
      await h2.rerender();
      const afterZero = h2.current;
      await flush(120);
      out.debounce = { seen, fromZeroImmediate: afterZero, fromZeroLater: h2.current };
      await h2.unmount();
    }

    // useLocalStorage: stored value, JSON encoding, fallbacks.
    {
      const ls = dom.window.localStorage;
      const cases: [string, string | null][] = [
        ["k-missing", null], ["k-number", "42"], ["k-false", "false"], ["k-zero", "0"], ["k-empty-string", '""'],
        ["k-object", '{"a":[1,2]}'], ["k-broken", "{not json"], ["k-undefined-text", "undefined"], ["k-null", "null"],
      ];
      const res: Record<string, unknown> = {};
      for (const [key, stored] of cases) {
        ls.clear();
        if (stored !== null) ls.setItem(key, stored);
        const h = await renderHook(() => useLocalStorage<unknown>(key, "default"));
        await flush();
        res[key] = { value: h.current[0], storageAfterRead: ls.getItem(key) };
        await h.unmount();
      }
      ls.clear();
      const h = await renderHook(() => useLocalStorage<unknown>("k-write", 1));
      await flush();
      await act(async () => h.current[1](7));
      const afterSet = [h.current[0], ls.getItem("k-write")];
      await act(async () => h.current[1]((prev: unknown) => (prev as number) + 1));
      const afterUpdater = [h.current[0], ls.getItem("k-write")];
      await act(async () => h.current[1]({ nested: [true, null, "x"] } as never));
      const afterObject = [h.current[0], ls.getItem("k-write")];
      await h.unmount();
      const notReady = (() => {
        let setter: ((v: number) => void) | undefined;
        return renderHook(() => {
          const r = useLocalStorage<number>("k-early", 1);
          setter = r[1] as (v: number) => void;
          return r;
        }).then(async (hh) => {
          // First render: value is null until the effect ran.
          const first = hh.current[0];
          await hh.unmount();
          return { firstRenderAfterEffects: first, hasSetter: typeof setter };
        });
      })();
      out.useLocalStorage = { read: res, afterSet, afterUpdater, afterObject, early: await notReady };
    }

    // useAtomLocalStorage: reads the key into the atom, writes JSON back.
    {
      const ls = dom.window.localStorage;
      const run = async (stored: string | null) => {
        ls.clear();
        if (stored !== null) ls.setItem("k-atom", stored);
        const base = atom<unknown>("initial");
        const store = createStore();
        const wrapper = (c: ReactNode) => createElement(Provider, { store }, c);
        const h = await renderHook(() => useAtomLocalStorage<unknown>("k-atom", base as never), wrapper);
        await flush();
        const afterMount = { value: h.current[0], atom: store.get(base), stored: ls.getItem("k-atom") };
        await act(async () => h.current[1]("changed" as never));
        const afterSet = { value: h.current[0], atom: store.get(base), stored: ls.getItem("k-atom") };
        await h.unmount();
        return { afterMount, afterSet };
      };
      out.useAtomLocalStorage = {
        missing: await run(null),
        stored: await run('"saved"'),
        storedFalse: await run("false"),
        storedZero: await run("0"),
        broken: await run("{bad"),
        storedNull: await run("null"),
      };
    }
    return out;
  } finally {
    dom.restore();
  }
};

// sounds.ts: which file is fetched and played for each call. AudioContext and
// fetch are fakes that record what they receive; calls are debounced, so
// each call below waits until the sound has played.
const sounds = async () => {
  const events: string[] = [];
  const g = globalThis as unknown as Record<string, unknown>;
  const realFetch = globalThis.fetch;
  let contexts = 0;
  class FakeAudio {
    state = contexts === 0 ? "suspended" : "running";
    destination = { node: "destination" };
    constructor() {
      contexts++;
      events.push(`new AudioContext ${this.state}`);
    }
    resume = async () => {
      events.push("resume");
      this.state = "running";
    };
    sampleRate = 44100;
    createBuffer = (channels: number, length: number, rate: number) => {
      events.push(`createBuffer ${channels}ch ${length} frames @${rate}`);
      const data = new Float32Array(length);
      return { frames: length, getChannelData: () => data };
    };
    createBufferSource = () => {
      const src = {
        buffer: null as unknown,
        connect: (n: { node?: string }) => void events.push(`source -> ${n.node}`),
        start: () => void events.push(`start ${JSON.stringify(src.buffer)}`),
      };
      return src;
    };
    createGain = () => {
      const gain = { node: "gain", gain: { value: 1 }, connect: (n: { node?: string }) => void events.push(`gain ${gain.gain.value} -> ${n.node}`) };
      return gain;
    };
  }
  g.AudioContext = FakeAudio;
  globalThis.fetch = (async (url: unknown) => {
    events.push(`fetch ${String(url)}`);
    return { arrayBuffer: async () => new ArrayBuffer(String(url).length) } as Response;
  }) as typeof fetch;
  const wait = () => new Promise((r) => setTimeout(r, 30));
  const steps: [string, () => unknown][] = [
    ["playSoundFromMove(null)", () => playSoundFromMove(null)],
    ["playSoundFromMove(capture)", () => playSoundFromMove({ captured: "p" } as never)],
    ["playSoundFromMove(quiet)", () => playSoundFromMove({ san: "e4" } as never)],
    ["playMoveSound again (cached)", () => playMoveSound()],
    ["playCaptureSound", () => playCaptureSound()],
    ["playIllegalMoveSound", () => playIllegalMoveSound()],
    ["play(move)", () => play("move")],
    ["three calls at once: only the last plays", () => {
      playMoveSound();
      playCaptureSound();
      return playIllegalMoveSound();
    }],
  ];
  const out: { step: string; returns: string; events: string[] }[] = [];
  try {
    for (const [step, fn] of steps) {
      events.length = 0;
      const r = fn();
      const returns = r instanceof Promise ? `promise of ${JSON.stringify((await r) ?? null)}` : JSON.stringify(r ?? null);
      await wait();
      out.push({ step, returns, events: [...events] });
    }
  } finally {
    globalThis.fetch = realFetch;
    delete g.AudioContext;
  }
  return out;
};

const pageTitle = () => ({
  APP_NAME,
  formatPageTitle: [undefined, "", "Analysis", " Games ", "Play · Ladder"].map((t) => [t ?? null, formatPageTitle(t)]),
});

export const run = async (): Promise<unknown> => ({
  sounds: await sounds(),
  pageTitle: pageTitle(),
  math: math(),
  helpers: await helpers(),
  logError: logErrors(),
  hooks: await hooks(),
  surface: exportSurfaces(sources),
});
