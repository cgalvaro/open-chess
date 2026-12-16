// A UCI engine run in Web Workers (spec A06). One engine owns a pool of
// workers; every worker runs one job at a time (a group of commands and the
// lines up to the job's final answer), so no `position` or `go` ever reaches
// a worker while it searches.
import { assetPath } from "@/lib/assetPath";
import { getIsStalemate, getWhoIsCheckmated } from "@/lib/chess";
import { getLichessEval } from "@/lib/lichess";
import {
  computeAccuracy,
  computeEstimatedElo,
  getMovesClassification,
  getResultProperty,
  parseEvaluationResults,
} from "@/lib/review";
import type { EngineName } from "@/types/enums";
import type {
  EvaluateGameParams,
  EvaluatePositionWithUpdateParams,
  GameEval,
  PositionEval,
} from "@/types/eval";
import { getEngineEntry, UciEngineEntry } from "./registry";

export interface UciEngine {
  readonly name: EngineName;
  getIsReady(): boolean;
  evaluateGame(params: EvaluateGameParams): Promise<GameEval>;
  evaluatePositionWithUpdate(
    params: EvaluatePositionWithUpdateParams
  ): Promise<PositionEval>;
  getEngineNextMove(
    fen: string,
    elo: number,
    depth?: number,
    options?: { moveTimeMs?: number; moves?: string[] }
  ): Promise<string | undefined>;
  stopAllCurrentJobs(): Promise<void>;
  shutdown(): void;
}

// ---- constants (spec sections 7 and 13) -------------------------------------

export const DEFAULT_SEARCH_DEPTH = 16;
export const INITIAL_MULTI_PV = 3;
export const MIN_MULTI_PV = 2;
export const MAX_MULTI_PV = 6;
export const MIN_ELO = 1320;
export const MAX_ELO = 3190;
/** Minimum time between two partial updates of one live analysis. */
export const PARTIAL_UPDATE_INTERVAL_MS = 60;

const LIMIT_STRENGTH = "setoption name UCI_LimitStrength value true";

// ---- jobs -----------------------------------------------------------------

type JobKind = "startup" | "sync" | "search";

interface Job {
  kind: JobKind;
  commands: string[];
  /** The job ends on the first line starting with this word. */
  final: string;
  lines: string[];
  stopped: boolean;
  onLine?: (lines: string[]) => void;
  /** Resolves the job's promise once; later calls do nothing. */
  settle: (lines: string[]) => void;
  done: Promise<string[]>;
}

const createJob = (
  kind: JobKind,
  commands: string[],
  final: string,
  onLine?: (lines: string[]) => void
): Job => {
  let resolve: (lines: string[]) => void = () => undefined;
  const done = new Promise<string[]>((r) => {
    resolve = r;
  });
  let settled = false;
  return {
    kind,
    commands,
    final,
    lines: [],
    stopped: false,
    onLine,
    done,
    settle: (lines) => {
      if (settled) return;
      settled = true;
      resolve(lines);
    },
  };
};

const syncJob = (commands: string[]) =>
  createJob("sync", [...commands, "isready"], "readyok");

// ---- workers ----------------------------------------------------------------

interface WorkerHandle {
  worker: Worker;
  dead: boolean;
}

type SlotState = "starting" | "idle" | "busy" | "restarting" | "terminated";

/** One place in the pool. A crashed worker is replaced in the same place. */
interface Slot {
  state: SlotState;
  handle: WorkerHandle | null;
  current: Job | null;
  /** Per-worker jobs waiting for this place. */
  queue: Job[];
}

type EngineState = "starting" | "ready" | "reviewing" | "shutdown";

const terminalPosition = (fen: string): PositionEval | null => {
  const mated = getWhoIsCheckmated(fen);
  if (mated) {
    return {
      lines: [{ pv: [], depth: 0, multiPv: 1, mate: mated === "w" ? -1 : 1 }],
    };
  }
  if (getIsStalemate(fen)) {
    return { lines: [{ pv: [], depth: 0, multiPv: 1, cp: 0 }] };
  }
  return null;
};

