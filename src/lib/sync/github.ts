import { base64ToUtf8, utf8ToBase64 } from "./encoding";
import { SyncError, SyncRemote } from "./remote";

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
  private prepared: Promise<void> | null = null;
  /** Tail of the write queue. */
  private writeQueue: Promise<unknown> = Promise.resolve();

  constructor(target: GitHubTarget, options: GitHubRemoteOptions = {}) {
    this.target = normaliseTarget(target);
    this.fetchImpl = options.fetch ?? ((...args) => fetch(...args));
    this.apiBase = options.apiBase ?? GITHUB_API;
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
    if (res.ok || allow.includes(res.status))
      return { status: res.status, body };
    throw this.toError(res, body);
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

  async list(): Promise<Map<string, string>> {
    await this.prepare();
    const files = new Map<string, string>();
    const { folder, branch } = this.target;
    const ref = `ref=${encodeURIComponent(branch)}`;

    let treeSha: string | null = null;
    if (!folder) {
      const res = await this.request(
        this.repoUrl(`/branches/${encodeURIComponent(branch)}`),
        {},
        [404]
      );
      if (res.status === 404) return files;
      treeSha =
        (res.body as { commit?: { commit?: { tree?: { sha?: string } } } })
          .commit?.commit?.tree?.sha ?? null;
    } else {
      const parts = folder.split("/");
      const name = parts.pop() as string;
      const parent = parts.join("/");
      const res = await this.request(
        this.repoUrl(
          `/contents${parent ? `/${encodePath(parent)}` : ""}?${ref}`
        ),
        {},
        [404]
      );
      if (res.status === 404 || !Array.isArray(res.body)) return files;
      const entry = (res.body as ContentFile[]).find(
        (e) => e.name === name && e.type === "dir"
      );
      treeSha = entry?.sha ?? null;
    }
    if (!treeSha) return files;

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
        this.repoUrl(`/contents/${encodePath(this.fullPath(dir))}?${ref}`),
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
   * GitHub documents that the Contents API must be used serially: parallel
   * commits to one branch conflict with each other even for different files.
   * Reads stay parallel; writes go through this queue one at a time.
   */
  write(
    path: string,
    content: string,
    sha: string | null,
    message: string
  ): Promise<string> {
    const run = this.writeQueue.then(() =>
      this.doWrite(path, content, sha, message)
    );
    this.writeQueue = run.catch(() => undefined);
    return run;
  }

  private async doWrite(
    path: string,
    content: string,
    sha: string | null,
    message: string
  ): Promise<string> {
    await this.prepare();
    const body: Record<string, string> = {
      message,
      content: utf8ToBase64(content),
      branch: this.target.branch,
    };
    if (sha) body.sha = sha;
    const res = await this.request(
      this.repoUrl(`/contents/${encodePath(this.fullPath(path))}`),
      { method: "PUT", body: JSON.stringify(body) }
    );
    const newSha = (res.body as { content?: { sha?: string } }).content?.sha;
    if (!newSha)
      throw new SyncError(
        "unknown",
        `GitHub did not confirm the write of ${path}.`
      );
    return newSha;
  }
}
