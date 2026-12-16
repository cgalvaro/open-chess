import { describe, expect, it } from "vitest";
import { GitHubRemote, normaliseTarget } from "./github";
import { FakeGitHubApi } from "./fakeGitHubApi";
import { base64ToUtf8, utf8ToBase64 } from "./encoding";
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
});