const describeError = (event: unknown): string => {
  if (event && typeof event === "object" && "message" in event) {
    return String((event as { message: unknown }).message);
  }
  return "unknown error";
};

class WorkerPoolEngine implements UciEngine {
  readonly name: EngineName;
  private readonly entry: UciEngineEntry;
  private readonly url: string;
  private state: EngineState = "starting";
  private pool: Slot[] = [];
  /** Search jobs waiting for any idle worker, oldest first. */
  private shared: Job[] = [];
  /** Counts stops; a request started before the latest stop is overtaken. */
  private stopCount = 0;
  private multiPv = INITIAL_MULTI_PV;
  private elo: number | undefined = undefined;

  constructor(entry: UciEngineEntry) {
    this.entry = entry;
    this.name = entry.name;
    this.url = assetPath(entry.files[0]);
  }

  // ---- lifecycle ------------------------------------------------------------

  /** Starts the first worker; false when it could not start. */
  async start(): Promise<boolean> {
    const started = await this.addSlot();
    if (started && this.state === "starting") this.state = "ready";
    return started && this.state === "ready";
  }

  getIsReady(): boolean {
    return this.state === "ready";
  }

  shutdown(): void {
    if (this.state === "shutdown") return;
    this.state = "shutdown";
    this.stopCount++;
    for (const job of this.shared.splice(0)) job.settle([]);
    for (const slot of this.pool.splice(0)) this.closeSlot(slot);
  }

  // ---- public requests --------------------------------------------------------

  async stopAllCurrentJobs(): Promise<void> {
    if (this.state === "shutdown") return;
    await this.beginStop().done;
  }

  async evaluatePositionWithUpdate({
    fen,
    depth = DEFAULT_SEARCH_DEPTH,
    multiPv = this.multiPv,
    setPartialEval,
  }: EvaluatePositionWithUpdateParams): Promise<PositionEval> {
    this.assertReady();
    const cloud = getLichessEval(fen, multiPv).catch(
      (): PositionEval => ({ lines: [] })
    );

    const stop = this.beginStop();
    await stop.done;
    if (this.isOvertaken(stop.count)) return { lines: [] };

    await this.setMultiPv(multiPv);
    if (this.isOvertaken(stop.count)) return { lines: [] };

    const cloudEval = await cloud;
    if (this.isOvertaken(stop.count)) return { lines: [] };
    if (
      cloudEval.lines.length >= multiPv &&
      cloudEval.lines.length > 0 &&
      cloudEval.lines[0].depth >= depth
    ) {
      setPartialEval?.(cloudEval);
      return cloudEval;
    }

    let lastUpdate = -Infinity;
    const onLine = setPartialEval
      ? (lines: string[]) => {
          const now = performance.now();
          if (now - lastUpdate < PARTIAL_UPDATE_INTERVAL_MS) return;
          lastUpdate = now;
          setPartialEval(this.parse(lines, fen));
        }
      : undefined;
    const lines = await this.queueSearch(
      [`position fen ${fen}`, `go depth ${depth}`],
      onLine
    );
    return this.parse(lines, fen);
  }

  async getEngineNextMove(
    fen: string,
    elo: number,
    depth: number = DEFAULT_SEARCH_DEPTH,
    options: { moveTimeMs?: number; moves?: string[] } = {}
  ): Promise<string | undefined> {
    this.assertReady();
    const stop = this.beginStop();
    await stop.done;
    await this.setElo(elo);
    if (this.isOvertaken(stop.count)) {
      throw new Error("Engine request was stopped");
    }

    const { moveTimeMs, moves } = options;
    const position =
      Array.isArray(moves) && moves.length > 0
        ? `position fen ${fen} moves ${moves.join(" ")}`
        : `position fen ${fen}`;
    const go =
      moveTimeMs !== undefined && moveTimeMs !== 0
        ? `go movetime ${Math.max(1, Math.round(moveTimeMs))}`
        : `go depth ${depth}`;

    const lines = await this.queueSearch([position, go]);
    const bestLine = lines.find((line) => line.startsWith("bestmove"));
    const move =
      bestLine === undefined
        ? undefined
        : getResultProperty(bestLine, "bestmove");
    if (!move) throw new Error("No move found");
    return move === "(none)" ? undefined : move;
  }

