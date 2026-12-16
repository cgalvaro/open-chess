// Test helper: a fake engine worker installed as `window.Worker`. It answers
// `uci` and `isready` on its own, answers a search from a script, can hold a
// search until `stop` (or until the test answers it), can crash, and flags
// every command that reaches it while it still owes an answer (other than
// `stop` and `quit`), and every command sent after it was terminated.

export interface FakeSearchRequest {
  fen: string;
  moves: string[];
  go: string;
}

export interface FakeEngineOptions {
  /** Lines answered to a search, ending with `bestmove`. */
  search?: (request: FakeSearchRequest) => string[];
  /** Workers for which `uci` is not answered until the test calls `answerUci`. */
  manualUci?: (index: number) => boolean;
  /** Workers that fail (error event) as soon as they receive `uci`. */
  failOnUci?: (index: number) => boolean;
}

export interface FakeEngineWorker {
  index: number;
  url: string;
  commands: string[];
  terminated: boolean;
  /** A search is waiting for `stop` or for `answerSearch`. */
  held: boolean;
  /** Last error event delivered, with its preventDefault spy count. */
  preventDefaultCalls: number;
  crash(): void;
  answerUci(): void;
  /** Sends some lines of the running search (and keeps it running unless one is `bestmove`). */
  sendLines(lines: string[]): void;
}

export interface FakeEngineEnv {
  workers: FakeEngineWorker[];
  /** While true, a search is held until `stop`. */
  hold: boolean;
  violations: string[];
  /** Commands of worker i received after `from` (default all). */
  sent(index: number, from?: number): string[];
  restore(): void;
}

const defaultSearch = ({ fen }: FakeSearchRequest): string[] => {
  const move = fen.split(" ")[1] === "b" ? "e7e5" : "e2e4";
  return [
    `info depth 10 seldepth 12 multipv 1 score cp 30 nodes 1000 pv ${move}`,
    `bestmove ${move}`,
  ];
};

export const installFakeEngine = (
  options: FakeEngineOptions = {}
): FakeEngineEnv => {
  const search = options.search ?? defaultSearch;
  const env: FakeEngineEnv = {
    workers: [],
    hold: false,
    violations: [],
    sent: (index, from = 0) => env.workers[index]?.commands.slice(from) ?? [],
    restore: () => undefined,
  };

  class FakeWorker implements FakeEngineWorker {
    index: number;
    url: string;
    commands: string[] = [];
    terminated = false;
    held = false;
    preventDefaultCalls = 0;
    onmessage: ((event: { data: string }) => void) | null = null;
    onerror: ((event: unknown) => void) | null = null;
    /** The answer this worker owes: uciok, readyok or bestmove. */
    private owed: string | null = null;
    private dead = false;
    private request: FakeSearchRequest = { fen: "", moves: [], go: "" };

    constructor(url: string | URL) {
      this.url = String(url);
      this.index = env.workers.length;
      env.workers.push(this);
    }

    postMessage(command: string) {
      this.commands.push(command);
      if (this.terminated) {
        env.violations.push(
          `worker ${this.index}: "${command}" after terminate`
        );
        return;
      }
      if (this.owed && command !== "stop" && command !== "quit") {
        env.violations.push(
          `worker ${this.index}: "${command}" while waiting for ${this.owed}`
        );
      }
      if (command === "uci") {
        this.owed = "uciok";
        if (options.failOnUci?.(this.index)) this.crash();
        else if (!options.manualUci?.(this.index)) this.answerUci();
      } else if (command === "isready") {
        this.owed = "readyok";
        this.emit(["readyok"]);
      } else if (command.startsWith("position fen ")) {
        const [fen, moves] = command
          .slice("position fen ".length)
          .split(" moves ");
        this.request = { fen, moves: moves ? moves.split(" ") : [], go: "" };
      } else if (command.startsWith("go")) {
        this.owed = "bestmove";
        this.request = { ...this.request, go: command };
        if (env.hold) this.held = true;
        else this.emit(search(this.request));
      } else if (command === "stop" && this.held) {
        this.held = false;
        this.emit(search(this.request));
      }
    }

    terminate() {
      this.terminated = true;
    }

    answerUci() {
      this.emit(["id name Fake engine", "uciok"]);
    }

    sendLines(lines: string[]) {
      if (lines.some((line) => line.startsWith("bestmove"))) this.held = false;
      this.emit(lines);
    }

    crash() {
      queueMicrotask(() => {
        if (this.dead) return;
        this.dead = true;
        this.held = false;
        this.onerror?.({
          type: "error",
          message: "RuntimeError: unreachable",
          preventDefault: () => {
            this.preventDefaultCalls++;
          },
        });
      });
    }

    private emit(lines: string[]) {
      queueMicrotask(() => {
        for (const line of lines) {
          if (this.dead || this.terminated) return;
          if (this.owed && line.startsWith(this.owed)) this.owed = null;
          this.onmessage?.({ data: line });
        }
      });
    }
  }

  const g = globalThis as unknown as { window?: Record<string, unknown> };
  if (g.window) {
    const target = g.window;
    const had = "Worker" in target;
    const previous = target.Worker;
    target.Worker = FakeWorker;
    env.restore = () => {
      if (had) target.Worker = previous;
      else delete target.Worker;
    };
  } else {
    g.window = { Worker: FakeWorker };
    env.restore = () => {
      delete g.window;
    };
  }
  return env;
};

/** Lets queued microtasks and one macrotask run. */
export const flush = () =>
  new Promise<void>((resolve) => setTimeout(resolve, 0));

export const waitUntil = async (check: () => boolean, what = "condition") => {
  for (let i = 0; i < 500; i++) {
    if (check()) return;
    await flush();
  }
  throw new Error(`timed out waiting for ${what}`);
};
