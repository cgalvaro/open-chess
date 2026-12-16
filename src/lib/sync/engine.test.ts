import { describe, expect, it } from "vitest";
import { emptySyncState, runSync, SyncLocal, SyncState } from "./engine";
import { createFakeRepo, FakeRemote, FakeRepo } from "./fakeRemote";
import { SyncError } from "./remote";
import { mergeRecordSets, recordKey } from "@/lib/storage/merge";
import { mergeGameVersions, PortableGame } from "@/lib/storage/games";
import { StoredRecord } from "@/lib/storage/types";
import { parseGameFile, parseRecordsFile } from "./layout";

/** In-memory device: the same merge rules as the IndexedDB storage layer. */
class Device implements SyncLocal {
  records = new Map<string, StoredRecord>();
  games = new Map<string, PortableGame>();
  state: SyncState = emptySyncState();
  clock = Date.parse("2026-03-01T00:00:00Z");

  constructor(readonly id: string) {}

  private tick() {
    this.clock += 1000;
    return new Date(this.clock).toISOString();
  }

  put(collection: string, id: string, data: unknown) {
    const r = {
      collection,
      id,
      data,
      updatedAt: this.tick(),
      deviceId: this.id,
    };
    this.records.set(recordKey(r), r);
  }

  remove(collection: string, id: string) {
    const r = {
      collection,
      id,
      data: null,
      updatedAt: this.tick(),
      deviceId: this.id,
      deleted: true,
    };
    this.records.set(recordKey(r), r);
  }

  get(collection: string, id: string) {
    const r = this.records.get(recordKey({ collection, id }));
    return r && !r.deleted ? r.data : undefined;
  }

