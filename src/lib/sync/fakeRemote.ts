// In-memory stand-in for a GitHub folder, used by the sync engine tests.
import { hashString } from "./encoding";
import { RemoteChange, SyncError, SyncRemote } from "./remote";

export interface FakeRepo {
  files: Map<string, { content: string; sha: string }>;
  commits: number;
}

export const createFakeRepo = (): FakeRepo => ({
  files: new Map(),
  commits: 0,
});

export interface FakeRemoteHooks {
  /** Called before a commit; throw to simulate a failure. */
  beforeCommit?: (changes: RemoteChange[]) => void;
  /** Called before a read. */
  beforeRead?: (path: string) => void;
}

let shaCounter = 0;

export class FakeRemote implements SyncRemote {
  reads = 0;
  /** Files written by successful commits. */
  writes = 0;
  /** Commit calls, successful or not. */
  commitCalls = 0;
  lists = 0;
  /** Messages of successful commits. */
  messages: string[] = [];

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

  async commit(changes: RemoteChange[], message: string) {
    this.commitCalls++;
    this.hooks.beforeCommit?.(changes);
    const stale = changes
      .filter((c) => (this.repo.files.get(c.path)?.sha ?? null) !== c.sha)
      .map((c) => c.path);
    if (stale.length) {
      throw new SyncError(
        "conflict",
        `sha mismatch for ${stale.join(", ")}`,
        409,
        stale
      );
    }
    const shas = new Map<string, string>();
    for (const c of changes) {
      const newSha = `${hashString(c.content)}-${++shaCounter}`;
      this.repo.files.set(c.path, { content: c.content, sha: newSha });
      shas.set(c.path, newSha);
    }
    this.writes += changes.length;
    this.repo.commits++;
    this.messages.push(message);
    return shas;
  }

  /** Simulates another device writing directly to the repo. */
  forceWrite(path: string, content: string) {
    const newSha = `${hashString(content)}-${++shaCounter}`;
    this.repo.files.set(path, { content, sha: newSha });
    this.repo.commits++;
  }
}
