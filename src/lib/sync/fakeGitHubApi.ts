// A small in-memory imitation of the GitHub REST endpoints the sync uses
// (repository, branches, refs, commits, trees, blobs and contents), exposed as
// a fetch function. It keeps real commits, trees and refs, so ref updates
// that are not fast forwards fail as they do on GitHub. Test-only.
import { createHash } from "node:crypto";
import { base64ToUtf8, utf8ToBase64 } from "./encoding";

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

export interface FakeCall {
  method: string;
  url: string;
  headers: Record<string, string>;
  body?: unknown;
}

type Snapshot = Map<string, { content: string; sha: string }>;

const sha1 = (data: string | Uint8Array) =>
  createHash("sha1").update(data).digest("hex");

/** Real git blob sha, computed independently of the client's helper. */
export const fakeBlobSha = (content: string) => {
  const body = Buffer.from(content, "utf8");
  return sha1(Buffer.concat([Buffer.from(`blob ${body.length}\0`), body]));
};

let counter = 0;

export class FakeGitHubApi {
  readonly owner: string;
  readonly repo: string;
  readonly token: string;
  readonly defaultBranch: string;
  readonly isPrivate: boolean;
  readonly canPush: boolean;
  /** Root tree sha -> every file in it. */
  trees = new Map<string, Snapshot>();
  commits = new Map<
    string,
    { tree: string; parents: string[]; message: string }
  >();
  /** Branch -> commit sha. */
  refs = new Map<string, string>();
  blobs = new Map<string, string>();
  calls: FakeCall[] = [];
  /** Respond with this status to the next request matching the predicate. */
  failNext: {
    match: (c: FakeCall) => boolean;
    status: number;
    headers?: Record<string, string>;
    body?: unknown;
  } | null = null;
  /** Runs before each request is handled, e.g. to simulate another device. */
  onRequest: ((call: FakeCall) => void | Promise<void>) | null = null;
  /** Content size above which the contents API omits the content (1 MB on GitHub). */
  largeFileLimit = 1024 * 1024;
  /** Report recursive trees as truncated, as GitHub does for huge trees. */
  truncateTrees = false;

  constructor(opts: FakeApiOptions = {}) {
    this.owner = opts.owner ?? "me";
    this.repo = opts.repo ?? "chess-data";
    this.token = opts.token ?? "github_pat_TEST";
    this.defaultBranch = opts.defaultBranch ?? "main";
    this.isPrivate = opts.private ?? true;
    this.canPush = opts.canPush ?? true;
    if (!opts.empty) {
      this.commitFiles(this.defaultBranch, { "README.md": "# data\n" }, "init");
    }
  }

  private storeTree(files: Snapshot) {
    const sha = sha1(
      `tree ${JSON.stringify([...files].map(([p, f]) => [p, f.sha]).sort())}`
    );
    this.trees.set(sha, files);
    return sha;
  }

  private storeCommit(tree: string, parents: string[], message: string) {
    const sha = sha1(`commit ${tree} ${parents.join(",")} ${++counter}`);
    this.commits.set(sha, { tree, parents, message });
    return sha;
  }

  private snapshotOf(commit: string | undefined): Snapshot | undefined {
    const c = commit ? this.commits.get(commit) : undefined;
    return c ? this.trees.get(c.tree) : undefined;
  }

  /** Branch -> files at its head. */
  get branches(): Map<string, Snapshot> {
    return new Map(
      [...this.refs].map(([b, c]) => [b, this.snapshotOf(c) ?? new Map()])
    );
  }

  files(branch = this.defaultBranch): Snapshot {
    return this.snapshotOf(this.refs.get(branch)) ?? new Map();
  }

  /** Commits on the branch (first-parent history), newest first. */
  history(branch = this.defaultBranch) {
    const out: { sha: string; message: string }[] = [];
    let sha = this.refs.get(branch);
    while (sha) {
      const c = this.commits.get(sha)!;
      out.push({ sha, message: c.message });
      sha = c.parents[0];
    }
    return out;
  }

