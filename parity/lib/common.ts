// Shared helpers of the parity harness: fixture loading, deterministic JSON,
// a fixed clock and a fake `window.Worker`. Used by the record script, the old
// and new adapters and the parity tests. Node only.
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

export const ROOT = join(__dirname, "..", "..");
export const FIXTURES = join(ROOT, "parity", "fixtures");
export const GOLDEN = join(ROOT, "parity", "golden");

export const readJson = <T>(path: string): T =>
  JSON.parse(readFileSync(path, "utf8")) as T;

export const sha256 = (text: string | Buffer): string =>
  createHash("sha256").update(text).digest("hex");

// ---- deterministic JSON ---------------------------------------------------

const isPrimitive = (v: unknown) =>
  v === null || ["string", "number", "boolean"].includes(typeof v);

/**
 * JSON with sorted keys, one element per line for arrays of objects and
 * inline arrays of primitives, so goldens are stable and diff-able. `undefined`
 * fields are dropped like JSON.stringify does. NaN and infinities are written
 * as strings so that nothing is lost silently.
 */
export const stableStringify = (value: unknown, indent = 0): string => {
  const pad = " ".repeat(indent);
  const pad1 = " ".repeat(indent + 1);
  const leaf = (v: unknown): string | undefined => {
    if (typeof v === "number" && !Number.isFinite(v)) return JSON.stringify(String(v));
    if (isPrimitive(v)) return JSON.stringify(v);
    return undefined;
  };
  const l = leaf(value);
  if (l !== undefined) return l;
  if (value === undefined) return "null";
  if (Array.isArray(value)) {
    if (value.length === 0) return "[]";
    if (value.every(isPrimitive)) {
      return "[" + value.map((v) => leaf(v)).join(",") + "]";
    }
    const inline = JSON.stringify(sortKeys(value));
    if (inline.length <= 100) return inline;
    return (
      "[\n" +
      value.map((v) => pad1 + stableStringify(v, indent + 1)).join(",\n") +
      "\n" + pad + "]"
    );
  }
  const obj = value as Record<string, unknown>;
  const keys = Object.keys(obj).filter((k) => obj[k] !== undefined).sort();
  if (keys.length === 0) return "{}";
  const inline = JSON.stringify(sortKeys(value));
  if (inline.length <= 100) return inline;
  return (
    "{\n" +
    keys.map((k) => `${pad1}${JSON.stringify(k)}: ${stableStringify(obj[k], indent + 1)}`).join(",\n") +
    "\n" + pad + "}"
  );
};

const sortKeys = (v: unknown): unknown => {
  if (Array.isArray(v)) return v.map(sortKeys);
  if (v && typeof v === "object") {
    const o = v as Record<string, unknown>;
    return Object.fromEntries(
      Object.keys(o).filter((k) => o[k] !== undefined).sort().map((k) => [k, sortKeys(o[k])])
    );
  }
  if (typeof v === "number" && !Number.isFinite(v)) return String(v);
  return v;
};

/** Plain JSON view of a value (what the comparison sees). */
export const jsonView = <T>(value: T): unknown => JSON.parse(stableStringify(value));

// ---- fixtures ---------------------------------------------------------------

export interface FxGame {
  id: string;
  source: "tree-fixture" | "chesscom-fixture" | "chesscom-style" | "daro";
  label: string;
  /** The PGN as it would be loaded (variations and comments included). */
  pgn: string;
  /** Main line as UCI moves. */
  uci: string[];
  /** n + 1 FENs: before every move, then after the last one. */
  fens: string[];
}

export interface FxPosition {
  fen: string;
  src: string;
  /** Edge positions only: UCI moves to play from `fen` (repetition cases). */
  moves?: string[];
}

export const loadGames = (): FxGame[] =>
  readJson<{ games: FxGame[] }>(join(FIXTURES, "games.json")).games;

export const loadPositions = (): FxPosition[] =>
  readJson<{ positions: FxPosition[] }>(join(FIXTURES, "positions.json")).positions;

export interface FxEvalPosition {
  fen: string;
  /** null: checkmate or stalemate, which the engine wrapper never searches. */
  bestmove: string | null;
  /** The deepest `info` line per multipv, as the engine printed it. */
  info: string[];
}

export const loadEvals = (gameId: string): FxEvalPosition[] =>
  readJson<{ positions: FxEvalPosition[] }>(join(FIXTURES, "evals", `${gameId}.json`)).positions;

/** Raw engine lines of one recorded position, in the order the engine sends. */
export const rawLines = (p: FxEvalPosition): string[] =>
  p.bestmove === null ? [] : [...p.info, `bestmove ${p.bestmove}`];

export const evalsExist = (gameId: string): boolean =>
  existsSync(join(FIXTURES, "evals", `${gameId}.json`));

// ---- environment ----------------------------------------------------------

export const gitHead = (): string => {
  try {
    return execFileSync("git", ["rev-parse", "--short", "HEAD"], { cwd: ROOT, encoding: "utf8" }).trim();
  } catch {
    return "unknown";
  }
};