  addGame(uid: string, extra: Partial<PortableGame> = {}) {
    this.games.set(uid, {
      uid,
      pgn: `[Event "${uid}"]\n\n1. e4 *`,
      white: { name: "Me" },
      black: { name: "Bot" },
      updatedAt: this.tick(),
      deviceId: this.id,
      ...extra,
    });
  }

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

const sync = async (
  device: Device,
  remote: FakeRemote,
  includeEvals = false
) => {
  const result = await runSync(remote, device, device.state, {
    includeEvals,
    deviceLabel: device.id,
  });
  device.state = result.state;
  return result;
};

const remoteRecords = (repo: FakeRepo, collection: string) => {
  const f = repo.files.get(`records/${collection}.json`);
  return f ? parseRecordsFile(collection, f.content) : [];
};

const evalStub = {
  positions: [],
  accuracy: { white: 90, black: 80 },
} as unknown as PortableGame["eval"];

describe("sync engine", () => {
  it("first sync from an empty repository creates one file per collection and game", async () => {
    const repo = createFakeRepo();
    const remote = new FakeRemote(repo);
    const a = new Device("A");
    a.put("activity", "2026-03-01", { puzzles: 2 });
    a.put("ratingEvents", "e1", { delta: 10 });
    a.addGame("g1", { eval: evalStub, evalUpdatedAt: "2026-03-01T00:00:00Z" });

    const result = await sync(a, remote);
    expect(result).toMatchObject({ pushed: 3, pulled: 0, errors: [] });
    expect(repo.commits).toBe(1);
    expect(remote.messages).toEqual(["Sync 3 files from A"]);
    expect([...repo.files.keys()].sort()).toEqual([
      "games/g1.json",
      "records/activity.json",
      "records/ratingEvents.json",
    ]);
    const game = parseGameFile("g1", repo.files.get("games/g1.json")!.content);
    expect(game.eval).toBeUndefined();
    expect(game.pgn).toContain("1. e4");

    // Second run with nothing new: one listing, no reads, no writes.
    const before = { reads: remote.reads, writes: remote.writes };
    const again = await sync(a, remote);
    expect(again).toMatchObject({ pushed: 0, pulled: 0 });
    expect(remote.reads).toBe(before.reads);
    expect(remote.writes).toBe(before.writes);
  });

  it("brings two devices with different changes to the same state", async () => {
    const repo = createFakeRepo();
    const a = new Device("A");
    const b = new Device("B");
    a.put("puzzleAttempts", "a1", { solved: true });
    a.addGame("ga");
    b.put("puzzleAttempts", "b1", { solved: false });
    b.put("srsCards", "c1", { box: 2 });
    b.addGame("gb");

    await sync(a, new FakeRemote(repo));
    const resB = await sync(b, new FakeRemote(repo));
    expect(resB.pulled).toBe(2); // a1 and game ga
    const resA = await sync(a, new FakeRemote(repo));
    expect(resA.pulled).toBe(3); // b1, c1 and game gb

    for (const d of [a, b]) {
      expect(d.get("puzzleAttempts", "a1")).toEqual({ solved: true });
      expect(d.get("puzzleAttempts", "b1")).toEqual({ solved: false });
      expect(d.get("srsCards", "c1")).toEqual({ box: 2 });
      expect([...d.games.keys()].sort()).toEqual(["ga", "gb"]);
    }
    expect(remoteRecords(repo, "puzzleAttempts")).toHaveLength(2);
  });

  it("resolves the same record changed on both devices with last write wins", async () => {
    const repo = createFakeRepo();
    const a = new Device("A");
    const b = new Device("B");
    a.put("settings", "board", { coords: true });
    await sync(a, new FakeRemote(repo));
    await sync(b, new FakeRemote(repo));

    a.put("settings", "board", { coords: false }); // earlier
    b.clock += 10_000;
    b.put("settings", "board", { coords: "b-wins" }); // later

    await sync(a, new FakeRemote(repo));
    await sync(b, new FakeRemote(repo));
    await sync(a, new FakeRemote(repo));
    expect(a.get("settings", "board")).toEqual({ coords: "b-wins" });
    expect(b.get("settings", "board")).toEqual({ coords: "b-wins" });
    expect(remoteRecords(repo, "settings")[0].data).toEqual({
      coords: "b-wins",
    });
  });

  it("propagates deletes as tombstones, for records and games", async () => {
    const repo = createFakeRepo();
    const a = new Device("A");
    const b = new Device("B");
    a.put("srsCards", "c1", { box: 1 });
    a.addGame("g1");
    await sync(a, new FakeRemote(repo));
    await sync(b, new FakeRemote(repo));
    expect(b.get("srsCards", "c1")).toBeTruthy();

    b.clock = a.clock + 5000;
    b.remove("srsCards", "c1");
    b.games.set("g1", {
      ...b.games.get("g1")!,
      pgn: "",
      deleted: true,
      updatedAt: new Date(b.clock + 1000).toISOString(),
    });
    await sync(b, new FakeRemote(repo));
    await sync(a, new FakeRemote(repo));

    expect(a.get("srsCards", "c1")).toBeUndefined();
    expect(
      a.records.get(recordKey({ collection: "srsCards", id: "c1" }))?.deleted
    ).toBe(true);
    expect(a.games.get("g1")?.deleted).toBe(true);
    expect(remoteRecords(repo, "srsCards")[0].deleted).toBe(true);
  });

  it("re-reads, merges and retries when the remote changed during the sync", async () => {
    const repo = createFakeRepo();
    const a = new Device("A");
    const b = new Device("B");
    a.put("activity", "d1", { n: 1 });
    await sync(a, new FakeRemote(repo));

    // B has its own record; while B is syncing, A pushes another one first.
    b.put("activity", "d2", { n: 2 });
    a.put("activity", "d3", { n: 3 });
    let raced = false;
    const remoteB = new FakeRemote(repo, {
      beforeCommit: (changes) => {
        if (!raced && changes.some((c) => c.path === "records/activity.json")) {
          raced = true;
          pushActivityFrom(a, repo);
        }
      },
    });
    const result = await sync(b, remoteB);
    expect(raced).toBe(true);
    expect(result.errors).toEqual([]);
    const ids = remoteRecords(repo, "activity")
      .map((r) => r.id)
      .sort();
    expect(ids).toEqual(["d1", "d2", "d3"]);
    expect(b.get("activity", "d3")).toEqual({ n: 3 });
  });

  it("reports every file of a failed commit and retries them next time", async () => {
    const repo = createFakeRepo();
    const a = new Device("A");
    a.put("activity", "d1", 1);
    a.put("srsCards", "c1", 1);
    a.addGame("g1");
    let fail = true;
    const flaky = new FakeRemote(repo, {
      beforeCommit: () => {
        if (fail)
          throw new SyncError("server", "GitHub had a problem (502).", 502);
      },
    });
    const first = await sync(a, flaky);
    expect(first.pushed).toBe(0);
    expect(first.errors.map((e) => e.path).sort()).toEqual([
      "games/g1.json",
      "records/activity.json",
      "records/srsCards.json",
    ]);
    expect(first.errors[0].message).toBe("GitHub had a problem (502).");
    expect(repo.files.size).toBe(0);

    fail = false;
    const second = await sync(a, flaky);
    expect(second).toMatchObject({ pushed: 3, errors: [] });
    expect(repo.commits).toBe(1);
    expect(remoteRecords(repo, "srsCards")).toHaveLength(1);
  });

  it("stops the run when a commit hits a fatal error", async () => {
    const a = new Device("A");
    a.put("activity", "d1", 1);
    const remote = new FakeRemote(createFakeRepo(), {
      beforeCommit: () => {
        throw new SyncError("rate-limited", "GitHub rate limit reached.", 403);
      },
    });
    await expect(sync(a, remote)).rejects.toMatchObject({
      kind: "rate-limited",
    });
    expect(a.get("activity", "d1")).toBe(1);
  });

  it("writes a whole import in one commit, chunked when it is very large", async () => {
    const repo = createFakeRepo();
    const a = new Device("A");
    for (let i = 0; i < 250; i++) a.addGame(`g${i}`);
    a.put("activity", "d1", 1);
    const remote = new FakeRemote(repo);
    const one = await sync(a, remote);
    expect(one).toMatchObject({ pushed: 251, errors: [] });
    expect(repo.commits).toBe(1);
    expect(remote.messages).toEqual(["Sync 251 files from A"]);

    const repo2 = createFakeRepo();
    const b = new Device("B");
    for (let i = 0; i < 250; i++) b.addGame(`g${i}`);
    const remote2 = new FakeRemote(repo2);
    const res = await runSync(remote2, b, emptySyncState(), {
      includeEvals: false,
      maxFilesPerCommit: 100,
    });
    expect(res).toMatchObject({ pushed: 250, errors: [] });
    expect(repo2.commits).toBe(3);

    const repo3 = createFakeRepo();
    const remote3 = new FakeRemote(repo3);
    const bytes = await runSync(remote3, b, emptySyncState(), {
      includeEvals: false,
      maxBytesPerCommit: 2000,
    });
    expect(bytes.pushed).toBe(250);
    expect(repo3.commits).toBeGreaterThan(10);
    expect(repo3.files.size).toBe(250);
  });

  it("re-merges only the stale files of a conflicting commit and keeps the rest", async () => {
    const repo = createFakeRepo();
    const a = new Device("A");
    const b = new Device("B");
    a.put("activity", "d1", 1);
    await sync(a, new FakeRemote(repo));

    b.put("activity", "d2", 2);
    b.put("srsCards", "c1", { box: 1 });
    b.addGame("gb");
    a.put("activity", "d3", 3);
    let raced = false;
    const remoteB = new FakeRemote(repo, {
      beforeCommit: () => {
        if (!raced) {
          raced = true;
          pushActivityFrom(a, repo);
        }
      },
    });
    const result = await sync(b, remoteB);
    expect(result.errors).toEqual([]);
    expect(remoteB.commitCalls).toBe(2);
    // The retry carried the untouched files and re-read only the stale one.
    expect(remoteB.messages).toEqual(["Sync 3 files from B"]);
    expect(
      remoteRecords(repo, "activity")
        .map((r) => r.id)
        .sort()
    ).toEqual(["d1", "d2", "d3"]);
    expect(remoteRecords(repo, "srsCards")).toHaveLength(1);
    expect(repo.files.has("games/gb.json")).toBe(true);

    // A pulls everything and both end in the same state.
    await sync(a, new FakeRemote(repo));
    for (const d of [a, b]) {
      expect(d.get("activity", "d2")).toBe(2);
      expect(d.get("activity", "d3")).toBe(3);
      expect(d.get("srsCards", "c1")).toEqual({ box: 1 });
      expect(d.games.has("gb")).toBe(true);
    }
  });

  it("commits tombstones like any other change", async () => {
    const repo = createFakeRepo();
    const a = new Device("A");
    for (let i = 0; i < 5; i++) a.put("srsCards", `c${i}`, { box: i });
    a.addGame("g1");
    await sync(a, new FakeRemote(repo));
    const commits = repo.commits;
    a.remove("srsCards", "c1");
    a.remove("srsCards", "c2");
    a.games.set("g1", {
      ...a.games.get("g1")!,
      pgn: "",
      deleted: true,
      updatedAt: new Date(a.clock + 1000).toISOString(),
    });
    const res = await sync(a, new FakeRemote(repo));
    expect(res).toMatchObject({ pushed: 2, errors: [] });
    expect(repo.commits).toBe(commits + 1);
    const cards = remoteRecords(repo, "srsCards");
    expect(cards.filter((r) => r.deleted).map((r) => r.id)).toEqual([
      "c1",
      "c2",
    ]);
    expect(
      parseGameFile("g1", repo.files.get("games/g1.json")!.content).deleted
    ).toBe(true);
  });

  it("stops on fatal errors without touching local data", async () => {
    const a = new Device("A");
    a.put("activity", "d1", 1);
    const broken = new FakeRemote(createFakeRepo());
    broken.list = async () => {
      throw new SyncError("auth", "The token was rejected.", 401);
    };
    await expect(sync(a, broken)).rejects.toMatchObject({ kind: "auth" });
    expect(a.get("activity", "d1")).toBe(1);
  });

  it("never overwrites a remote file it cannot read", async () => {
    const repo = createFakeRepo();
    const remote = new FakeRemote(repo);
    remote.forceWrite("records/activity.json", "not json at all");
    const a = new Device("A");
    a.put("activity", "d1", 1);
    a.put("srsCards", "c1", 1);
    const result = await sync(a, remote);
    expect(result.errors.map((e) => e.path)).toEqual(["records/activity.json"]);
    expect(repo.files.get("records/activity.json")!.content).toBe(
      "not json at all"
    );
    expect(repo.files.has("records/srsCards.json")).toBe(true);
  });

  it("syncs evaluations only when asked, and never drops a local one", async () => {
    const repo = createFakeRepo();
    const a = new Device("A");
    const b = new Device("B");
    a.addGame("g1", { eval: evalStub, evalUpdatedAt: "2026-03-01T00:00:00Z" });
    await sync(a, new FakeRemote(repo), false);
    await sync(b, new FakeRemote(repo), false);
    expect(b.games.get("g1")?.eval).toBeUndefined();
    expect(a.games.get("g1")?.eval).toEqual(evalStub);

    await sync(a, new FakeRemote(repo), true);
    const remoteGame = parseGameFile(
      "g1",
      repo.files.get("games/g1.json")!.content
    );
    expect(remoteGame.eval).toEqual(evalStub);
    await sync(b, new FakeRemote(repo), true);
    expect(b.games.get("g1")?.eval).toEqual(evalStub);
  });

  it("pulls a game edited on another device", async () => {
    const repo = createFakeRepo();
    const a = new Device("A");
    const b = new Device("B");
    a.addGame("g1");
    await sync(a, new FakeRemote(repo));
    await sync(b, new FakeRemote(repo));
    b.clock = a.clock + 60_000;
    b.games.set("g1", {
      ...b.games.get("g1")!,
      result: "1-0",
      updatedAt: new Date(b.clock).toISOString(),
    });
    await sync(b, new FakeRemote(repo));
    const res = await sync(a, new FakeRemote(repo));
    expect(res.pulled).toBe(1);
    expect(a.games.get("g1")?.result).toBe("1-0");
  });

  it("gives up on a file after repeated conflicts and reports it", async () => {
    const repo = createFakeRepo();
    const a = new Device("A");
    a.put("activity", "d1", 1);
    const remote = new FakeRemote(repo, {
      beforeCommit: () => {
        new FakeRemote(repo).forceWrite(
          "records/activity.json",
          '{"format":"chess.daro-records","schemaVersion":1,"collection":"activity","records":[]}'
        );
      },
    });
    const result = await runSync(remote, a, emptySyncState(), {
      includeEvals: false,
      maxAttempts: 3,
    });
    expect(result.errors).toHaveLength(1);
    expect(result.errors[0].message).toMatch(/kept changing/);
    expect(remote.commitCalls).toBe(3);
    expect(a.get("activity", "d1")).toBe(1);
  });
});

/**
 * For the race test: writes the device's merged activity file straight into
 * the repo, as if that device had pushed between B's read and B's write.
 */
function pushActivityFrom(device: Device, repo: FakeRepo) {
  const existing = repo.files.get("records/activity.json");
  const remote = existing ? parseRecordsFile("activity", existing.content) : [];
  const merged = mergeRecordSets(
    [...device.records.values()].filter((r) => r.collection === "activity"),
    remote
  );
  const content = `{"format":"chess.daro-records","schemaVersion":1,"collection":"activity","records":${JSON.stringify(merged)}}`;
  new FakeRemote(repo).forceWrite("records/activity.json", content);
}
