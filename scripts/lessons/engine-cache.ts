// A JSON file cache in front of the engine, keyed by position, depth and
// options. It only speeds up repeated runs; delete the file to start fresh.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import type { Engine } from "./verify-core";
import type { SearchResult } from "./stockfish";

export const DEFAULT_CACHE_FILE =
  "node_modules/.cache/chess-daro/lesson-engine-cache.json";

export class CachedEngine implements Engine {
  private cache: Record<string, SearchResult> = {};
  private dirty = false;
  hits = 0;
  misses = 0;

  constructor(
    private inner: Engine,
    private file: string | null,
    private salt: string
  ) {
    if (file && existsSync(file)) {
      try {
        this.cache = JSON.parse(readFileSync(file, "utf8"));
      } catch {
        this.cache = {};
      }
    }
  }

  async search(
    fen: string,
    depth: number,
    opts: { multiPv?: number; searchmoves?: string[] } = {}
  ): Promise<SearchResult> {
    const key = [
      this.salt,
      fen,
      depth,
      opts.multiPv ?? 1,
      (opts.searchmoves ?? []).join(","),
    ].join("|");
    const hit = this.cache[key];
    if (hit) {
      this.hits++;
      return hit;
    }
    this.misses++;
    const result = await this.inner.search(fen, depth, opts);
    this.cache[key] = result;
    this.dirty = true;
    return result;
  }

  save() {
    if (!this.file || !this.dirty) return;
    mkdirSync(dirname(this.file), { recursive: true });
    writeFileSync(this.file, JSON.stringify(this.cache));
    this.dirty = false;
  }
}
