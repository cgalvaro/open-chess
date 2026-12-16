// Records goldens from the CURRENT code: runs parity/adapters/<item>.old.ts
// over the fixtures and writes parity/golden/<item>.json.
//
//   npm run parity:record -- <item|all>
//
// Deterministic: the clock, ids, locale and time zone are pinned inside the
// adapters; keys are sorted; the file holds the commit it ran at and a hash of
// the source files behind the adapter. Running it twice on the same tree gives
// byte-identical files (checked by `npm run parity:record -- all --check`).
process.env.TZ = "UTC";

import { spawnSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  GOLDEN,
  FIXTURES,
  ROOT,
  gitHead,
  jsonView,
  sha256,
  sourceHash,
  stableStringify,
} from "../../parity/lib/common";
import { fixtureFiles } from "./manifest";

/**
 * Each adapter runs in its own process, as each parity test runs in its own
 * vitest module context: module state (the sound cache, the storage
 * connection, the engine counters) never leaks from one item to the next.
 */
const runChild = async (item: string, outFile: string) => {
  const mod = (await import(`../../parity/adapters/${item}.old`)) as {
    run: () => Promise<unknown>;
    sources: string[];
  };
  const data = jsonView(await mod.run());
  writeFileSync(outFile, JSON.stringify({ data, sources: mod.sources }));
};

const runIsolated = (item: string): { data: unknown; sources: string[] } => {
  const dir = mkdtempSync(join(tmpdir(), "parity-record-"));
  const outFile = join(dir, `${item}.json`);
  try {
    const tsx = join(ROOT, "node_modules", "tsx", "dist", "cli.mjs");
    const r = spawnSync(
      process.execPath,
      [tsx, join(ROOT, "scripts/parity/record.ts"), "--child", item, outFile],
      {
        cwd: ROOT,
        stdio: ["ignore", "inherit", "inherit"],
        env: { ...process.env, TZ: "UTC" },
      }
    );
    if (r.status !== 0)
      throw new Error(`recording ${item} failed (exit ${r.status})`);
    return JSON.parse(readFileSync(outFile, "utf8")) as {
      data: unknown;
      sources: string[];
    };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
};

const main = async () => {
  const childAt = process.argv.indexOf("--child");
  if (childAt >= 0)
    return runChild(process.argv[childAt + 1], process.argv[childAt + 2]);
  const args = process.argv.slice(2).filter((a) => !a.startsWith("--"));
  const check = process.argv.includes("--check");
  const all = readdirSync(join(ROOT, "parity/adapters"))
    .filter((f) => f.endsWith(".old.ts"))
    .map((f) => f.replace(".old.ts", ""))
    .sort();
  const items = args.length === 0 || args.includes("all") ? all : args;
  for (const i of items)
    if (!all.includes(i))
      throw new Error(
        `no adapter parity/adapters/${i}.old.ts (have ${all.join(", ")})`
      );

  // The fixtures must be the committed set.
  const manifestPath = join(FIXTURES, "MANIFEST.json");
  if (!existsSync(manifestPath))
    throw new Error(
      "parity/fixtures/MANIFEST.json missing: run scripts/parity/manifest.ts"
    );
  const manifest = JSON.parse(readFileSync(manifestPath, "utf8")) as {
    files: { path: string; sha256: string }[];
  };
  const have = new Map(fixtureFiles().map((f) => [f.path, f.sha256]));
  const bad = manifest.files
    .filter((f) => have.get(f.path) !== f.sha256)
    .map((f) => f.path);
  if (bad.length || have.size !== manifest.files.length) {
    throw new Error(
      `fixtures differ from MANIFEST.json (${bad.slice(0, 5).join(", ") || "file list changed"}). Refusing to record.`
    );
  }
  const fixturesHash = sha256(
    manifest.files.map((f) => `${f.path}:${f.sha256}`).join("\n")
  );

  mkdirSync(GOLDEN, { recursive: true });
  const commit = gitHead();
  const results: string[] = [];
  for (const item of items) {
    const t = Date.now();
    const mod = runIsolated(item);
    const data = mod.data;
    const golden = {
      item,
      adapter: `parity/adapters/${item}.old.ts`,
      recordedAt: commit,
      sourceHash: sourceHash(
        mod.sources.flatMap((s) =>
          s.endsWith(".ts") || s.endsWith(".tsx") ? [s] : listDir(s)
        )
      ),
      fixturesHash,
      data,
    };
    const path = join(GOLDEN, `${item}.json`);
    if (check) {
      // The commit moves with every commit, so the check keeps the recorded
      // one and compares everything else byte for byte (data, source hash,
      // fixtures hash).
      const previous = existsSync(path) ? readFileSync(path, "utf8") : "";
      if (previous)
        golden.recordedAt = (
          JSON.parse(previous) as { recordedAt: string }
        ).recordedAt;
      const text = stableStringify(golden) + "\n";
      results.push(
        `${item}: ${previous === text ? `identical (recorded at ${golden.recordedAt})` : "DIFFERENT"}`
      );
      if (previous !== text) process.exitCode = 1;
    } else {
      const text = stableStringify(golden) + "\n";
      writeFileSync(path, text);
      results.push(
        `${item}: ${(text.length / 1024).toFixed(0)} KB in ${((Date.now() - t) / 1000).toFixed(1)} s`
      );
    }
  }
  console.log(results.join("\n"));
};

const listDir = (rel: string): string[] => {
  const abs = join(ROOT, rel);
  if (!existsSync(abs)) return [];
  return readdirSync(abs).map((f) => join(rel, f));
};

main().then(
  () => process.exit(process.exitCode ?? 0),
  (e) => {
    console.error(e);
    process.exit(1);
  }
);
