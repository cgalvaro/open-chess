import { describe, expect, it } from "vitest";
import { emptySyncState, runSync, SyncLocal, SyncState } from "./engine";
import { createFakeRepo, FakeRemote } from "./fakeRemote";
import { FakeGitHubApi } from "./fakeGitHubApi";
import { GitHubRemote } from "./github";
import { mergeGameVersions, PortableGame } from "@/lib/storage/games";
import { mergeRecordSets, recordKey } from "@/lib/storage/merge";
import { StoredRecord } from "@/lib/storage/types";
import { parseGameFile } from "./layout";

class Device implements SyncLocal {
  records = new Map<string, StoredRecord>();
  games = new Map<string, PortableGame>();
  state: SyncState = emptySyncState();
  async listRecords() {
    return [...this.records.values()];
  }
  async applyRecords(incoming: StoredRecord[]) {
    for (const r of mergeRecordSets(this.records.values(), incoming)) {
      this.records.set(recordKey(r), r);
    }
  }
  async listGames() {
    return [...this.games.values()];
  }
  async applyGames(incoming: PortableGame[]) {
    for (const g of incoming) {
      const local = this.games.get(g.uid);
      this.games.set(g.uid, local ? mergeGameVersions(local, g) : g);
    }
  }
}

const evalStub = { positions: [] } as unknown as PortableGame["eval"];

describe("evaluations and devices with different settings", () => {
  it("a device that does not sync evaluations never strips them from the remote", async () => {
    const remote = new FakeRemote(createFakeRepo());
    const a = new Device();
    a.games.set("g1", {
      uid: "g1",
      pgn: "1. e4 *",
      white: { name: "A" },
      black: { name: "B" },
      updatedAt: "2026-03-01T00:00:00.000Z",
      deviceId: "A",
      eval: evalStub,
      evalUpdatedAt: "2026-03-01T00:00:00.000Z",
    });
    const run = async (d: Device, includeEvals: boolean) => {
      const r = await runSync(remote, d, d.state, { includeEvals });
      d.state = r.state;
      return r;
    };
    await run(a, true);
    expect(
      parseGameFile("g1", remote.repo.files.get("games/g1.json")!.content).eval
    ).toEqual(evalStub);

    const b = new Device();
    await run(b, false);
    // B pulled the game and did not rewrite the remote file.
    expect(b.games.get("g1")).toBeDefined();
    expect(
      parseGameFile("g1", remote.repo.files.get("games/g1.json")!.content).eval
    ).toEqual(evalStub);
    const commits = remote.repo.commits;
    // B's next run finds nothing to read: it remembers the state.
    const reads = remote.reads;
    await run(b, false);
    expect(remote.reads).toBe(reads);
    await run(a, true);
    expect(remote.repo.commits).toBe(commits);
  });
});

describe("GitHub writes", () => {
  it("never sends two PUTs at the same time (GitHub requires serial writes)", async () => {
    const api = new FakeGitHubApi();
    let inFlight = 0;
    let maxInFlight = 0;
    const slowFetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const isPut = (init?.method ?? "GET").toUpperCase() === "PUT";
      if (isPut) {
        inFlight++;
        maxInFlight = Math.max(maxInFlight, inFlight);
        await new Promise((r) => setTimeout(r, 5));
      }
      try {
        return await api.fetch(input, init);
      } finally {
        if (isPut) inFlight--;
      }
    }) as typeof fetch;
    const remote = new GitHubRemote(
      {
        owner: api.owner,
        repo: api.repo,
        branch: "main",
        folder: "progress",
        token: api.token,
      },
      { fetch: slowFetch }
    );
    const d = new Device();
    for (let i = 0; i < 8; i++) {
      d.games.set(`g${i}`, {
        uid: `g${i}`,
        pgn: `1. e4 * ${i}`,
        white: { name: "A" },
        black: { name: "B" },
        updatedAt: "2026-03-01T00:00:00.000Z",
        deviceId: "A",
      });
    }
    const r = await runSync(remote, d, d.state, { includeEvals: false });
    expect(r.errors).toEqual([]);
    expect(r.pushed).toBe(8);
    expect(maxInFlight).toBe(1);
  });
});
