import { describe, expect, it } from "vitest";
import { GitHubRemote, normaliseTarget } from "./github";
import { fakeBlobSha, FakeGitHubApi } from "./fakeGitHubApi";
import { base64ToUtf8, gitBlobSha, utf8ToBase64 } from "./encoding";
import { emptySyncState, runSync, SyncLocal } from "./engine";
import { StoredRecord } from "@/lib/storage/types";
import { PortableGame } from "@/lib/storage/games";
import { mergeRecordSets } from "@/lib/storage/merge";

const target = (
  api: FakeGitHubApi,
  extra: Partial<Parameters<typeof normaliseTarget>[0]> = {}
) => ({
  owner: api.owner,
  repo: api.repo,
  branch: "main",
  folder: "progress",
  token: api.token,
  ...extra,
});

const remoteFor = (api: FakeGitHubApi, extra = {}) =>
  new GitHubRemote(target(api, extra), { fetch: api.fetch as typeof fetch });

describe("encoding", () => {
  it("round-trips UTF-8 through base64", () => {
    const text = "Café ♞ ♛ 😀 é\n";
    expect(base64ToUtf8(utf8ToBase64(text))).toBe(text);
    expect(utf8ToBase64("é")).toBe("w6k=");
    const big = "♞".repeat(100_000);
    expect(base64ToUtf8(utf8ToBase64(big))).toBe(big);
  });

  it("computes git blob shas", async () => {
    // `printf hello | git hash-object --stdin`
    expect(await gitBlobSha("hello")).toBe(
      "b6fc4c620b67d95f953a5c1c1230aaab5db5a1b0"
    );
    // The empty blob.
    expect(await gitBlobSha("")).toBe(
      "e69de29bb2d1d6434b8b29ae775ad8c2e48c5391"
    );
    expect(await gitBlobSha("Zoë ♞")).toBe(fakeBlobSha("Zoë ♞"));
  });
});

describe("normaliseTarget", () => {
  it("cleans input and rejects bad values", () => {
    expect(
      normaliseTarget({
        owner: " me ",
        repo: "data.git",
        branch: "",
        folder: "/a/b/",
        token: " t ",
      })
    ).toEqual({
      owner: "me",
      repo: "data",
      branch: "main",
      folder: "a/b",
      token: "t",
    });
    expect(() =>
      normaliseTarget({
        owner: "",
        repo: "r",
        branch: "main",
        folder: "",
        token: "t",
      })
    ).toThrow(/owner/);
    expect(() =>
      normaliseTarget({
        owner: "o",
        repo: "r",
        branch: "a..b",
        folder: "",
        token: "t",
      })
    ).toThrow(/branch/);
    expect(() =>
      normaliseTarget({
        owner: "o",
        repo: "r",
        branch: "main",
        folder: "../x",
        token: "t",
      })
    ).toThrow(/folder/);
    expect(() =>
      normaliseTarget({
        owner: "o",
        repo: "r",
        branch: "main",
        folder: "",
        token: "",
      })
    ).toThrow(/token/);
  });
});

