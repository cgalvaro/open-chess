// Minimal native UCI engine driver for Node scripts (Stockfish).
import { spawn, ChildProcessWithoutNullStreams } from "node:child_process";
import { createInterface } from "node:readline";

export interface UciScore {
  cp?: number;
  mate?: number;
}

export class UciProcess {
  private proc: ChildProcessWithoutNullStreams;
  private waiters: {
    test: (line: string) => boolean;
    lines: string[];
    resolve: (l: string[]) => void;
    reject: (e: Error) => void;
  }[] = [];
  /** Last position sent, for error messages. */
  private lastPosition = "";

  constructor(path: string) {
    this.proc = spawn(path, [], { stdio: "pipe" });
    // A crashed engine must fail loudly, not leave a promise pending forever.
    this.proc.on("exit", (code, signal) => {
      const error = new Error(
        `Engine exited (${code ?? signal}) after: ${this.lastPosition}`
      );
      for (const w of this.waiters.splice(0)) w.reject(error);
    });
    const rl = createInterface({ input: this.proc.stdout });
    rl.on("line", (line) => {
      const w = this.waiters[0];
      if (!w) return;
      w.lines.push(line);
      if (w.test(line)) {
        this.waiters.shift();
        w.resolve(w.lines);
      }
    });
  }

  send(command: string): void {
    this.proc.stdin.write(`${command}\n`);
  }

  until(prefix: string, commands: string[]): Promise<string[]> {
    return new Promise((resolve, reject) => {
      this.waiters.push({
        test: (l) => l.startsWith(prefix),
        lines: [],
        resolve,
        reject,
      });
      for (const c of commands) this.send(c);
    });
  }

  async init(options: Record<string, string> = {}): Promise<void> {
    await this.until("uciok", ["uci"]);
    for (const [name, value] of Object.entries(options)) {
      this.send(`setoption name ${name} value ${value}`);
    }
    await this.until("readyok", ["isready"]);
  }

  async newGame(): Promise<void> {
    await this.until("readyok", ["ucinewgame", "isready"]);
  }

  /** Searches a position; returns the best move and the score for the side to move. */
  async go(
    position: string,
    go: string
  ): Promise<{ bestmove: string; score: UciScore }> {
    this.lastPosition = position;
    const lines = await this.until("bestmove", [
      `position ${position}`,
      `go ${go}`,
    ]);
    let score: UciScore = {};
    for (const line of lines) {
      const m = / score (cp|mate) (-?\d+)/.exec(line);
      if (m && !line.includes(" lowerbound") && !line.includes(" upperbound")) {
        score = m[1] === "cp" ? { cp: Number(m[2]) } : { mate: Number(m[2]) };
      }
    }
    const best = lines[lines.length - 1].split(/\s+/)[1];
    return { bestmove: best, score };
  }

  close(): void {
    this.send("quit");
    this.proc.stdin.end();
  }
}

/** Score in centipawns with mates mapped to +-10000 minus distance. */
export const scoreToCp = (s: UciScore): number =>
  s.mate !== undefined
    ? s.mate > 0
      ? 10000 - s.mate
      : s.mate < 0
        ? -10000 - s.mate
        : -10000
    : (s.cp ?? 0);

/** Lichess winning chances in [-1, 1] for a centipawn score. */
export const winningChances = (cp: number): number =>
  2 / (1 + Math.exp(-0.00368208 * Math.max(-1000, Math.min(1000, cp)))) - 1;
