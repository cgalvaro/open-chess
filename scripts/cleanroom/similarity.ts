// Fuzzy similarity scan: does a file of the working tree resemble a file of
// upstream Chesskit, in any commit of upstream history?
//
// Method (docs/RUST_MIGRATION.md section 1.1 and A0): lex each file into tokens
// (comments dropped, identifiers, string and number literals collapsed so a
// rename or a changed literal does not hide a copy), take k-grams of tokens,
// hash them, and keep a winnowed subset of the hashes (Schleimer, Wilkerson,
// Aiken 2003: the minimum hash of every window of w consecutive hashes, which
// guarantees that any shared run of at least k + w - 1 tokens is detected).
// A candidate is scored against every upstream blob by containment (the share
// of the candidate's fingerprints that occur in the upstream blob).
//
// Usage:
//   npx tsx scripts/cleanroom/similarity.ts [--upstream all|ref[,ref...]]
//       [--out docs/cleanroom/similarity-final.json] [--threshold 0.2]
//       [--min-matches 5] [--scope all|new] [--verdicts file.json]
//
// By default every file of HEAD is scanned (`--scope all`) against every
// `upstream/*` ref (`--upstream all`); hits are merged per file, keeping the
// highest-scoring upstream blob. `--scope new` skips the files the inventory
// lists as derived. `--verdicts` merges hand-written verdicts
// (a JSON object path -> { upstream, verdict, note }) into the report so the
// report can be regenerated without losing them.
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";

const K = 10; // tokens per k-gram
const W = 6; // winnowing window (in k-grams)
const EXTENSIONS = new Set([
  "ts", "tsx", "js", "jsx", "mjs", "cjs", "css", "py", "sh",
]);

const arg = (name: string, fallback: string): string => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : fallback;
};

const git = (...args: string[]): string =>
  execFileSync("git", args, { encoding: "utf8", maxBuffer: 1 << 28 });

// ---- lexer ---------------------------------------------------------------

const isIdStart = (c: string) => /[A-Za-z_$]/.test(c);
const isIdPart = (c: string) => /[A-Za-z0-9_$]/.test(c);
const KEYWORDS = new Set(
  (
    "async await break case catch class const continue default delete do else " +
    "enum export extends false finally for from function if import in instanceof " +
    "interface let new null of return static super switch this throw true try " +
    "type typeof undefined var void while yield def elif lambda pass"
  ).split(" ")
);

/** Token stream: keywords and punctuation kept, everything else collapsed. */
export const tokenize = (src: string, raw = false): string[] => {
  const out: string[] = [];
  const n = src.length;
  let i = 0;
  while (i < n) {
    const c = src[i];
    if (c === " " || c === "\t" || c === "\n" || c === "\r") {
      i++;
    } else if (c === "/" && src[i + 1] === "/") {
      while (i < n && src[i] !== "\n") i++;
    } else if (c === "#" && (i === 0 || src[i - 1] === "\n")) {
      while (i < n && src[i] !== "\n") i++; // python/shell comment
    } else if (c === "/" && src[i + 1] === "*") {
      i += 2;
      while (i < n && !(src[i] === "*" && src[i + 1] === "/")) i++;
      i += 2;
    } else if (c === '"' || c === "'") {
      const start = i;
      i++;
      while (i < n && src[i] !== c) {
        if (src[i] === "\\") i++;
        i++;
      }
      out.push(raw ? src.slice(start, i + 1) : "S");
      i++;
    } else if (c === "`") {
      i++;
      let depth = 0;
      while (i < n && !(src[i] === "`" && depth === 0)) {
        if (src[i] === "\\") i++;
        else if (src[i] === "$" && src[i + 1] === "{") {
          depth++;
          i++;
        } else if (src[i] === "}" && depth > 0) depth--;
        i++;
      }
      i++;
      out.push("S");
    } else if (/[0-9]/.test(c)) {
      const start = i;
      while (i < n && /[0-9A-Za-z_.]/.test(src[i])) i++;
      out.push(raw ? src.slice(start, i) : "N");
    } else if (isIdStart(c)) {
      let j = i + 1;
      while (j < n && isIdPart(src[j])) j++;
      const word = src.slice(i, j);
      out.push(raw || KEYWORDS.has(word) ? word : "I");
      i = j;
    } else {
      out.push(c);
      i++;
    }
  }
  return out;
};

