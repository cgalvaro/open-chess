// In-memory stand-in for a GitHub folder, used by the sync engine tests.
import { hashString } from "./encoding";
import { SyncError, SyncRemote } from "./remote";

export interface FakeRepo {
  files: Map<string, { content: string; sha: string }>;
  commits: number;
}

export const createFakeRepo = (): FakeRepo => ({
  files: new Map(),
  commits: 0,
});

export interface FakeRemoteHooks {
  /** Called before a write; throw to simulate a failure. */
  beforeWrite?: (path: string, sha: string | null) => void;
  /** Called before a read. */
  beforeRead?: (path: string) => void;
}

let shaCounter = 0;

export class FakeRemote implements SyncRemote {
  reads = 0;
  writes = 0;
  lists = 0;

  constructor(
    readonly repo: FakeRepo,
    public hooks: FakeRemoteHooks = {}
  ) {}

  async list() {
    this.lists++;
    return new Map([...this.repo.files].map(([p, f]) => [p, f.sha]));
  }

  async read(path: string) {
    this.reads++;
    this.hooks.beforeRead?.(path);
    const f = this.repo.files.get(path);
    return f ? { ...f } : null;
  }

  async write(path: string, content: string, sha: string | null) {
    this.writes++;
    this.hooks.beforeWrite?.(path, sha);
    const existing = this.repo.files.get(path);
    if ((existing?.sha ?? null) !== sha) {
      throw new SyncError("conflict", `sha mismatch for ${path}`, 409);
    }
    const newSha = `${hashString(content)}-${++shaCounter}`;
    this.repo.files.set(path, { content, sha: newSha });
    this.repo.commits++;
    return newSha;
  }

  /** Simulates another device writing directly to the repo. */
  forceWrite(path: string, content: string) {
    const newSha = `${hashString(content)}-${++shaCounter}`;
    this.repo.files.set(path, { content, sha: newSha });
    this.repo.commits++;
  }
}