  async evaluateGame({
    fens,
    uciMoves,
    depth = DEFAULT_SEARCH_DEPTH,
    multiPv = this.multiPv,
    setEvaluationProgress,
    playersRatings,
    workersNb = 1,
  }: EvaluateGameParams): Promise<GameEval> {
    this.assertReady();
    this.state = "reviewing";
    try {
      setEvaluationProgress?.(1);
      await this.setMultiPv(multiPv);
      this.assertNotShutDown();
      await this.queueOnEveryWorker(() => syncJob(["ucinewgame"]));
      this.assertNotShutDown();
      await this.resize(workersNb);
      this.assertNotShutDown();

      const total = fens.length;
      let finished = 0;
      const positionDone = () => {
        finished++;
        setEvaluationProgress?.(99 - 99 * Math.exp((-4 * finished) / total));
      };
      const positions = await Promise.all(
        fens.map(async (fen): Promise<PositionEval> => {
          const terminal = terminalPosition(fen);
          if (terminal) {
            positionDone();
            return terminal;
          }
          const lines = await this.queueSearch([
            `position fen ${fen}`,
            `go depth ${depth}`,
          ]);
          positionDone();
          return this.parse(lines, fen);
        })
      );
      this.assertNotShutDown();
      this.finishReview();

      const estimatedElo = computeEstimatedElo(
        positions,
        playersRatings?.white,
        playersRatings?.black
      );
      const accuracy = computeAccuracy(positions);
      const classified = getMovesClassification(positions, uciMoves, fens);
      return {
        positions: classified,
        estimatedElo,
        accuracy,
        settings: {
          engine: this.name,
          date: new Date().toISOString(),
          depth,
          multiPv,
        },
      };
    } finally {
      // Any failure (validation, a stop, the classification) leaves the
      // engine ready again; a shutdown leaves it shut down (decision Q3).
      if (this.state === "reviewing") this.finishReview();
    }
  }

  // ---- state helpers ----------------------------------------------------------

  private notReadyError(): Error {
    return new Error(`${this.name} is not ready`);
  }

  private assertReady(): void {
    if (this.state !== "ready") throw this.notReadyError();
  }

  private assertNotShutDown(): void {
    if (this.state === "shutdown") throw this.notReadyError();
  }

  private finishReview(): void {
    if (this.state !== "reviewing") return;
    this.shrinkTo(1);
    this.state = "ready";
  }

  private isOvertaken(stopNumber: number): boolean {
    return this.stopCount !== stopNumber;
  }

  private parse(lines: string[], fen: string): PositionEval {
    const result = parseEvaluationResults(lines, fen);
    const scale = this.entry.cpScale;
    if (scale === 1) return result;
    return {
      ...result,
      lines: result.lines.map((line) =>
        line.cp === undefined
          ? line
          : { ...line, cp: Math.round(line.cp * scale) }
      ),
    };
  }

  // ---- stop and options -------------------------------------------------------

  /** R4: overtake, drop queued searches, stop running ones, sync every worker. */
  private beginStop(): { count: number; done: Promise<void> } {
    const count = ++this.stopCount;
    for (const job of this.shared.splice(0)) job.settle([]);
    for (const slot of this.pool) {
      const job = slot.current;
      if (!job || job.kind === "startup" || job.stopped) continue;
      job.stopped = true;
      if (job.kind === "search") this.post(slot, "stop");
    }
    return { count, done: this.queueOnEveryWorker(() => syncJob([])) };
  }

  private async setMultiPv(value: number): Promise<void> {
    if (value === this.multiPv) return;
    if (!(value >= MIN_MULTI_PV && value <= MAX_MULTI_PV)) {
      throw new Error(`Invalid MultiPV value : ${value}`);
    }
    this.multiPv = value;
    await this.queueOnEveryWorker(() =>
      syncJob([`setoption name MultiPV value ${value}`])
    );
  }