// ---- fingerprints --------------------------------------------------------

const hashTokens = (t: string[], from: number): number => {
  let h = 2166136261;
  for (let i = from; i < from + K; i++) {
    const s = t[i];
    for (let j = 0; j < s.length; j++) {
      h ^= s.charCodeAt(j);
      h = Math.imul(h, 16777619);
    }
    h ^= 0x2c;
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
};

/** Winnowed fingerprint set of a token stream. */
export const fingerprints = (tokens: string[]): Set<number> => {
  const out = new Set<number>();
  const count = tokens.length - K + 1;
  if (count <= 0) return out;
  const hashes: number[] = [];
  for (let i = 0; i < count; i++) hashes.push(hashTokens(tokens, i));
  if (count <= W) {
    out.add(Math.min(...hashes));
    return out;
  }
  for (let i = 0; i + W <= count; i++) {
    let min = hashes[i];
    for (let j = i + 1; j < i + W; j++) if (hashes[j] <= min) min = hashes[j];
    out.add(min);
  }
  return out;
};

// ---- upstream corpus -----------------------------------------------------

interface UpBlob {
  blob: string;
  paths: string[];
  firstCommit: string;
  prints: Set<number>;
  raw: Set<number>;
}

const extOf = (p: string) => p.slice(p.lastIndexOf(".") + 1).toLowerCase();

const readBlobs = (blobs: string[]): Map<string, string> => {
  const r = spawnSync("git", ["cat-file", "--batch"], {
    input: blobs.join("\n") + "\n",
    maxBuffer: 1 << 30,
  });
  const buf = r.stdout;
  const result = new Map<string, string>();
  let pos = 0;
  while (pos < buf.length) {
    const nl = buf.indexOf(10, pos);
    if (nl < 0) break;
    const header = buf.subarray(pos, nl).toString().split(" ");
    if (header[1] === "missing") {
      pos = nl + 1;
      continue;
    }
    const size = Number(header[2]);
    result.set(header[0], buf.subarray(nl + 1, nl + 1 + size).toString("utf8"));
    pos = nl + 1 + size + 1;
  }
  return result;
};

const loadUpstream = (ref: string): { blobs: UpBlob[]; commits: number } => {
  const commits = git("rev-list", ref).split("\n").filter(Boolean);
  const byBlob = new Map<string, UpBlob>();
  // oldest first, so firstCommit is the commit that introduced the blob
  for (const commit of [...commits].reverse()) {
    for (const line of git("ls-tree", "-r", commit).split("\n")) {
      if (!line) continue;
      const [meta, path] = line.split("\t");
      const blob = meta.split(" ")[2];
      if (!EXTENSIONS.has(extOf(path))) continue;
      const hit = byBlob.get(blob);
      if (hit) {
        if (!hit.paths.includes(path)) hit.paths.push(path);
      } else {
        byBlob.set(blob, {
          blob, paths: [path], firstCommit: commit.slice(0, 7), prints: new Set(), raw: new Set(),
        });
      }
    }
  }
  const texts = readBlobs([...byBlob.keys()]);
  for (const b of byBlob.values()) {
    const text = texts.get(b.blob) ?? "";
    b.prints = fingerprints(tokenize(text));
    b.raw = fingerprints(tokenize(text, true));
  }
  return { blobs: [...byBlob.values()], commits: commits.length };
};

// ---- scan ----------------------------------------------------------------

interface Hit {
  file: string;
  fingerprints: number;
  /** Best upstream blob by normalised fingerprints. */
  upstream: string;
  upstreamPaths: string[];
  upstreamCommit: string;
  matched: number;
  containment: number;
  jaccard: number;
  /** Matches that survive with identifiers and literals kept (strong signal). */
  rawMatched: number;
  rawUpstream?: string;
  signal: string[];
  /** Upstream ref the best blob comes from, and the other refs that flag the file. */
  ref?: string;
  alsoFlaggedIn?: string[];
  verdict?: string;
  note?: string;
}

type Index = Map<number, number[]>;
const buildIndex = (blobs: UpBlob[], pick: (b: UpBlob) => Set<number>): Index => {
  const index: Index = new Map();
  blobs.forEach((b, bi) => {
    for (const h of pick(b)) {
      const list = index.get(h);
      if (list) list.push(bi);
      else index.set(h, [bi]);
    }
  });
  return index;
};

const bestBlob = (prints: Set<number>, index: Index): { bi: number; matched: number } => {
  const counts = new Map<number, number>();
  for (const h of prints) {
    for (const bi of index.get(h) ?? []) counts.set(bi, (counts.get(bi) ?? 0) + 1);
  }
  let best = -1;
  let matched = 0;
  for (const [bi, m] of counts) {
    if (m > matched) {
      matched = m;
      best = bi;
    }
  }
  return { bi: best, matched };
};

const hitsForRef = (
  upstreamRef: string,
  files: string[],
  p: { threshold: number; minMatches: number; rawMin: number }
) => {
  const { blobs, commits } = loadUpstream(upstreamRef);
  const index = buildIndex(blobs, (b) => b.prints);
  const rawIndex = buildIndex(blobs, (b) => b.raw);
  const hits: Hit[] = [];
  let scanned = 0;
  for (const file of files) {
    let text: string;
    try {
      text = readFileSync(file, "utf8");
    } catch {
      continue; // listed in HEAD, absent from the working tree
    }
    const prints = fingerprints(tokenize(text));
    if (prints.size < p.minMatches) continue;
    scanned++;
    const norm = bestBlob(prints, index);
    const rawPrints = fingerprints(tokenize(text, true));
    const raw = bestBlob(rawPrints, rawIndex);
    const structural =
      norm.bi >= 0 && norm.matched >= p.minMatches && norm.matched / prints.size >= p.threshold;
    const textual = raw.bi >= 0 && raw.matched >= p.rawMin;
    if (!structural && !textual) continue;
    const bi = structural ? norm.bi : raw.bi;
    const up = blobs[bi];
    const matched = structural ? norm.matched : bestBlob(prints, buildIndex([up], (b) => b.prints)).matched;
    const union = prints.size + up.prints.size - matched;
    hits.push({
      file,
      fingerprints: prints.size,
      upstream: up.paths[0],
      upstreamPaths: up.paths,
      upstreamCommit: up.firstCommit,
      matched,
      containment: Math.round((matched / prints.size) * 1000) / 1000,
      jaccard: Math.round((matched / union) * 1000) / 1000,
      rawMatched: raw.matched,
      rawUpstream: raw.bi >= 0 ? blobs[raw.bi].paths[0] : undefined,
      signal: [...(structural ? ["structure"] : []), ...(textual ? ["text"] : [])],
      ref: upstreamRef,
    });
  }
  return { hits, scanned, blobs: blobs.length, commits };
};

const main = () => {
  const outPath = arg("out", "docs/cleanroom/similarity-final.json");
  // A file is flagged when either signal fires:
  //  - structure: 20 percent or more of its normalised fingerprints occur in one
  //    upstream blob (and at least 5 do), which catches renamed copies;
  //  - text: at least 8 fingerprints occur in one upstream blob with identifiers
  //    and literals kept, which catches a copied block inside a longer file.
  const threshold = Number(arg("threshold", "0.2"));
  const minMatches = Number(arg("min-matches", "5"));
  const rawMin = Number(arg("raw-matches", "8"));
  const scope = arg("scope", "all");
  const verdictsPath = arg("verdicts", "docs/cleanroom/similarity-verdicts.json");

  const root = git("rev-parse", "--show-toplevel").trim();
  process.chdir(root);
  const head = git("rev-parse", "HEAD").trim();
  const upArg = arg("upstream", "all");
  const refs =
    upArg === "all"
      ? git("for-each-ref", "--format=%(refname:short)", "refs/remotes/upstream")
          .split("\n")
          .filter((r) => r && !r.endsWith("/HEAD"))
          .sort()
      : upArg.split(",").filter(Boolean);
  if (refs.length === 0) throw new Error("no upstream ref found; add the upstream remote and fetch it");

  // With `--scope new`, files the inventory lists as derived (verdict D or R)
  // are not candidates. The default scans everything, rewritten files included.
  const knownDerived = new Set<string>();
  if (scope !== "all") {
    if (existsSync("docs/cleanroom/inventory.json")) {
      const inv = JSON.parse(readFileSync("docs/cleanroom/inventory.json", "utf8"));
      for (const f of inv.files) if (f.verdict === "D" || f.verdict === "R") knownDerived.add(f.path);
    } else if (existsSync("docs/cleanroom/derived-files.txt")) {
      for (const p of readFileSync("docs/cleanroom/derived-files.txt", "utf8").split("\n")) {
        if (p && !p.startsWith("#")) knownDerived.add(p);
      }
    }
  }
  const files = git("ls-tree", "-r", "--name-only", "HEAD")
    .split("\n")
    .filter(Boolean)
    .filter((p) => EXTENSIONS.has(extOf(p)))
    .filter((p) => !/^(public|docs|\.claude|\.hallmark)\//.test(p))
    .filter((p) => scope === "all" || !knownDerived.has(p));

  const refReports: Record<string, unknown>[] = [];
  const best = new Map<string, Hit>();
  const flaggedIn = new Map<string, string[]>();
  let scanned = 0;
  for (const ref of refs) {
    const r = hitsForRef(ref, files, { threshold, minMatches, rawMin });
    scanned = Math.max(scanned, r.scanned);
    refReports.push({
      ref, tip: git("rev-parse", ref).trim(), commits: r.commits, blobs: r.blobs, flagged: r.hits.length,
    });
    for (const h of r.hits) {
      flaggedIn.set(h.file, [...(flaggedIn.get(h.file) ?? []), ref]);
      const cur = best.get(h.file);
      if (!cur || h.rawMatched > cur.rawMatched || (h.rawMatched === cur.rawMatched && h.containment > cur.containment)) {
        best.set(h.file, h);
      }
    }
  }
  const hits = [...best.values()];
  const commitsTotal = git("rev-list", ...refs).split("\n").filter(Boolean).length; // distinct commits
  for (const h of hits) {
    const also = (flaggedIn.get(h.file) ?? []).filter((r) => r !== h.ref);
    if (also.length) h.alsoFlaggedIn = also;
  }
  hits.sort(
    (a, b) => b.rawMatched - a.rawMatched || b.containment - a.containment || a.file.localeCompare(b.file)
  );

  const verdicts: Record<string, { verdict: string; note: string }> = existsSync(verdictsPath)
    ? JSON.parse(readFileSync(verdictsPath, "utf8"))
    : {};
  for (const h of hits) {
    const v = verdicts[h.file];
    if (v) {
      h.verdict = v.verdict;
      h.note = v.note;
    }
  }

  const report = {
    tool: "scripts/cleanroom/similarity.ts",
    head,
    upstreamRefs: refReports,
    upstreamCommitsTotal: commitsTotal,
    params: {
      k: K, window: W, structureThreshold: threshold, structureMinMatches: minMatches,
      textMinMatches: rawMin, scope,
      normalised: "identifiers, strings and numbers collapsed (structure); kept (text)",
    },
    scanned,
    flagged: hits.length,
    pending: hits.filter((h) => !h.verdict).map((h) => h.file),
    hits,
  };
  mkdirSync(dirname(outPath), { recursive: true });
  writeFileSync(outPath, JSON.stringify(report, null, 1) + "\n");
  console.log(
    `scanned ${scanned} files against ${refs.length} upstream refs (${commitsTotal} commits); ` +
      `${hits.length} flagged; ${report.pending.length} without verdict`
  );
  for (const h of hits.slice(0, 40)) {
    console.log(
      `${h.signal.join("+").padEnd(14)} ${String(h.rawMatched).padStart(3)} struct ${h.containment.toFixed(2)} ` +
        `${String(h.matched).padStart(3)}/${String(h.fingerprints).padEnd(4)} ${h.file}  <-  ${h.upstream}@${h.upstreamCommit}${h.verdict ? "  [" + h.verdict + "]" : ""}`
    );
  }
};

main();
