import { base64ToUtf8, gitBlobSha, utf8Length, utf8ToBase64 } from "./encoding";
import { RemoteChange, SyncError, SyncRemote } from "./remote";

export const GITHUB_API = "https://api.github.com";
export const GITHUB_API_VERSION = "2022-11-28";

export interface GitHubTarget {
  owner: string;
  repo: string;
  branch: string;
  /** Folder inside the repository, without leading or trailing slashes. */
  folder: string;
  token: string;
}

export interface GitHubRemoteOptions {
  fetch?: typeof fetch;
  apiBase?: string;
  /** Waits before retrying a rate-limited request (tests replace it). */
  sleep?: (ms: number) => Promise<void>;
  /** Longest wait for a rate limit before giving up with "rate-limited". */
  maxRateLimitWaitMs?: number;
}

/** Files up to this many UTF-8 bytes go inline in the tree; larger ones as blobs. */
export const INLINE_CONTENT_LIMIT = 512 * 1024;
/** Tries when the branch moves between reading the head and updating it. */
const REF_ATTEMPTS = 5;
/** Retries of one request after a short rate-limit wait. */
const RATE_LIMIT_RETRIES = 2;

interface Head {
  commit: string;
  tree: string;
}

const NAME_RE = /^[A-Za-z0-9_.-]{1,100}$/;

