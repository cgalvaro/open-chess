import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getLichessEval } from "./cloudEval";

type Answer = { status?: number; body?: unknown; fail?: Error };
let answers: Record<string, Answer>;
let calls: {
  url: string;
  init:
    | { method?: string; signal?: AbortSignal; headers?: unknown }
    | undefined;
}[];
let store: Record<string, string>;

const BLACK = "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1";
const WHITE = "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 1";
const CASTLE = "r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1";
const url = (fen: string, n: number) =>
  `https://lichess.org/api/cloud-eval?fen=${fen}&multiPv=${n}`;

const body = (pvs: { moves: string; cp?: number; mate?: number }[]) => ({
  depth: 30,
  pvs,
});

beforeEach(() => {
  answers = {};
  calls = [];
  store = { useLichessCloudEval: "true" };
  vi.stubGlobal("window", {
    localStorage: { getItem: (k: string) => store[k] ?? null },
  });
  vi.stubGlobal(
    "fetch",
    async (u: string, init?: (typeof calls)[number]["init"]) => {
      calls.push({ url: u, init });
      const a = answers[u] ?? { status: 404, body: {} };
      if (a.fail) throw a.fail;
      return { status: a.status ?? 200, json: async () => a.body };
    }
  );
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("gate", () => {
  it.each([undefined, "false", "yes", '"true"', "1"])(
    "makes no request when the stored value is %s",
    async (value) => {
      store = value === undefined ? {} : { useLichessCloudEval: value };
      expect(await getLichessEval(BLACK, 3)).toEqual({
        bestMove: "",
        lines: [],
      });
      expect(calls).toHaveLength(0);
    }
  );

  it("treats a throwing storage and a missing window as off", async () => {
    vi.stubGlobal("window", {
      localStorage: {
        getItem: () => {
          throw new Error("blocked");
        },
      },
    });
    expect(await getLichessEval(BLACK)).toEqual({ bestMove: "", lines: [] });
    vi.stubGlobal("window", undefined);
    expect(await getLichessEval(BLACK)).toEqual({ bestMove: "", lines: [] });
    expect(calls).toHaveLength(0);
  });

  it("reads the setting again at every call", async () => {
    answers[url(BLACK, 1)] = { body: body([{ moves: "e7e5", cp: 10 }]) };
    expect((await getLichessEval(BLACK)).lines).toHaveLength(1);
    store = {};
    expect((await getLichessEval(BLACK)).lines).toHaveLength(0);
    store = { useLichessCloudEval: "true" };
    expect((await getLichessEval(BLACK)).lines).toHaveLength(1);
    expect(calls).toHaveLength(2);
  });
});

describe("request", () => {
  it("does not encode the FEN and defaults multiPv to 1", async () => {
    await getLichessEval(BLACK);
    expect(calls[0].url).toBe(url(BLACK, 1));
    expect(calls[0].init?.method).toBe("GET");
    expect(calls[0].init?.headers).toBeUndefined();
  });

  it("carries a signal made to abort after 500 ms", async () => {
    const made = new AbortController().signal;
    const timeout = vi.spyOn(AbortSignal, "timeout").mockReturnValue(made);
    await getLichessEval(BLACK);
    expect(timeout).toHaveBeenCalledWith(500);
    expect(calls[0].init?.signal).toBe(made);
  });

  it("does not cache", async () => {
    await getLichessEval(BLACK, 2);
    await getLichessEval(BLACK, 2);
    expect(calls).toHaveLength(2);
  });
});

describe("answers", () => {
  const three = body([
    { moves: "e7e5 g1f3", cp: 28 },
    { moves: "c7c5", cp: 30 },
    { moves: "e7e6", cp: 36 },
  ]);

  it("keeps the order for black and cuts to multiPv", async () => {
    answers[url(BLACK, 3)] = { body: three };
    answers[url(BLACK, 1)] = { body: three };
    const all = await getLichessEval(BLACK, 3);
    expect(all.lines.map((l) => l.cp)).toEqual([28, 30, 36]);
    expect(all.lines.map((l) => l.multiPv)).toEqual([1, 2, 3]);
    expect(all.lines.every((l) => l.depth === 30)).toBe(true);
    expect(all.bestMove).toBe("e7e5");
    const one = await getLichessEval(BLACK, 1);
    expect(one.lines).toHaveLength(1);
    expect(one.bestMove).toBe("e7e5");
  });

  it("orders white to move best first", async () => {
    answers[url(WHITE, 3)] = { body: three };
    const result = await getLichessEval(WHITE, 3);
    expect(result.lines.map((l) => l.cp)).toEqual([36, 30, 28]);
    expect(result.bestMove).toBe("e7e6");
  });

  it("keeps mates and leaves absent keys out", async () => {
    answers[url(WHITE, 2)] = {
      body: body([
        { moves: "a2a4", cp: 500 },
        { moves: "h5f7", mate: 1 },
      ]),
    };
    const result = await getLichessEval(WHITE, 2);
    expect(result.bestMove).toBe("h5f7");
    expect(result.lines[0].mate).toBe(1);
    expect("cp" in result.lines[0]).toBe(true);
    expect(JSON.parse(JSON.stringify(result.lines[0]))).not.toHaveProperty(
      "cp"
    );
  });

  it("rewrites king-takes-rook castling", async () => {
    answers[url(CASTLE, 1)] = { body: body([{ moves: "e1h1 e8a8", cp: 0 }]) };
    const result = await getLichessEval(CASTLE, 1);
    expect(result.lines[0].pv).toEqual(["e1g1", "e8c8"]);
  });

  it("returns the empty result silently for not found", async () => {
    answers[url(BLACK, 2)] = {
      status: 404,
      body: { error: "No cloud evaluation available for that position" },
    };
    expect(await getLichessEval(BLACK, 2)).toEqual({ bestMove: "", lines: [] });
    expect(console.error).not.toHaveBeenCalled();
  });

  it("logs another error text with the context", async () => {
    answers[url(BLACK, 3)] = {
      status: 429,
      body: { error: "Too many requests" },
    };
    expect(await getLichessEval(BLACK, 3)).toEqual({ bestMove: "", lines: [] });
    const [error, context] = vi.mocked(console.error).mock.calls[0];
    expect((error as Error).message).toBe("Too many requests");
    expect(context).toEqual({ fen: BLACK, multiPv: 3 });
  });

  it("logs a body with no list, and an empty list, as failures", async () => {
    expect(await getLichessEval(WHITE, 3)).toEqual({ bestMove: "", lines: [] });
    const [error, context] = vi.mocked(console.error).mock.calls[0];
    expect((error as Error).message).toBe(
      "Cannot read properties of undefined (reading 'map')"
    );
    expect(context).toEqual({ fen: WHITE, multiPv: 3 });
    answers[url(BLACK, 1)] = { body: body([]) };
    expect(await getLichessEval(BLACK)).toEqual({ bestMove: "", lines: [] });
    expect(console.error).toHaveBeenCalledTimes(2);
  });

  it("swallows timeouts and aborts silently, logs other errors once", async () => {
    for (const name of ["TimeoutError", "AbortError"]) {
      const error = new Error("x");
      error.name = name;
      answers[url(BLACK, 1)] = { fail: error };
      expect(await getLichessEval(BLACK)).toEqual({ bestMove: "", lines: [] });
    }
    expect(console.error).not.toHaveBeenCalled();
    const network = new TypeError("offline");
    answers[url(BLACK, 1)] = { fail: network };
    expect(await getLichessEval(BLACK)).toEqual({ bestMove: "", lines: [] });
    expect(console.error).toHaveBeenCalledTimes(1);
    expect(vi.mocked(console.error).mock.calls[0]).toEqual([network]);
  });
});