  private async setElo(value: number): Promise<void> {
    if (value === this.elo) return;
    if (!(value >= MIN_ELO && value <= MAX_ELO)) {
      throw new Error(`Invalid Elo value : ${value}`);
    }
    this.elo = value;
    await this.queueOnEveryWorker(() =>
      syncJob([LIMIT_STRENGTH, `setoption name UCI_Elo value ${value}`])
    );
  }

  // ---- queues -----------------------------------------------------------------

  private queueSearch(
    commands: string[],
    onLine?: (lines: string[]) => void
  ): Promise<string[]> {
    const job = createJob("search", commands, "bestmove", onLine);
    if (this.state === "shutdown") {
      job.settle([]);
      return job.done;
    }
    this.shared.push(job);
    for (const slot of this.pool) this.dispatch(slot);
    return job.done;
  }

  private async queueOnEveryWorker(make: () => Job): Promise<void> {
    const jobs: Job[] = [];
    for (const slot of this.pool) {
      const job = make();
      jobs.push(job);
      slot.queue.push(job);
      this.dispatch(slot);
    }
    await Promise.all(jobs.map((job) => job.done));
  }

  /** R3: an idle worker takes its own oldest job, then the oldest search. */
  private dispatch(slot: Slot): void {
    if (slot.state !== "idle" || slot.current) return;
    const job = slot.queue.shift() ?? this.shared.shift();
    if (!job) return;
    slot.state = "busy";
    this.send(slot, job);
  }

  private send(slot: Slot, job: Job): void {
    slot.current = job;
    for (const command of job.commands) this.post(slot, command);
  }

  private post(slot: Slot, command: string): void {
    const handle = slot.handle;
    if (!handle || handle.dead) return;
    handle.worker.postMessage(command);
  }

  // ---- worker messages ---------------------------------------------------------

  private receive(slot: Slot, handle: WorkerHandle, line: string): void {
    if (slot.handle !== handle || handle.dead) return;
    const job = slot.current;
    if (!job) return;
    job.lines.push(line);
    if (!job.stopped) job.onLine?.(job.lines);
    if (!line.startsWith(job.final)) return;
    slot.current = null;
    job.settle(job.stopped ? [] : job.lines);
    if (slot.state === "busy") {
      slot.state = "idle";
      this.dispatch(slot);
    }
  }

  private fail(slot: Slot, handle: WorkerHandle, event: unknown): void {
    (event as { preventDefault?: () => void } | null)?.preventDefault?.();
    if (slot.handle !== handle || handle.dead) return;
    console.error(
      `${this.name}: engine worker failed (${describeError(event)})`
    );

    if (slot.state === "starting" || slot.state === "restarting") {
      // Failed during its own start-up: the start-up gives up.
      this.kill(handle);
      const job = slot.current;
      slot.current = null;
      job?.settle([]);
      return;
    }

    this.kill(handle);
    slot.state = "restarting";
    const running = slot.current;
    slot.current = null;
    running?.settle([]);
    for (const job of slot.queue.splice(0)) job.settle([]);
    void this.restart(slot);
  }

  // ---- pool -------------------------------------------------------------------

  private attach(slot: Slot): WorkerHandle {
    const worker = new window.Worker(this.url);
    const handle: WorkerHandle = { worker, dead: false };
    worker.onmessage = (event: MessageEvent) =>
      this.receive(slot, handle, String(event.data));
    worker.onerror = (event: ErrorEvent) => this.fail(slot, handle, event);
    slot.handle = handle;
    return handle;
  }

  private kill(handle: WorkerHandle | null): void {
    if (!handle || handle.dead) return;
    handle.dead = true;
    try {
      handle.worker.postMessage("quit");
    } catch {
      // The worker may already be gone.
    }
    handle.worker.terminate();
  }