  /** Commits files straight to a branch, as another device would. */
  commitFiles(
    branch: string,
    files: Record<string, string>,
    message = "other device"
  ) {
    const next: Snapshot = new Map(this.files(branch));
    for (const [p, content] of Object.entries(files)) {
      const sha = fakeBlobSha(content);
      this.blobs.set(sha, content);
      next.set(p, { content, sha });
    }
    const parent = this.refs.get(branch);
    const commit = this.storeCommit(
      this.storeTree(next),
      parent ? [parent] : [],
      message
    );
    this.refs.set(branch, commit);
    return commit;
  }

  private isAncestor(ancestor: string, of: string) {
    const seen = new Set<string>();
    const stack = [of];
    while (stack.length) {
      const sha = stack.pop()!;
      if (sha === ancestor) return true;
      if (seen.has(sha)) continue;
      seen.add(sha);
      stack.push(...(this.commits.get(sha)?.parents ?? []));
    }
    return false;
  }

  /** Resolves `<root tree>` or `<root tree>:<dir>` to the files under it. */
  private treeEntries(id: string, recursive: boolean) {
    const [root, ...rest] = id.split(":");
    const files = this.trees.get(root);
    if (!files) return null;
    const dir = rest.join(":");
    const base = dir ? `${dir}/` : "";
    const entries = new Map<string, { type: string; sha: string }>();
    for (const [p, f] of files) {
      if (!p.startsWith(base)) continue;
      const rel = p.slice(base.length);
      const parts = rel.split("/");
      if (recursive) {
        for (let i = 1; i < parts.length; i++) {
          const sub = parts.slice(0, i).join("/");
          entries.set(sub, { type: "tree", sha: `${root}:${base}${sub}` });
        }
        entries.set(rel, { type: "blob", sha: f.sha });
      } else if (parts.length > 1) {
        entries.set(parts[0], {
          type: "tree",
          sha: `${root}:${base}${parts[0]}`,
        });
      } else {
        entries.set(rel, { type: "blob", sha: f.sha });
      }
    }
    return [...entries].map(([path, e]) => ({ path, mode: "100644", ...e }));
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
    const call: FakeCall = { method, url: url.toString(), headers, body };
    this.calls.push(call);
    await this.onRequest?.(call);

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
    const isEmpty = this.refs.size === 0;
    const writing = method !== "GET";
    if (writing && !this.canPush)
      return json(403, {
        message: "Resource not accessible by personal access token",
      });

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
      const commit = this.refs.get(m[1]);
      if (!commit) return json(404, { message: "Branch not found" });
      return json(200, {
        name: m[1],
        commit: {
          sha: commit,
          commit: { tree: { sha: this.commits.get(commit)!.tree } },
        },
      });
    }
    if ((m = /^\/git\/ref\/heads\/(.+)$/.exec(rest)) && method === "GET") {
      if (isEmpty) return json(409, { message: "Git Repository is empty." });
      const commit = this.refs.get(m[1]);
      if (!commit) return json(404, { message: "Not Found" });
      return json(200, {
        ref: `refs/heads/${m[1]}`,
        object: { sha: commit, type: "commit" },
      });
    }
    if ((m = /^\/git\/refs\/heads\/(.+)$/.exec(rest)) && method === "PATCH") {
      const current = this.refs.get(m[1]);
      if (!current) return json(422, { message: "Reference does not exist" });
      if (!this.commits.has(body.sha))
        return json(422, { message: "Object does not exist" });
      if (!body.force && !this.isAncestor(current, body.sha))
        return json(422, { message: "Update is not a fast forward" });
      this.refs.set(m[1], body.sha);
      return json(200, {
        ref: `refs/heads/${m[1]}`,
        object: { sha: body.sha, type: "commit" },
      });
    }
    if (rest === "/git/refs" && method === "POST") {
      const name = String(body.ref).replace("refs/heads/", "");
      if (this.refs.has(name))
        return json(422, { message: "Reference already exists" });
      if (!this.commits.has(body.sha))
        return json(422, { message: "Object does not exist" });
      this.refs.set(name, body.sha);
      return json(201, { ref: body.ref, object: { sha: body.sha } });
    }
    if ((m = /^\/git\/commits\/(.+)$/.exec(rest)) && method === "GET") {
      const c = this.commits.get(m[1]);
      if (!c) return json(404, { message: "Not Found" });
      return json(200, {
        sha: m[1],
        tree: { sha: c.tree },
        parents: c.parents.map((sha) => ({ sha })),
        message: c.message,
      });
    }
    if (rest === "/git/commits" && method === "POST") {
      if (isEmpty) return json(409, { message: "Git Repository is empty." });
      if (!this.trees.has(body.tree))
        return json(422, { message: "Tree not found" });
      const parents = (body.parents ?? []) as string[];
      if (parents.some((p) => !this.commits.has(p)))
        return json(422, { message: "Parent not found" });
      const sha = this.storeCommit(body.tree, parents, body.message);
      return json(201, { sha, tree: { sha: body.tree } });
    }
    if (rest === "/git/trees" && method === "POST") {
      // GitHub refuses the Git Data API on an empty repository.
      if (isEmpty) return json(409, { message: "Git Repository is empty." });
      const base = body.base_tree ? this.trees.get(body.base_tree) : new Map();
      if (!base) return json(422, { message: "base_tree not found" });
      const next: Snapshot = new Map(base);
      for (const e of body.tree as {
        path: string;
        sha?: string | null;
        content?: string;
      }[]) {
        if (e.sha === null) {
          next.delete(e.path);
        } else if (typeof e.content === "string") {
          const sha = fakeBlobSha(e.content);
          this.blobs.set(sha, e.content);
          next.set(e.path, { content: e.content, sha });
        } else {
          const content = e.sha ? this.blobs.get(e.sha) : undefined;
          if (content === undefined)
            return json(422, { message: "Blob not found" });
          next.set(e.path, { content, sha: e.sha! });
        }
      }
      const sha = this.storeTree(next);
      return json(201, { sha, truncated: false });
    }
    if (rest === "/git/blobs" && method === "POST") {
      if (isEmpty) return json(409, { message: "Git Repository is empty." });
      const content =
        body.encoding === "base64" ? base64ToUtf8(body.content) : body.content;
      const sha = fakeBlobSha(content);
      this.blobs.set(sha, content);
      return json(201, { sha });
    }
    if ((m = /^\/git\/trees\/(.+)$/.exec(rest)) && method === "GET") {
      const recursive = url.searchParams.get("recursive") === "1";
      const tree = this.treeEntries(m[1], recursive);
      if (!tree) return json(404, { message: "Not Found" });
      return json(200, {
        sha: m[1],
        tree: this.truncateTrees && recursive ? tree.slice(0, 1) : tree,
        truncated: this.truncateTrees && recursive,
      });
    }
    if ((m = /^\/git\/blobs\/(.+)$/.exec(rest)) && method === "GET") {
      const content = this.blobs.get(m[1]);
      if (content === undefined) return json(404, { message: "Not Found" });
      return json(200, {
        sha: m[1],
        encoding: "base64",
        content: utf8ToBase64(content),
      });
    }
    if ((m = /^\/contents\/?(.*)$/.exec(rest))) {
      const p = m[1];
      if (method === "GET") {
        const ref = url.searchParams.get("ref") ?? this.defaultBranch;
        const commit = this.refs.get(ref) ?? ref;
        const files = this.snapshotOf(commit);
        if (!files)
          return json(404, {
            message: isEmpty
              ? "This repository is empty."
              : "No commit found for the ref",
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
        const root = this.commits.get(commit)!.tree;
        const entries = this.treeEntries(p ? `${root}:${p}` : root, false);
        if (!entries?.length) return json(404, { message: "Not Found" });
        return json(
          200,
          entries.map((e) => ({
            name: e.path,
            path: p ? `${p}/${e.path}` : e.path,
            type: e.type === "tree" ? "dir" : "file",
            sha: e.sha,
          }))
        );
      }
      if (method === "PUT") {
        const branch = body.branch ?? this.defaultBranch;
        if (!this.refs.has(branch) && !isEmpty)
          return json(404, { message: "Branch not found" });
        const existing = this.files(branch).get(p);
        if (existing && !body.sha)
          return json(422, {
            message: 'Invalid request.\n\n"sha" wasn\'t supplied.',
          });
        if (existing && body.sha !== existing.sha)
          return json(409, { message: `${p} does not match ${body.sha}` });
        if (!existing && body.sha) return json(404, { message: "Not Found" });
        const content = base64ToUtf8(body.content);
        this.commitFiles(branch, { [p]: content }, body.message);
        return json(existing ? 200 : 201, {
          content: { path: p, sha: fakeBlobSha(content) },
        });
      }
    }
    return json(404, { message: "Not Found" });
  };
}