describe("GitHubRemote", () => {
  it("sends the documented headers and never puts the token in a URL", async () => {
    const api = new FakeGitHubApi();
    await remoteFor(api).list();
    for (const call of api.calls) {
      expect(call.headers.accept).toBe("application/vnd.github+json");
      expect(call.headers["x-github-api-version"]).toBe("2022-11-28");
      expect(call.headers.authorization).toBe(`Bearer ${api.token}`);
      expect(call.url).not.toContain(api.token);
      expect(
        call.url.startsWith("https://api.github.com/repos/me/chess-data")
      ).toBe(true);
    }
  });

  it("writes, lists and reads UTF-8 files in the folder", async () => {
    const api = new FakeGitHubApi();
    const remote = remoteFor(api);
    expect(await remote.list()).toEqual(new Map());
    const sha = await remote.write("records/x.json", "Zoë ♞", null, "msg");
    expect(api.files().get("progress/records/x.json")?.content).toBe("Zoë ♞");
    expect(await remote.list()).toEqual(new Map([["records/x.json", sha]]));
    expect(await remote.read("records/x.json")).toEqual({
      content: "Zoë ♞",
      sha,
    });
    expect(await remote.read("records/missing.json")).toBeNull();
  });

  it("reads files over 1 MB through the blob API", async () => {
    const api = new FakeGitHubApi();
    api.largeFileLimit = 10;
    const remote = remoteFor(api);
    const content = "x".repeat(50) + "♞";
    const sha = await remote.write("records/big.json", content, null, "m");
    expect(await remote.read("records/big.json")).toEqual({ content, sha });
    expect(api.calls.some((c) => c.url.includes("/git/blobs/"))).toBe(true);
  });

  it("maps stale shas to conflicts", async () => {
    const api = new FakeGitHubApi();
    const remote = remoteFor(api);
    const first = await remote.write("a.json", "1", null, "m");
    await remote.write("a.json", "2", first, "m");
    await expect(remote.write("a.json", "3", first, "m")).rejects.toMatchObject(
      { kind: "conflict" }
    );
    await expect(remote.write("a.json", "3", null, "m")).rejects.toMatchObject({
      kind: "conflict",
    });
  });

  it("creates a missing branch from the default branch", async () => {
    const api = new FakeGitHubApi();
    const remote = remoteFor(api, { branch: "data" });
    await remote.write("records/a.json", "{}", null, "m");
    expect(api.branches.get("data")?.has("progress/records/a.json")).toBe(true);
    expect(api.branches.get("data")?.has("README.md")).toBe(true);
    expect(api.files("main").has("progress/records/a.json")).toBe(false);
  });

  it("works with an empty repository and the repository root as folder", async () => {
    const api = new FakeGitHubApi({ empty: true });
    const remote = remoteFor(api, { folder: "" });
    expect(await remote.list()).toEqual(new Map());
    await remote.write("records/a.json", "{}", null, "m");
    expect(api.files("main").has("records/a.json")).toBe(true);
    expect([...(await remote.list()).keys()]).toEqual(["records/a.json"]);
  });

  it("reports clear errors", async () => {
    const bad = new FakeGitHubApi();
    const wrongToken = new GitHubRemote(
      { ...target(bad), token: "nope" },
      { fetch: bad.fetch as typeof fetch }
    );
    await expect(wrongToken.list()).rejects.toMatchObject({
      kind: "auth",
      message: expect.stringMatching(/rejected the token/),
    });

    const missing = new GitHubRemote(
      { ...target(bad), repo: "other" },
      { fetch: bad.fetch as typeof fetch }
    );
    await expect(missing.testConnection()).rejects.toMatchObject({
      kind: "not-found",
    });

    const limited = new FakeGitHubApi();
    limited.failNext = {
      match: () => true,
      status: 403,
      headers: {
        "x-ratelimit-remaining": "0",
        "x-ratelimit-reset": "1900000000",
      },
      body: { message: "API rate limit exceeded" },
    };
    await expect(remoteFor(limited).list()).rejects.toMatchObject({
      kind: "rate-limited",
    });

    const readOnly = new FakeGitHubApi({ canPush: false });
    await expect(remoteFor(readOnly).testConnection()).rejects.toMatchObject({
      kind: "forbidden",
    });

    const offline = new GitHubRemote(target(bad), {
      fetch: (async () => {
        throw new TypeError("Failed to fetch");
      }) as typeof fetch,
    });
    await expect(offline.list()).rejects.toMatchObject({ kind: "offline" });

    const flaky = new FakeGitHubApi();
    flaky.failNext = {
      match: (c) => c.method === "GET" && c.url.endsWith("/chess-data"),
      status: 502,
    };
    await expect(remoteFor(flaky).list()).rejects.toMatchObject({
      kind: "server",
    });
  });

  it("describes the connection and warns about public repositories", async () => {
    expect(await remoteFor(new FakeGitHubApi()).testConnection()).toMatch(
      /me\/chess-data \(private\)/
    );
    expect(
      await remoteFor(new FakeGitHubApi({ private: false })).testConnection()
    ).toMatch(/public/);
  });
});