  /** Terminates a place: its worker and every job it holds. */
  private closeSlot(slot: Slot): void {
    slot.state = "terminated";
    this.kill(slot.handle);
    const job = slot.current;
    slot.current = null;
    job?.settle([]);
    for (const queued of slot.queue.splice(0)) queued.settle([]);
  }

  private removeSlot(slot: Slot): void {
    const at = this.pool.indexOf(slot);
    if (at !== -1) this.pool.splice(at, 1);
    this.closeSlot(slot);
    if (this.pool.length === 0 && this.state !== "shutdown") this.shutdown();
  }

  private isLive(slot: Slot, handle: WorkerHandle): boolean {
    return (
      this.state !== "shutdown" &&
      this.pool.includes(slot) &&
      slot.handle === handle &&
      !handle.dead
    );
  }

  /** Section 6: the start-up sequence of a new worker. */
  private async startUp(slot: Slot, handle: WorkerHandle): Promise<boolean> {
    const step = async (commands: string[], final: string) => {
      if (!this.isLive(slot, handle)) return false;
      const job = createJob("startup", commands, final);
      this.send(slot, job);
      await job.done;
      return this.isLive(slot, handle);
    };
    if (!(await step(["uci"], "uciok"))) return false;
    if (
      !(await step(
        [`setoption name MultiPV value ${this.multiPv}`, "isready"],
        "readyok"
      ))
    ) {
      return false;
    }
    if (
      this.entry.options.length > 0 &&
      !(await step([...this.entry.options, "isready"], "readyok"))
    ) {
      return false;
    }
    if (
      this.elo !== undefined &&
      !(await step(
        [LIMIT_STRENGTH, `setoption name UCI_Elo value ${this.elo}`, "isready"],
        "readyok"
      ))
    ) {
      return false;
    }
    return step(["ucinewgame", "isready"], "readyok");
  }

  /** Adds a worker at the end of the pool; resolves once it is idle. */
  private async addSlot(): Promise<boolean> {
    if (this.state === "shutdown") return false;
    const slot: Slot = {
      state: "starting",
      handle: null,
      current: null,
      queue: [],
    };
    this.pool.push(slot);
    const handle = this.attach(slot);
    const started = await this.startUp(slot, handle);
    if (!started || !this.isLive(slot, handle)) {
      if (this.pool.includes(slot)) this.removeSlot(slot);
      else this.kill(handle);
      return false;
    }
    slot.state = "idle";
    this.dispatch(slot);
    return true;
  }

  /** Section 9.7: a new worker in the crashed worker's place. */
  private async restart(slot: Slot): Promise<void> {
    if (this.state === "shutdown" || !this.pool.includes(slot)) return;
    const handle = this.attach(slot);
    const started = await this.startUp(slot, handle);
    if (!started || !this.isLive(slot, handle)) {
      if (this.pool.includes(slot)) this.removeSlot(slot);
      else this.kill(handle);
      return;
    }
    slot.state = "idle";
    this.dispatch(slot);
  }

  private async resize(count: number): Promise<void> {
    if (!(count >= 1)) {
      throw new Error(
        `Number of workers must be greater than 0, got ${count} instead`
      );
    }
    this.shrinkTo(count);
    const missing = Math.ceil(count) - this.pool.length;
    if (missing <= 0) return;
    await Promise.all(Array.from({ length: missing }, () => this.addSlot()));
  }

  /** Quits and terminates the workers beyond `count`, from the end. */
  private shrinkTo(count: number): void {
    while (this.pool.length > count) {
      const slot = this.pool.pop();
      if (slot) this.closeSlot(slot);
    }
  }
}

/** Starts the engine's first worker and resolves once it is ready. */
export const createEngine = async (name: EngineName): Promise<UciEngine> => {
  const entry = getEngineEntry(name);
  if (!entry.isSupported()) {
    throw new Error(`${entry.label.small} is not supported`);
  }
  const engine = new WorkerPoolEngine(entry);
  if (!(await engine.start())) {
    engine.shutdown();
    throw new Error(`${entry.label.small} could not start`);
  }
  return engine;
};
