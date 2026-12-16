// A tiny in-memory imitation of the GitHub REST endpoints the sync uses,
// exposed as a fetch function. Test-only.
import { base64ToUtf8, hashString, utf8ToBase64 } from "./encoding";

export interface FakeApiOptions {
  owner?: string;
  repo?: string;
  token?: string;
  defaultBranch?: string;
  /** Start with an empty repository (no commits, no branches). */
  empty?: boolean;
  private?: boolean;
  canPush?: boolean;
}

interface Call {
  method: string;
  url: string;
  headers: Record<string, string>;
  body?: unknown;
}

let counter = 0;
const newSha = (content: string) =>
  `${hashString(content).replace(/-/g, "")}${(++counter).toString(16)}`.padEnd(
    40,
    "0"
  );

export class FakeGitHubApi {
  readonly owner: string;
  readonly repo: string;
  readonly token: string;
  readonly defaultBranch: string;
  readonly isPrivate: boolean;
  readonly canPush: boolean;
  /** branch -> (path -> {content, sha}) */
  branches = new Map<string, Map<string, { content: string; sha: string }>>();
  calls: Call[] = [];
  /** Respond with this status to the next request matching the predicate. */
  failNext: {
    match: (c: Call) => boolean;
    status: number;
    headers?: Record<string, string>;
    body?: unknown;
  } | null = null;
  /** Content size above which the contents API omits the content (1 MB on GitHub). */
  largeFileLimit = 1024 * 1024;

  constructor(opts: FakeApiOptions = {}) {
    this.owner = opts.owner ?? "me";
    this.repo = opts.repo ?? "chess-data";
    this.token = opts.token ?? "github_pat_TEST";
    this.defaultBranch = opts.defaultBranch ?? "main";
    this.isPrivate = opts.private ?? true;
    this.canPush = opts.canPush ?? true;
    if (!opts.empty)
      this.branches.set(
        this.defaultBranch,
        new Map([["README.md", { content: "# data\n", sha: newSha("readme") }]])
      );
  }

  files(branch = this.defaultBranch) {
    return this.branches.get(branch) ?? new Map();
  }