describe("GitHubRemote batched commits", () => {
  it("writes many files in one commit with the Git Data API", async () => {
    const api = new FakeGitHubApi();
    const remote = remoteFor(api);
    await remote.list();
    const changes = Array.from({ length: 50 }, (_, i) => ({
      path: `games/g${i}.json`,
      content: `{"n":${i},"name":"Zoë"}`,
      sha: null,
    }));
    const shas = await remote.commit(changes, "Sync 50 files from device x");
    expect(api.history().map((c) => c.message)).toEqual([
      "Sync 50 files from device x",
      "init",
    ]);
    expect(api.calls.filter((c) => c.method === "PUT")).toHaveLength(0);
    const tree = api.calls.find((c) => c.url.endsWith("/git/trees"))!;
    expect((tree.body as { tree: unknown[] }).tree).toHaveLength(50);
    expect(api.files().get("progress/games/g7.json")?.content).toBe(
      '{"n":7,"name":"Zoë"}'
    );
    expect(api.files().has("README.md")).toBe(true);
    // The returned shas are the ones GitHub stores.
    const listed = await remote.list();
    for (const [path, sha] of shas) expect(listed.get(path)).toBe(sha);
  });

  it("rejects stale files without writing and names them", async () => {
    const api = new FakeGitHubApi();
    const remote = remoteFor(api);
    const first = await remote.write("records/a.json", "1", null, "m");
    api.commitFiles("main", { "progress/records/a.json": "other" });
    const commits = api.history().length;
    const error = await remote
      .commit(
        [
          { path: "records/a.json", content: "2", sha: first },
          { path: "records/b.json", content: "b", sha: null },
        ],
        "m"
      )
      .catch((e) => e);
    expect(error).toMatchObject({
      kind: "conflict",
      paths: ["records/a.json"],
    });
    expect(api.history().length).toBe(commits);
    expect(api.files().has("progress/records/b.json")).toBe(false);
  });

  it("redoes the commit on the new head when the branch moves during the commit", async () => {
    const api = new FakeGitHubApi();
    const remote = remoteFor(api);
    await remote.list();
    let raced = false;
    api.onRequest = (call) => {
      if (!raced && call.method === "PATCH") {
        raced = true;
        // Another device commits an unrelated file just before our ref update.
        api.commitFiles("main", { "progress/games/other.json": "{}" });
      }
    };
    await remote.commit(
      [{ path: "games/mine.json", content: "{}", sha: null }],
      "m"
    );
    expect(raced).toBe(true);
    const patches = api.calls.filter((c) => c.method === "PATCH");
    expect(patches).toHaveLength(2);
    expect(
      patches.every((c) => (c.body as { force: boolean }).force === false)
    ).toBe(true);
    expect(api.files().has("progress/games/other.json")).toBe(true);
    expect(api.files().has("progress/games/mine.json")).toBe(true);
  });

  it("surfaces a conflict when the branch keeps moving", async () => {
    const api = new FakeGitHubApi();
    const remote = remoteFor(api);
    let n = 0;
    api.onRequest = (call) => {
      if (call.method === "PATCH")
        api.commitFiles("main", { [`progress/games/o${n++}.json`]: "{}" });
    };
    await expect(
      remote.commit([{ path: "games/a.json", content: "{}", sha: null }], "m")
    ).rejects.toMatchObject({ kind: "conflict", paths: undefined });
    expect(api.files().has("progress/games/a.json")).toBe(false);
  });

  it("starts an empty repository with one Contents write, then batches", async () => {
    const api = new FakeGitHubApi({ empty: true });
    const remote = remoteFor(api);
    expect(await remote.list()).toEqual(new Map());
    const shas = await remote.commit(
      [
        { path: "records/a.json", content: "a", sha: null },
        { path: "records/b.json", content: "b", sha: null },
        { path: "games/g.json", content: "g", sha: null },
      ],
      "Sync 3 files"
    );
    expect(api.calls.filter((c) => c.method === "PUT")).toHaveLength(1);
    expect(api.history()).toHaveLength(2);
    expect([...api.files().keys()].sort()).toEqual([
      "progress/games/g.json",
      "progress/records/a.json",
      "progress/records/b.json",
    ]);
    expect(await remote.list()).toEqual(shas);
  });

  it("uploads files over the inline limit as blobs", async () => {
    const api = new FakeGitHubApi();
    api.largeFileLimit = 10;
    const remote = remoteFor(api);
    const big = "♞".repeat(200_000); // 600 KB of UTF-8
    const shas = await remote.commit(
      [
        { path: "records/big.json", content: big, sha: null },
        { path: "records/small.json", content: "s", sha: null },
      ],
      "m"
    );
    const blobPosts = api.calls.filter(
      (c) => c.method === "POST" && c.url.endsWith("/git/blobs")
    );
    expect(blobPosts).toHaveLength(1);
    expect(api.history()).toHaveLength(2);
    expect(await remote.read("records/big.json")).toEqual({
      content: big,
      sha: shas.get("records/big.json"),
    });
  });

  it("lists huge folders through the contents API when the tree is truncated", async () => {
    const api = new FakeGitHubApi();
    const remote = remoteFor(api);
    await remote.commit(
      [
        { path: "records/a.json", content: "a", sha: null },
        { path: "games/g.json", content: "g", sha: null },
      ],
      "m"
    );
    api.truncateTrees = true;
    const listed = await remoteFor(api).list();
    expect([...listed.keys()].sort()).toEqual([
      "games/g.json",
      "records/a.json",
    ]);
  });

  it("waits and retries when GitHub asks to slow down", async () => {
    const api = new FakeGitHubApi();
    const waits: number[] = [];
    const remote = new GitHubRemote(target(api), {
      fetch: api.fetch as typeof fetch,
      sleep: async (ms) => {
        waits.push(ms);
      },
    });
    api.failNext = {
      match: (c) => c.url.endsWith("/git/trees"),
      status: 403,
      headers: { "retry-after": "3" },
      body: { message: "You have exceeded a secondary rate limit." },
    };
    await remote.commit(
      [{ path: "records/a.json", content: "a", sha: null }],
      "m"
    );
    expect(waits).toEqual([3000]);
    expect(api.files().has("progress/records/a.json")).toBe(true);

    // A long wait is not done in the background: it is reported.
    api.failNext = {
      match: () => true,
      status: 429,
      headers: { "retry-after": "3600" },
      body: { message: "Too many requests" },
    };
    await expect(remote.list()).rejects.toMatchObject({
      kind: "rate-limited",
    });
  });
});

