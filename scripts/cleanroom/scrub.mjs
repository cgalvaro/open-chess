#!/usr/bin/env node
// Scrub-and-refill for derived files whose blame share is below 25 percent
// (docs/RUST_MIGRATION.md section 2, "Two rewrite strategies").
//
// The rule: remove every line that git blame attributes to a commit reachable
// from the fork point, plus every line whose normalised edit similarity to a
// line of the fork-point version of the same file is 0.6 or more; leave one
// `/* CLEANROOM GAP n: spec §x */` marker per run of removed lines.
//
// Two modes, because the clean copy has no .git:
//
//   plan   (run in the repository; reads git; writes line numbers only, never
//           any upstream text, so the plan is safe to carry into the copy)
//     node scripts/cleanroom/scrub.mjs plan --files a.tsx,b.tsx \
//          --out docs/cleanroom/scrub/A10.json [--base 9622d50] [--spec "A10 §3"]
//
//   apply  (run in the clean copy, or anywhere with --root)
//     node scripts/cleanroom/scrub.mjs --plan docs/cleanroom/scrub/A10.json [--root DIR]
//
//   stats  (dry run of plan, prints per-file numbers)
//     node scripts/cleanroom/scrub.mjs stats --files a.tsx,b.tsx
//
// The plan records the sha256 of each file as planned; apply refuses a file
// that differs, so a plan cannot be applied to the wrong version.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

const SIMILARITY = 0.6;
const args = process.argv.slice(2);
const mode = ["plan", "stats"].includes(args[0]) ? args[0] : "apply";
const opt = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 && args[i + 1] !== undefined ? args[i + 1] : fallback;
};
const git = (...a) => execFileSync("git", a, { encoding: "utf8", maxBuffer: 1 << 28 });
const sha = (t) => createHash("sha256").update(t).digest("hex");

const normalise = (s) => s.trim().replace(/\s+/g, " ");

/** Normalised edit similarity in [0, 1]: 1 - levenshtein / max length. */
export const similarity = (a, b) => {
  if (a === b) return 1;
  const max = Math.max(a.length, b.length);
  if (max === 0) return 1;
  if (Math.abs(a.length - b.length) / max > 1 - SIMILARITY) return 0;
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(
        prev[j] + 1,
        cur[j - 1] + 1,
        prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)
      );
    }
    prev = cur;
  }
  return 1 - prev[b.length] / max;
};

const commentFor = (path, text) =>
  /\.(md|html)$/.test(path)
    ? `<!-- ${text} -->`
    : /\.(py|sh|ya?ml)$/.test(path)
      ? `# ${text}`
      : `/* ${text} */`;

const planFile = (path, base, specLabel) => {
  const content = readFileSync(path, "utf8");
  const lines = content.split("\n");
  const baseSet = new Set(base.commits);
  // line numbers (1-based) blamed to a commit reachable from the fork point
  const blamed = new Set();
  const out = git("blame", "--porcelain", "HEAD", "--", path);
  for (const l of out.split("\n")) {
    const m = /^([0-9a-f]{40}) \d+ (\d+)/.exec(l);
    if (m && baseSet.has(m[1])) blamed.add(Number(m[2]));
  }
  let forkLines = [];
  try {
    forkLines = git("show", `${base.rev}:${path}`).split("\n").map(normalise).filter((s) => s.length >= 8);
  } catch {
    /* no fork-point version */
  }
  const forkSet = new Set(forkLines);
  const drop = [];
  let byBlame = 0;
  let bySimilar = 0;
  lines.forEach((raw, idx) => {
    const n = idx + 1;
    const s = normalise(raw);
    if (blamed.has(n)) {
      drop.push(n);
      byBlame++;
      return;
    }
    if (s.length < 8) return;
    if (forkSet.has(s) || forkLines.some((f) => similarity(s, f) >= SIMILARITY)) {
      drop.push(n);
      bySimilar++;
    }
  });
  // gaps: runs of dropped lines, and blank lines between two dropped runs
  const dropSet = new Set(drop);
  const gaps = [];
  let i = 0;
  while (i < lines.length) {
    if (!dropSet.has(i + 1)) {
      i++;
      continue;
    }
    let j = i;
    while (j + 1 < lines.length && dropSet.has(j + 2)) j++;
    gaps.push({ n: gaps.length + 1, from: i + 1, to: j + 1, spec: specLabel });
    i = j + 1;
  }
  return {
    path,
    sha256: sha(content),
    lines: lines.length,
    dropped: drop.length,
    byBlame,
    bySimilar,
    gaps,
  };
};

if (mode === "plan" || mode === "stats") {
  const files = (opt("files", "") || "").split(",").filter(Boolean);
  if (!files.length) throw new Error("--files a,b,c is required");
  const rev = opt("base", "9622d50");
  const base = { rev, commits: git("rev-list", rev).split("\n").filter(Boolean) };
  const spec = opt("spec", "spec");
  const plans = files.map((f) => planFile(f, base, spec));
  for (const p of plans) {
    console.log(
      `${p.path}: ${p.dropped}/${p.lines} lines dropped (${p.byBlame} blamed, ${p.bySimilar} similar), ${p.gaps.length} gaps`
    );
  }
  if (mode === "plan") {
    const out = opt("out", "");
    if (!out) throw new Error("--out is required");
    mkdirSync(dirname(out), { recursive: true });
    writeFileSync(
      out,
      JSON.stringify({ base: rev, similarity: SIMILARITY, files: plans }, null, 1) + "\n"
    );
    console.log(`wrote ${out}`);
  }
} else {
  const planPath = opt("plan", "");
  if (!planPath) throw new Error("--plan <file.json> is required");
  const root = opt("root", process.cwd());
  const plan = JSON.parse(readFileSync(planPath, "utf8"));
  for (const f of plan.files) {
    const full = join(root, f.path);
    const content = readFileSync(full, "utf8");
    if (sha(content) !== f.sha256) {
      throw new Error(`${f.path} differs from the planned version; re-plan it`);
    }
    const lines = content.split("\n");
    const result = [];
    let cursor = 1;
    for (const gap of f.gaps) {
      while (cursor < gap.from) result.push(lines[cursor++ - 1]);
      const indent = /^\s*/.exec(lines[gap.from - 1])[0];
      result.push(`${indent}${commentFor(f.path, `CLEANROOM GAP ${gap.n}: ${gap.spec}`)}`);
      cursor = gap.to + 1;
    }
    while (cursor <= lines.length) result.push(lines[cursor++ - 1]);
    writeFileSync(full, result.join("\n"));
    console.log(`${f.path}: ${f.gaps.length} gaps`);
  }
}