/** mulberry32: small seeded generator for fixtures and sampling. */
export const mulberry32 = (seed: number) => {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

/**
 * Freezes the clock: `Date.now()` and `new Date()` return `start` plus
 * `stepMs` per call. Returns a function that restores the real Date.
 */
export const installClock = (startIso: string, stepMs = 1): (() => void) => {
  const RealDate = Date;
  let now = RealDate.parse(startIso);
  class FakeDate extends RealDate {
    constructor(...args: unknown[]) {
      if (args.length === 0) {
        super(now);
        now += stepMs;
      } else {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        super(...(args as [any]));
      }
    }
    static now() {
      const v = now;
      now += stepMs;
      return v;
    }
  }
  globalThis.Date = FakeDate as unknown as DateConstructor;
  return () => {
    globalThis.Date = RealDate;
  };
};

/** Replays a recorded evaluation for `position fen X` + `go depth N`. */
export type ReplayFn = (fen: string) => string[] | undefined;

export interface FakeWorkerLog {
  /** One entry per created worker: the commands it received, in order. */
  workers: string[][];
  created: string[];
}

/** Drives the fake workers from an adapter: held searches and crashes. */
export interface FakeWorkerControl {
  /**
   * While true, a "go" is not answered until "stop" arrives (then the
   * recorded lines and the bestmove are sent), like a long search.
   */
  hold: boolean;
  /** Number of searches waiting for a "stop". */
  held: () => number;
  /** Makes worker i fail like a WASM trap: an error event, then silence. */
  crash: (i: number) => void;
}

/**
 * Installs a fake `window` with a `Worker` class that speaks UCI by replaying
 * recorded engine output, and records every command. The current engine
 * wrapper reaches the worker only through `new window.Worker(url)`.
 */
export const installFakeWindow = (
  replay: ReplayFn,
  extra: { hardwareConcurrency?: number; deviceMemory?: number; userAgent?: string } = {}
): { log: FakeWorkerLog; control: FakeWorkerControl; restore: () => void } => {
  const log: FakeWorkerLog = { workers: [], created: [] };
  const instances: FakeWorker[] = [];
  const control: FakeWorkerControl = {
    hold: false,
    held: () => instances.filter((w) => w.waiting).length,
    crash: (i) => instances[i]?.fail(),
  };
  const g = globalThis as unknown as Record<string, unknown>;
  const had = { window: "window" in g };
  const prev = { window: g.window };
  const navDescriptor = Object.getOwnPropertyDescriptor(globalThis, "navigator");

  class FakeWorker {
    onmessage: ((e: { data: string }) => void) | null = null;
    onerror: ((e: unknown) => void) | null = null;
    private commands: string[];
    private fen = "";
    private dead = false;
    waiting = false;
    constructor(url: string) {
      this.commands = [];
      log.workers.push(this.commands);
      log.created.push(String(url));
      instances.push(this);
    }
    fail() {
      queueMicrotask(() => {
        if (this.dead) return;
        this.dead = true;
        this.onerror?.({ type: "error", message: "RuntimeError: unreachable", preventDefault: () => undefined });
      });
    }
    private emit(lines: string[]) {
      queueMicrotask(() => {
        for (const line of lines) if (!this.dead) this.onmessage?.({ data: line });
      });
    }
    postMessage(command: string) {
      this.commands.push(command);
      if (command === "uci") this.emit(["uciok"]);
      else if (command === "isready") this.emit(["readyok"]);
      else if (command.startsWith("position fen ")) this.fen = command.slice(13).split(" moves ")[0];
      else if (command.startsWith("go")) {
        if (control.hold) this.waiting = true;
        else this.emit(replay(this.fen) ?? [`bestmove (none)`]);
      } else if (command === "stop" && this.waiting) {
        this.waiting = false;
        this.emit(replay(this.fen) ?? [`bestmove (none)`]);
      }
    }
    terminate() {
      this.dead = true;
    }
  }

  g.window = {
    Worker: FakeWorker,
    location: { hostname: "parity.invalid", href: "http://parity.invalid/", pathname: "/" },
  };
  Object.defineProperty(globalThis, "navigator", {
    configurable: true,
    writable: true,
    value: {
      hardwareConcurrency: extra.hardwareConcurrency ?? 8,
      deviceMemory: extra.deviceMemory,
      userAgent: extra.userAgent ?? "parity",
    },
  });
  return {
    log,
    control,
    restore: () => {
      if (had.window) g.window = prev.window;
      else delete g.window;
      if (navDescriptor) Object.defineProperty(globalThis, "navigator", navDescriptor);
      else delete g.navigator;
    },
  };
};

/** sha256 of the concatenated contents of source files (golden provenance). */
export const sourceHash = (paths: string[]): string =>
  sha256(
    paths
      .filter((p) => existsSync(join(ROOT, p)))
      .sort()
      .map((p) => `${p}\n${sha256(readFileSync(join(ROOT, p)))}\n`)
      .join("")
  );