describe("sync over the fake GitHub API", () => {
  class MemoryLocal implements SyncLocal {
    records: StoredRecord[] = [];
    games: PortableGame[] = [];
    async listRecords() {
      return this.records;
    }
    async applyRecords(r: StoredRecord[]) {
      this.records = mergeRecordSets(this.records, r);
    }
    async listGames() {
      return this.games;
    }
    async applyGames(g: PortableGame[]) {
      const uids = new Set(g.map((x) => x.uid));
      this.games = [...this.games.filter((x) => !uids.has(x.uid)), ...g];
    }
  }

  it("syncs two devices end to end", async () => {
    const api = new FakeGitHubApi();
    const a = new MemoryLocal();
    const b = new MemoryLocal();
    a.records = [
      {
        collection: "activity",
        id: "2026-12-01",
        data: { n: 1 },
        updatedAt: "2026-12-01T10:00:00Z",
        deviceId: "A",
      },
    ];
    a.games = [
      {
        uid: "g-1",
        pgn: "1. e4 *",
        white: { name: "Zoë" },
        black: { name: "Bot" },
        updatedAt: "2026-12-01T10:00:00Z",
      },
    ];
    b.records = [
      {
        collection: "activity",
        id: "2026-12-02",
        data: { n: 2 },
        updatedAt: "2026-12-02T10:00:00Z",
        deviceId: "B",
      },
    ];

    const opts = { includeEvals: false };
    const sa = await runSync(remoteFor(api), a, emptySyncState(), opts);
    const sb = await runSync(remoteFor(api), b, emptySyncState(), opts);
    await runSync(remoteFor(api), a, sa.state, opts);
    expect(sb.pulled).toBe(2);
    expect(a.records.map((r) => r.id)).toEqual(["2026-12-01", "2026-12-02"]);
    expect(b.games[0].white.name).toBe("Zoë");
    expect([...api.files().keys()].sort()).toEqual([
      "README.md",
      "progress/games/g-1.json",
      "progress/records/activity.json",
    ]);
  });

  it("two devices racing on the same branch end in the same merged state", async () => {
    const api = new FakeGitHubApi();
    const rec = (id: string, device: string): StoredRecord => ({
      collection: "activity",
      id,
      data: { device },
      updatedAt: "2026-12-03T10:00:00Z",
      deviceId: device,
    });
    const a = new MemoryLocal();
    const b = new MemoryLocal();
    a.records = [rec("a1", "A")];
    b.records = [rec("b1", "B")];
    const opts = { includeEvals: false };
    await runSync(remoteFor(api), a, emptySyncState(), opts);

    // B lists and reads, then A commits a new record before B's commit.
    a.records = [...a.records, rec("a2", "A")];
    b.games = [
      {
        uid: "gb",
        pgn: "1. d4 *",
        white: { name: "B" },
        black: { name: "Bot" },
        updatedAt: "2026-12-03T10:00:00Z",
      },
    ];
    let raced = false;
    const remoteB = remoteFor(api);
    api.onRequest = async (call) => {
      if (!raced && call.method === "POST" && call.url.endsWith("/git/trees")) {
        raced = true;
        api.onRequest = null;
        await runSync(remoteFor(api), a, emptySyncState(), opts);
      }
    };
    const rb = await runSync(remoteB, b, emptySyncState(), opts);
    expect(raced).toBe(true);
    expect(rb.errors).toEqual([]);
    // B's commit was redone on top of A's: A's write was not lost.
    expect(
      parseRecords(api.files().get("progress/records/activity.json")!.content)
    ).toEqual(["a1", "a2", "b1"]);
    await runSync(remoteFor(api), a, emptySyncState(), opts);

    const remoteIds = parseRecords(
      api.files().get("progress/records/activity.json")!.content
    );
    expect(remoteIds).toEqual(["a1", "a2", "b1"]);
    expect(a.records.map((r) => r.id).sort()).toEqual(["a1", "a2", "b1"]);
    expect(b.records.map((r) => r.id).sort()).toEqual(["a1", "a2", "b1"]);
    expect(a.games.map((g) => g.uid)).toEqual(["gb"]);
  });
});

const parseRecords = (content: string) =>
  (JSON.parse(content) as { records: { id: string }[] }).records
    .map((r) => r.id)
    .sort();