  fetch = async (
    input: RequestInfo | URL,
    init: RequestInit = {}
  ): Promise<Response> => {
    const url = new URL(String(input));
    const method = (init.method ?? "GET").toUpperCase();
    const headers = Object.fromEntries(
      Object.entries((init.headers ?? {}) as Record<string, string>).map(
        ([k, v]) => [k.toLowerCase(), v]
      )
    );
    const body = init.body ? JSON.parse(String(init.body)) : undefined;
    const call: Call = { method, url: url.toString(), headers, body };
    this.calls.push(call);

    const json = (
      status: number,
      data: unknown,
      extra: Record<string, string> = {}
    ) =>
      new Response(data === undefined ? "" : JSON.stringify(data), {
        status,
        headers: { "content-type": "application/json", ...extra },
      });

    if (this.failNext && this.failNext.match(call)) {
      const f = this.failNext;
      this.failNext = null;
      return json(f.status, f.body ?? { message: "failure" }, f.headers);
    }
    if (headers.authorization !== `Bearer ${this.token}`) {
      return json(401, { message: "Bad credentials" });
    }

    const prefix = `/repos/${this.owner}/${this.repo}`;
    const path = decodeURIComponent(url.pathname);
    if (!path.startsWith(prefix)) return json(404, { message: "Not Found" });
    const rest = path.slice(prefix.length);
    const ref = url.searchParams.get("ref") ?? this.defaultBranch;

    if (rest === "" && method === "GET") {
      return json(200, {
        full_name: `${this.owner}/${this.repo}`,
        private: this.isPrivate,
        default_branch: this.defaultBranch,
        permissions: { push: this.canPush, pull: true },
      });
    }
    let m: RegExpExecArray | null;
    if ((m = /^\/branches\/(.+)$/.exec(rest))) {
      const files = this.branches.get(m[1]);
      if (!files) return json(404, { message: "Branch not found" });
      return json(200, {
        name: m[1],
        commit: { commit: { tree: { sha: `root:${m[1]}` } } },
      });
    }
    if ((m = /^\/git\/ref\/heads\/(.+)$/.exec(rest))) {
      if (this.branches.size === 0)
        return json(409, { message: "Git Repository is empty." });
      if (!this.branches.has(m[1])) return json(404, { message: "Not Found" });
      return json(200, { object: { sha: `head:${m[1]}` } });
    }
    if (rest === "/git/refs" && method === "POST") {
      const name = String(body.ref).replace("refs/heads/", "");
      if (this.branches.has(name))
        return json(422, { message: "Reference already exists" });
      const from = String(body.sha).replace("head:", "");
      this.branches.set(name, new Map(this.files(from)));
      return json(201, { ref: body.ref });
    }
    if ((m = /^\/git\/trees\/(.+)$/.exec(rest))) {
      const [kind, branch, ...dir] = m[1].split(":");
      const files = this.branches.get(branch);
      if (!files) return json(404, { message: "Not Found" });
      const base = kind === "root" ? "" : `${dir.join(":")}/`;
      const tree = [...files]
        .filter(([p]) => p.startsWith(base))
        .map(([p, f]) => ({
          path: p.slice(base.length),
          type: "blob",
          sha: f.sha,
        }));
      return json(200, { sha: m[1], tree, truncated: false });
    }
    if ((m = /^\/git\/blobs\/(.+)$/.exec(rest))) {
      for (const files of this.branches.values()) {
        for (const f of files.values()) {
          if (f.sha === m[1])
            return json(200, {
              sha: f.sha,
              encoding: "base64",
              content: utf8ToBase64(f.content),
            });
        }
      }
      return json(404, { message: "Not Found" });
    }
    if ((m = /^\/contents\/?(.*)$/.exec(rest))) {
      const p = m[1];
      if (method === "GET") {
        const files = this.branches.get(ref);
        if (!files)
          return json(404, {
            message: this.branches.size
              ? "No commit found for the ref"
              : "This repository is empty.",
          });
        const f = files.get(p);
        if (f) {
          const size = new TextEncoder().encode(f.content).length;
          const large = size > this.largeFileLimit;
          return json(200, {
            type: "file",
            name: p.split("/").pop(),
            path: p,
            sha: f.sha,
            size,
            encoding: large ? "none" : "base64",
            // GitHub wraps base64 at 60 columns.
            content: large
              ? ""
              : utf8ToBase64(f.content).replace(/(.{60})/g, "$1\n"),
          });
        }
        const dir = p ? `${p}/` : "";
        const entries = new Map<string, { type: string; sha: string }>();
        for (const [fp, f] of files) {
          if (!fp.startsWith(dir)) continue;
          const [head, ...tail] = fp.slice(dir.length).split("/");
          entries.set(
            head,
            tail.length
              ? { type: "dir", sha: `tree:${ref}:${dir}${head}` }
              : { type: "file", sha: f.sha }
          );
        }
        if (!entries.size) return json(404, { message: "Not Found" });
        return json(
          200,
          [...entries].map(([name, e]) => ({
            name,
            path: `${dir}${name}`,
            ...e,
          }))
        );
      }
      if (method === "PUT") {
        if (!this.canPush)
          return json(403, {
            message: "Resource not accessible by personal access token",
          });
        const branch = body.branch ?? this.defaultBranch;
        if (!this.branches.has(branch)) {
          if (this.branches.size === 0) this.branches.set(branch, new Map());
          else return json(404, { message: "Branch not found" });
        }
        const files = this.branches.get(branch)!;
        const existing = files.get(p);
        if (existing && !body.sha)
          return json(422, {
            message: 'Invalid request.\n\n"sha" wasn\'t supplied.',
          });
        if (existing && body.sha !== existing.sha)
          return json(409, { message: `${p} does not match ${body.sha}` });
        if (!existing && body.sha) return json(404, { message: "Not Found" });
        const content = base64ToUtf8(body.content);
        const sha = newSha(content);
        files.set(p, { content, sha });
        return json(existing ? 200 : 201, { content: { path: p, sha } });
      }
    }
    return json(404, { message: "Not Found" });
  };
}