/** Cleans and validates user input. Throws SyncError "invalid-config". */
export const normaliseTarget = (t: GitHubTarget): GitHubTarget => {
  const owner = t.owner.trim();
  const repo = t.repo.trim().replace(/\.git$/, "");
  const branch = t.branch.trim() || "main";
  const folder = t.folder
    .trim()
    .replace(/^\/+|\/+$/g, "")
    .replace(/\/{2,}/g, "/");
  const token = t.token.trim();
  if (!NAME_RE.test(owner))
    throw new SyncError("invalid-config", "Enter the repository owner.");
  if (!NAME_RE.test(repo))
    throw new SyncError("invalid-config", "Enter the repository name.");
  if (!/^[^\s~^:?*[\\]+$/.test(branch) || branch.includes("..")) {
    throw new SyncError("invalid-config", "The branch name is not valid.");
  }
  if (folder.split("/").some((s) => s === "." || s === "..")) {
    throw new SyncError("invalid-config", "The folder name is not valid.");
  }
  if (!token) throw new SyncError("invalid-config", "Enter the access token.");
  return { owner, repo, branch, folder, token };
};

const encodePath = (path: string) =>
  path.split("/").filter(Boolean).map(encodeURIComponent).join("/");

interface ContentFile {
  type: "file" | "dir" | string;
  name: string;
  path: string;
  sha: string;
  size?: number;
  content?: string;
  encoding?: string;
}

/**
 * SyncRemote over the GitHub REST API (Contents, Git trees, Git blobs and
 * refs). Uses fetch directly. The token is sent only in the Authorization
 * header to api.github.com and is never logged.
 */
export class GitHubRemote implements SyncRemote {
  private readonly target: GitHubTarget;
  private readonly fetchImpl: typeof fetch;
  private readonly apiBase: string;
  private readonly sleep: (ms: number) => Promise<void>;
  private readonly maxWaitMs: number;
  private prepared: Promise<void> | null = null;
  /** Tail of the write queue. */
  private writeQueue: Promise<unknown> = Promise.resolve();
  /** Folder files at the last head this instance listed or committed. */
  private known: { commit: string; files: Map<string, string> } | null = null;

  constructor(target: GitHubTarget, options: GitHubRemoteOptions = {}) {
    this.target = normaliseTarget(target);
    this.fetchImpl = options.fetch ?? ((...args) => fetch(...args));
    this.apiBase = options.apiBase ?? GITHUB_API;
    this.sleep =
      options.sleep ?? ((ms) => new Promise((r) => setTimeout(r, ms)));
    this.maxWaitMs = options.maxRateLimitWaitMs ?? 60_000;
  }

  private refPath() {
    return `heads/${encodePath(this.target.branch)}`;
  }

  private repoUrl(suffix = "") {
    const { owner, repo } = this.target;
    return `${this.apiBase}/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}${suffix}`;
  }

  private fullPath(path: string) {
    return this.target.folder ? `${this.target.folder}/${path}` : path;
  }

  private async request(
    url: string,
    init: RequestInit = {},
    allow: number[] = []
  ): Promise<{ status: number; body: unknown }> {
    for (let attempt = 0; ; attempt++) {
      const { res, body } = await this.send(url, init);
      if (res.ok || allow.includes(res.status))
        return { status: res.status, body };
      const error = this.toError(res, body);
      const wait = this.rateLimitWait(res);
      if (
        error.kind === "rate-limited" &&
        attempt < RATE_LIMIT_RETRIES &&
        wait !== null &&
        wait <= this.maxWaitMs
      ) {
        await this.sleep(wait);
        continue;
      }
      throw error;
    }
  }

  private async send(url: string, init: RequestInit) {
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      throw new SyncError(
        "offline",
        "You are offline. Sync will run when you are back online."
      );
    }
    let res: Response;
    try {
      res = await this.fetchImpl(url, {
        ...init,
        cache: "no-store",
        headers: {
          Accept: "application/vnd.github+json",
          Authorization: `Bearer ${this.target.token}`,
          "X-GitHub-Api-Version": GITHUB_API_VERSION,
          ...(init.body ? { "Content-Type": "application/json" } : {}),
          ...(init.headers as Record<string, string> | undefined),
        },
      });
    } catch {
      throw new SyncError(
        "offline",
        "Could not reach GitHub. Check your connection."
      );
    }
    const text = await res.text();
    let body: unknown = text;
    try {
      body = text ? JSON.parse(text) : null;
    } catch {
      // Keep the raw text.
    }
    return { res, body };
  }

  /**
   * How long GitHub asks us to wait, in ms: `retry-after` (secondary limits)
   * or the primary limit's reset time. Null when it does not say.
   */
  private rateLimitWait(res: Response): number | null {
    const retryAfter = Number(res.headers.get("retry-after"));
    if (retryAfter > 0) return retryAfter * 1000;
    if (res.headers.get("x-ratelimit-remaining") === "0") {
      const reset = Number(res.headers.get("x-ratelimit-reset"));
      if (reset > 0) return Math.max(1000, reset * 1000 - Date.now());
    }
    return null;
  }

  private toError(res: Response, body: unknown): SyncError {
    const message =
      body && typeof body === "object" && "message" in body
        ? String((body as { message: unknown }).message)
        : "";
    const remaining = res.headers.get("x-ratelimit-remaining");
    if (
      res.status === 429 ||
      (res.status === 403 && (remaining === "0" || /rate limit/i.test(message)))
    ) {
      const reset = Number(res.headers.get("x-ratelimit-reset"));
      const when =
        reset > 0
          ? ` Try again after ${new Date(reset * 1000).toLocaleTimeString()}.`
          : " Try again in a few minutes.";
      return new SyncError(
        "rate-limited",
        `GitHub rate limit reached.${when}`,
        res.status
      );
    }
    switch (res.status) {
      case 401:
        return new SyncError(
          "auth",
          "GitHub rejected the token. It may be mistyped, expired or revoked.",
          401
        );
      case 403:
        return new SyncError(
          "forbidden",
          "The token cannot access this repository. Give it Contents read and write on this repository.",
          403
        );
      case 404:
        return new SyncError(
          "not-found",
          "Repository not found. Check the owner and name, and that the token was given access to it.",
          404
        );
      case 409:
        return new SyncError("conflict", "The file changed on GitHub.", 409);
      case 422:
        if (/sha/i.test(message)) {
          return new SyncError("conflict", "The file changed on GitHub.", 422);
        }
        return new SyncError(
          "unknown",
          `GitHub refused the request: ${message || "invalid request"}.`,
          422
        );
      default:
        if (res.status >= 500) {
          return new SyncError(
            "server",
            `GitHub had a problem (${res.status}). Try again later.`,
            res.status
          );
        }
        return new SyncError(
          "unknown",
          `GitHub returned ${res.status}${message ? `: ${message}` : ""}.`,
          res.status
        );
    }
  }

  /**
   * Checks that the repository exists and is reachable, and creates the
   * branch from the default branch when it is missing. Runs once per instance.
   */
  prepare(): Promise<void> {
    if (!this.prepared) {
      this.prepared = this.doPrepare().catch((error) => {
        this.prepared = null;
        throw error;
      });
    }
    return this.prepared;
  }

  private async doPrepare() {
    const { body: repo } = await this.request(this.repoUrl());
    const info = repo as {
      default_branch?: string;
      permissions?: { push?: boolean };
    };
    if (info.permissions && info.permissions.push === false) {
      throw new SyncError(
        "forbidden",
        "The token can read this repository but not write to it. Give it Contents read and write.",
        403
      );
    }
    const branchRes = await this.request(
      this.repoUrl(`/branches/${encodeURIComponent(this.target.branch)}`),
      {},
      [404]
    );
    if (branchRes.status !== 404) return;

    const base = info.default_branch;
    if (!base || base === this.target.branch) return; // Empty repository: the first write creates it.
    const refRes = await this.request(
      this.repoUrl(`/git/ref/heads/${encodeURIComponent(base)}`),
      {},
      [404, 409]
    );
    if (refRes.status !== 200) return; // Empty repository.
    const sha = (refRes.body as { object?: { sha?: string } }).object?.sha;
    if (!sha) return;
    await this.request(
      this.repoUrl("/git/refs"),
      {
        method: "POST",
        body: JSON.stringify({ ref: `refs/heads/${this.target.branch}`, sha }),
      },
      [422] // Created meanwhile by another device.
    );
  }

  /** Verifies access without writing anything. Returns a short description. */
  async testConnection(): Promise<string> {
    const { body } = await this.request(this.repoUrl());
    const info = body as {
      full_name?: string;
      private?: boolean;
      permissions?: { push?: boolean };
    };
    if (info.permissions && info.permissions.push === false) {
      throw new SyncError(
        "forbidden",
        "The token can read this repository but not write to it. Give it Contents read and write.",
        403
      );
    }
    const visibility = info.private ? "private" : "public";
    const warning = info.private
      ? ""
      : " It is public: anyone can read your training data. A private repository is recommended.";
    return `Connected to ${info.full_name ?? `${this.target.owner}/${this.target.repo}`} (${visibility}).${warning}`;
  }

  /** The branch head, or null when the branch (or the repository) is empty. */
  private async head(): Promise<Head | null> {
    const ref = await this.request(
      this.repoUrl(`/git/ref/${this.refPath()}`),
      {},
      [404, 409]
    );
    if (ref.status !== 200) return null;
    const commit = (ref.body as { object?: { sha?: string } }).object?.sha;
    if (!commit) return null;
    const res = await this.request(this.repoUrl(`/git/commits/${commit}`));
    const tree = (res.body as { tree?: { sha?: string } }).tree?.sha;
    if (!tree)
      throw new SyncError(
        "unknown",
        "GitHub returned a commit without a tree."
      );
    return { commit, tree };
  }

  /** Every file under the folder at one commit: path to blob sha. */
  private async folderFiles(head: Head): Promise<Map<string, string>> {
    const files = new Map<string, string>();
    let treeSha = head.tree;
    for (const segment of this.target.folder.split("/").filter(Boolean)) {
      const res = await this.request(this.repoUrl(`/git/trees/${treeSha}`));
      const entry = (
        res.body as { tree?: { path: string; type: string; sha: string }[] }
      ).tree?.find((e) => e.path === segment && e.type === "tree");
      if (!entry) return files;
      treeSha = entry.sha;
    }

    const tree = await this.request(
      this.repoUrl(`/git/trees/${treeSha}?recursive=1`)
    );
    const body = tree.body as {
      tree?: { path: string; type: string; sha: string }[];
      truncated?: boolean;
    };
    if (!body.truncated) {
      for (const e of body.tree ?? []) {
        if (e.type === "blob") files.set(e.path, e.sha);
      }
      return files;
    }
    // Very large folders: list the two known sub folders directly.
    for (const dir of ["records", "games"]) {
      const res = await this.request(
        this.repoUrl(
          `/contents/${encodePath(this.fullPath(dir))}?ref=${head.commit}`
        ),
        {},
        [404]
      );
      if (res.status === 404 || !Array.isArray(res.body)) continue;
      for (const e of res.body as ContentFile[]) {
        if (e.type === "file") files.set(`${dir}/${e.name}`, e.sha);
      }
    }
    return files;
  }

  async list(): Promise<Map<string, string>> {
    await this.prepare();
    const head = await this.head();
    if (!head) {
      this.known = null;
      return new Map();
    }
    const files = await this.folderFiles(head);
    this.known = { commit: head.commit, files };
    return new Map(files);
  }

  async read(path: string): Promise<{ content: string; sha: string } | null> {
    await this.prepare();
    const res = await this.request(
      this.repoUrl(
        `/contents/${encodePath(this.fullPath(path))}?ref=${encodeURIComponent(this.target.branch)}`
      ),
      {},
      [404]
    );
    if (res.status === 404) return null;
    const file = res.body as ContentFile;
    if (!file || file.type !== "file") return null;
    if (file.encoding === "base64" && file.content) {
      return { content: base64ToUtf8(file.content), sha: file.sha };
    }
    if (file.size === 0) return { content: "", sha: file.sha };
    // Files over 1 MB come back without content: fetch the blob by sha.
    const blob = await this.request(this.repoUrl(`/git/blobs/${file.sha}`));
    const b = blob.body as { content?: string; encoding?: string };
    if (b.encoding !== "base64" || typeof b.content !== "string") {
      throw new SyncError("unknown", `Could not read ${path} from GitHub.`);
    }
    return { content: base64ToUtf8(b.content), sha: file.sha };
  }

  /**
   * Writes many files in one commit with the Git Data API: read the branch
   * head, check that every change's sha still matches the file at that head,
   * create one tree on top of the head's tree (text inline, big files as
   * blobs), one commit, and move the branch with force=false. When the branch
   * moved in between, the ref update fails and the whole thing is redone on
   * the new head; a file that changed there is a conflict for the caller.
   * Commits go through a queue one at a time.
   */
  commit(
    changes: RemoteChange[],
    message: string
  ): Promise<Map<string, string>> {
    const run = this.writeQueue.then(() => this.doCommit(changes, message));
    this.writeQueue = run.catch(() => undefined);
    return run;
  }

  /** One file, one commit. Kept for callers outside the engine. */
  async write(
    path: string,
    content: string,
    sha: string | null,
    message: string
  ): Promise<string> {
    const shas = await this.commit([{ path, content, sha }], message);
    return shas.get(path) as string;
  }

  private async doCommit(
    changes: RemoteChange[],
    message: string
  ): Promise<Map<string, string>> {
    await this.prepare();
    const result = new Map<string, string>();
    if (!changes.length) return result;
    const newShas = new Map<string, string>();
    for (const c of changes) newShas.set(c.path, await gitBlobSha(c.content));
    /** Blobs created for big files, kept across retries. */
    const blobs = new Map<string, string>();
    let pending = changes;

    for (let attempt = 0; attempt < REF_ATTEMPTS; attempt++) {
      const head = await this.head();
      if (!head) {
        // Empty repository or missing branch: the Git Data API refuses to
        // work on an empty repository, so the first file goes through the
        // Contents API, which creates the branch; the rest follow in a batch.
        const [first, ...rest] = pending;
        result.set(first.path, await this.putContents(first, message));
        this.known = null;
        pending = rest;
        if (!pending.length) return result;
        continue;
      }

      const current =
        this.known?.commit === head.commit
          ? this.known.files
          : await this.folderFiles(head);
      const stale = pending
        .filter((c) => (current.get(c.path) ?? null) !== c.sha)
        .map((c) => c.path);
      if (stale.length) {
        this.known = { commit: head.commit, files: current };
        throw new SyncError(
          "conflict",
          stale.length === 1
            ? `${stale[0]} changed on GitHub.`
            : `${stale.length} files changed on GitHub.`,
          409,
          stale
        );
      }

      const entries: Record<string, string>[] = [];
      for (const c of pending) {
        const entry = {
          path: this.fullPath(c.path),
          mode: "100644",
          type: "blob",
        };
        if (utf8Length(c.content) <= INLINE_CONTENT_LIMIT) {
          entries.push({ ...entry, content: c.content });
          continue;
        }
        let sha = blobs.get(c.path);
        if (!sha) {
          const res = await this.request(this.repoUrl("/git/blobs"), {
            method: "POST",
            body: JSON.stringify({
              content: utf8ToBase64(c.content),
              encoding: "base64",
            }),
          });
          sha = (res.body as { sha?: string }).sha;
          if (!sha)
            throw new SyncError(
              "unknown",
              `GitHub did not confirm the upload of ${c.path}.`
            );
          blobs.set(c.path, sha);
          newShas.set(c.path, sha);
        }
        entries.push({ ...entry, sha });
      }

      const tree = await this.request(this.repoUrl("/git/trees"), {
        method: "POST",
        body: JSON.stringify({ base_tree: head.tree, tree: entries }),
      });
      const treeSha = (tree.body as { sha?: string }).sha;
      const commit = await this.request(this.repoUrl("/git/commits"), {
        method: "POST",
        body: JSON.stringify({
          message,
          tree: treeSha,
          parents: [head.commit],
        }),
      });
      const commitSha = (commit.body as { sha?: string }).sha;
      if (!treeSha || !commitSha)
        throw new SyncError("unknown", "GitHub did not confirm the commit.");

      const update = await this.request(
        this.repoUrl(`/git/refs/${this.refPath()}`),
        {
          method: "PATCH",
          body: JSON.stringify({ sha: commitSha, force: false }),
        },
        [409, 422] // Not a fast forward: the branch moved meanwhile.
      );
      if (update.status === 409 || update.status === 422) continue;

      const files = new Map(current);
      for (const c of pending) {
        const sha = newShas.get(c.path) as string;
        files.set(c.path, sha);
        result.set(c.path, sha);
      }
      this.known = { commit: commitSha, files };
      return result;
    }
    throw new SyncError(
      "conflict",
      "The branch kept changing on GitHub; will retry later."
    );
  }

  /** Creates one file with the Contents API (only for an empty branch). */
  private async putContents(change: RemoteChange, message: string) {
    if (change.sha !== null) {
      throw new SyncError(
        "conflict",
        `${change.path} changed on GitHub.`,
        409,
        [change.path]
      );
    }
    const res = await this.request(
      this.repoUrl(`/contents/${encodePath(this.fullPath(change.path))}`),
      {
        method: "PUT",
        body: JSON.stringify({
          message,
          content: utf8ToBase64(change.content),
          branch: this.target.branch,
        }),
      }
    ).catch((error) => {
      if (error instanceof SyncError && error.kind === "conflict")
        throw new SyncError(error.kind, error.message, error.status, [
          change.path,
        ]);
      throw error;
    });
    const sha = (res.body as { content?: { sha?: string } }).content?.sha;
    if (!sha)
      throw new SyncError(
        "unknown",
        `GitHub did not confirm the write of ${change.path}.`
      );
    return sha;
  }
}
