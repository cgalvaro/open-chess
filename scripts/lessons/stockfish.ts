// Minimal UCI client for a native Stockfish binary, used by the lesson
// verifier. Scores are always returned from the side to move's point of view.
import { spawn, ChildProcessWithoutNullStreams } from "node:child_process";

export const MATE_SCORE = 100000;

export interface PvLine {
  multipv: number;
  depth: number;
  /** Centipawns for the side to move; mates are +-(MATE_SCORE - plies). */
  cp: number;
  mate?: number;
  pv: string[];
}

export interface SearchResult {
  bestmove: string;
  lines: PvLine[];
}

export const scoreToCp = (kind: string, value: number): number => {
  if (kind === "cp") return value;
  // mate in N moves: positive means the side to move mates.
  return value > 0 ? MATE_SCORE - value : -MATE_SCORE - value;
};

export const formatCp = (cp: number): string => {
  if (Math.abs(cp) > MATE_SCORE / 2) {
    const n = MATE_SCORE - Math.abs(cp);
    if (n === 0) return cp > 0 ? "mate given" : "checkmated";
    return `${cp > 0 ? "" : "-"}#${n}`;
  }
  return `${cp >= 0 ? "+" : ""}${(cp / 100).toFixed(2)}`;
};

export class Stockfish {
  private proc: ChildProcessWithoutNullStreams;
  private buffer = "";
  private waiters: {
    test: (line: string) => boolean;
    resolve: (l: string) => void;
  }[] = [];
  private listeners: ((line: string) => void)[] = [];

  constructor(path: string) {
    this.proc = spawn(path, [], { stdio: ["pipe", "pipe", "pipe"] });
    this.proc.stdout.setEncoding("utf8");
    this.proc.stdout.on("data", (chunk: string) => {
      this.buffer += chunk;
      let nl = this.buffer.indexOf("\n");
      while (nl >= 0) {
        const line = this.buffer.slice(0, nl).trim();
        this.buffer = this.buffer.slice(nl + 1);
        this.onLine(line);
        nl = this.buffer.indexOf("\n");
      }
    });
  }

  private onLine(line: string) {
    for (const l of this.listeners) l(line);
    const i = this.waiters.findIndex((w) => w.test(line));
    if (i >= 0) {
      const [w] = this.waiters.splice(i, 1);
      w.resolve(line);
    }
  }

  private send(cmd: string) {
    this.proc.stdin.write(`${cmd}\n`);
  }

  private waitFor(test: (line: string) => boolean): Promise<string> {
    return new Promise((resolve) => this.waiters.push({ test, resolve }));
  }

  async init(options: Record<string, string | number> = {}) {
    this.send("uci");
    await this.waitFor((l) => l === "uciok");
    for (const [name, value] of Object.entries(options)) {
      this.send(`setoption name ${name} value ${value}`);
    }
    await this.ready();
  }

  async ready() {
    this.send("isready");
    await this.waitFor((l) => l === "readyok");
  }

  async newGame() {
    this.send("ucinewgame");
    await this.ready();
  }

  /**
   * Searches `fen` to `depth`. With `searchmoves`, only those moves are
   * considered. Returns the final line for every MultiPV index.
   */
  async search(
    fen: string,
    depth: number,
    opts: { multiPv?: number; searchmoves?: string[] } = {}
  ): Promise<SearchResult> {
    const multiPv = opts.multiPv ?? 1;
    this.send(`setoption name MultiPV value ${multiPv}`);
    await this.ready();
    const lines = new Map<number, PvLine>();
    const listener = (line: string) => {
      if (!line.startsWith("info ") || !line.includes(" pv ")) return;
      if (
        line.includes(" bound ") ||
        line.includes("lowerbound") ||
        line.includes("upperbound")
      ) {
        return;
      }
      const t = line.split(" ");
      const get = (k: string) => t[t.indexOf(k) + 1];
      const d = Number(get("depth"));
      const mpv = t.includes("multipv") ? Number(get("multipv")) : 1;
      const si = t.indexOf("score");
      const kind = t[si + 1];
      const value = Number(t[si + 2]);
      const pv = t.slice(t.indexOf("pv") + 1);
      lines.set(mpv, {
        multipv: mpv,
        depth: d,
        cp: scoreToCp(kind, value),
        ...(kind === "mate" ? { mate: value } : {}),
        pv,
      });
    };
    this.listeners.push(listener);
    this.send(`position fen ${fen}`);
    const sm = opts.searchmoves?.length
      ? ` searchmoves ${opts.searchmoves.join(" ")}`
      : "";
    this.send(`go depth ${depth}${sm}`);
    const done = await this.waitFor((l) => l.startsWith("bestmove"));
    this.listeners = this.listeners.filter((l) => l !== listener);
    const bestmove = done.split(" ")[1];
    return {
      bestmove,
      lines: [...lines.values()].sort((a, b) => a.multipv - b.multipv),
    };
  }

  quit() {
    this.send("quit");
    this.proc.stdin.end();
  }
}
