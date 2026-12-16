#!/usr/bin/env python3
"""Clean-room inventory: which files of the working tree derive from Chesskit.

Method (docs/RUST_MIGRATION.md section 1.1), read-only git against the fork point:

  1. status per path (git diff -M50% --name-status BASE HEAD), unchanged check
  2. line sharing on non-trivial lines (trimmed, 14+ characters, not import,
     comment or "} from" lines): for a modified file the share of its lines also
     present in its fork-point version, for an added file the share of its lines
     present anywhere in the fork-point tree (openings.ts and the lockfile
     excluded), with the two upstream files that contribute most
  3. blame: for a modified file the share of current lines that git blame
     attributes to a commit reachable from BASE
  4. replaced: a path with verdict D or R (or decided derived by hand) whose
     clean-room replacement is recorded, i.e. named in docs/cleanroom/log/*.md or
     in the "# replaced" comment lines of derived-files.txt, gets the status
     "replaced" (verdict X, the evidence keeps the fork-point verdict as
     "path_verdict"). It no longer counts as derived and stays off the denylist.
  5. verdict: U (byte identical) or M with 50 percent or more shared lines: D
     (derived). M below 50 percent: R (derived, mostly rewritten). A with 20
     percent or more shared lines: B (borderline, decided by hand, see
     MANUAL below). Otherwise N (new).

Usage:
  python3 scripts/cleanroom/inventory.py [--base 9622d50] [--head HEAD]
                                         [--out docs/cleanroom]

Writes <out>/inventory.json (evidence per file, counts, commits) and
<out>/derived-files.txt: the "#" comment lines already in the file are kept
as they are, followed by one path per line for every ACTIVE derived file (not
replaced). After Phase A that is no path at all. Skip the comments with
`grep -v '^#' derived-files.txt | xargs rm -rf --`. Prints a summary.
"""
import argparse
import json
import os
import re
import subprocess
import sys
from collections import Counter, defaultdict

# Verdicts decided by hand in the plan (section 1.1, "Borderline cases").
# "derived" means the file joins the denylist, "keep" means it does not.
MANUAL = {
    "src/sections/settings/engine.tsx": ("B", "derived",
        "engine select block repeats the select code of deleted upstream dialogs; rewrite in A11"),
    "src/lib/errors.ts": ("B", "derived",
        "same signature as the deleted upstream logErrorToSentry; trivial, rewrite in A3"),
    "src/sections/settings/about.tsx": ("B", "keep",
        "shares only a link to the Chesskit repository and target/rel attributes"),
    "src/sections/ladder/BotMark.tsx": ("B", "keep",
        "shared lines are pieceSet atom reads and style keys"),
    "src/data/openings.ts": ("G", "keep",
        "path from upstream, content regenerated from lichess-org/chess-openings (CC0)"),
    "src/lib/engine/uciEngine.test.ts": ("B", "derived",
        "found by the similarity scan (A0): its sendCommandsToWorker mock copies the upstream "
        "function from src/lib/engine/worker.ts (about 15 lines); the file tests a derived module "
        "and is replaced with A6"),
    "src/lib/bots/maia/encoding.ts": ("T", "derived",
        "header says it derives from CSSLab maia-platform-frontend (GPL-3.0) and maia3 (AGPL-3.0)"),
}
IGNORED_PREFIXES = ("public/", "docs/", ".claude/", ".hallmark/", "out/", ".next", "node_modules/")
SHARE_EXCLUDE = {"src/data/openings.ts", "package-lock.json"}
BLAME_RULE_R = 25  # percent: below this a derived-mostly-rewritten file may be scrubbed


def git(*args, check=True, text=True):
    r = subprocess.run(["git", *args], capture_output=True, text=text, check=False)
    if check and r.returncode != 0:
        raise RuntimeError("git %s failed: %s" % (" ".join(args), r.stderr.strip()))
    return r.stdout


def ignored(path):
    return path.startswith(IGNORED_PREFIXES)


def nontrivial_lines(text):
    out = []
    for raw in text.splitlines():
        s = raw.strip()
        if len(s) < 14:
            continue
        if s.startswith(("import ", "//", "/*", "*", "} from")):
            continue
        out.append(s)
    return out


def expand_braces(token):
    m = re.search(r"\{([^{}]*)\}", token)
    if not m:
        return [token]
    out = []
    for alt in m.group(1).split(","):
        out.extend(expand_braces(token[:m.start()] + alt.strip() + token[m.end():]))
    return out


def replaced_paths(out_dir, candidates, all_paths):
    """Paths among `candidates` whose replacement is recorded in the clean-room
    logs or in the "# replaced" comments of derived-files.txt. A log may name a
    path in full, with braces ("a/{b,c}.ts"), shortened (".../dir/file.tsx") or by
    its file name alone when that name is unique in the tree."""
    texts = []
    log_dir = os.path.join(out_dir, "log")
    if os.path.isdir(log_dir):
        for name in sorted(os.listdir(log_dir)):
            if name.endswith(".md"):
                with open(os.path.join(log_dir, name), encoding="utf-8") as f:
                    texts.append(f.read())
    denylist = os.path.join(out_dir, "derived-files.txt")
    if os.path.exists(denylist):
        with open(denylist, encoding="utf-8") as f:
            texts.append("\n".join(l[1:] for l in f.read().splitlines() if l.startswith("#")))
    tokens = set()
    for text in texts:
        for raw in re.findall(r"[A-Za-z0-9_@./{},-]+", text):
            for t in expand_braces(raw):
                t = t.rstrip(".,")
                if t.startswith("..."):
                    t = t[3:]
                elif t.startswith("./"):
                    t = t[2:]
                t = t.lstrip("/")
                if t:
                    tokens.add(t)
    names = Counter(os.path.basename(p) for p in all_paths)
    found = set()
    for p in candidates:
        for t in tokens:
            if p == t or (p.endswith("/" + t) and ("/" in t or names[t] == 1)):
                found.add(p)
                break
    return found


def blob_text(rev, path):
    r = subprocess.run(["git", "show", "%s:%s" % (rev, path)], capture_output=True)
    if r.returncode != 0:
        return None
    try:
        return r.stdout.decode("utf-8")
    except UnicodeDecodeError:
        return None


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--base", default="9622d50")
    ap.add_argument("--head", default="HEAD")
    ap.add_argument("--out", default="docs/cleanroom")
    args = ap.parse_args()

    os.chdir(git("rev-parse", "--show-toplevel").strip())
    base = git("rev-parse", args.base).strip()
    head = git("rev-parse", args.head).strip()

    base_files = [p for p in git("ls-tree", "-r", "--name-only", base).splitlines() if p]
    head_files = [p for p in git("ls-tree", "-r", "--name-only", head).splitlines() if p]
    # The lockfile is generated from package.json: not a source file, not counted.
    head_files = [p for p in head_files if not ignored(p) and p != "package-lock.json"]
    base_blob = dict(
        (p, b) for b, p in (
            (line.split()[2], line.split("\t", 1)[1])
            for line in git("ls-tree", "-r", base).splitlines())
    )
    head_blob = dict(
        (line.split("\t", 1)[1], line.split()[2])
        for line in git("ls-tree", "-r", head).splitlines())

    # Rename detection at 50 percent, as in the plan.
    status = {}
    for line in git("diff", "-M50%", "--name-status", base, head).splitlines():
        parts = line.split("\t")
        code = parts[0][0]
        if code == "R":
            status[parts[2]] = ("R", parts[1])
        elif code == "C":
            status[parts[2]] = ("C", parts[1])
        elif code in "AMD":
            status[parts[1]] = (code, None)
    # Evidence of the "no rename, no copy" claim for src and scripts.
    moved = git("diff", "-M20%", "-C20%", "--find-copies-harder", "--name-status", base, head,
                "--", "src", "scripts")
    moved_lines = [l for l in moved.splitlines() if l[:1] in "RC"]

    # Fork-point line index: line -> {path: count} for the share of added files.
    line_index = defaultdict(set)
    base_lines = {}
    for p in base_files:
        if p in SHARE_EXCLUDE or ignored(p):
            continue
        t = blob_text(base, p)
        if t is None:
            continue
        ls = nontrivial_lines(t)
        base_lines[p] = set(ls)
        for s in set(ls):
            line_index[s].add(p)

    # Commits reachable from base, for blame.
    base_commits = set(git("rev-list", base).split())

    files = {}
    for path in sorted(head_files):
        st, src = status.get(path, (None, None))
        in_base = path in base_blob
        rec = {"path": path}
        unchanged = in_base and base_blob[path] == head_blob.get(path)
        if unchanged:
            t = blob_text(head, path)
            rec.update(status="U", verdict="D", note="byte identical to the fork point",
                       total_lines=len(t.splitlines()) if t is not None else 0)
            files[path] = rec
            continue
        text = blob_text(head, path)
        cur = nontrivial_lines(text) if text is not None else []
        rec["total_lines"] = len(text.splitlines()) if text is not None else 0
        if in_base:
            old = base_lines.get(path)
            if old is None:
                old = set(nontrivial_lines(blob_text(base, path) or ""))
            shared = sum(1 for s in cur if s in old)
            pct = round(100.0 * shared / len(cur)) if cur else 0
            # blame
            up = 0
            total = 0
            out = git("blame", "--porcelain", head, "--", path, check=False)
            for ln in out.splitlines():
                m = re.match(r"^([0-9a-f]{40}) \d+ \d+", ln)
                if m:
                    total += 1
                    if m.group(1) in base_commits:
                        up += 1
            bpct = round(100.0 * up / total) if total else 0
            rec.update(status="M", shared_pct=pct, blame_pct=bpct, lines=len(cur),
                       verdict="D" if pct >= 50 else "R")
        else:
            contrib = Counter()
            shared = 0
            for s in cur:
                if s in line_index:
                    shared += 1
                    for p in line_index[s]:
                        contrib[p] += 1
            pct = round(100.0 * shared / len(cur)) if cur else 0
            rec.update(status="A", shared_pct=pct, lines=len(cur),
                       top_upstream=[[p, n] for p, n in contrib.most_common(2)],
                       verdict="B" if pct >= 20 else "N")
        if path in MANUAL:
            v, disp, why = MANUAL[path]
            rec.update(verdict=v, decision=disp, note=why)
        files[path] = rec

    # Which paths count as derived (the denylist).
    def derived(rec):
        v = rec["verdict"]
        if v in ("D", "R"):
            return True
        return rec.get("decision") == "derived"

    # A derived path whose clean-room replacement is recorded is "replaced".
    for p in replaced_paths(args.out, [p for p, r in files.items() if derived(r)], head_files):
        files[p].update(path_verdict=files[p]["verdict"], verdict="X", decision="replaced")
    denylist = sorted(p for p, r in files.items() if derived(r))

    def count(pred):
        sel = [r for r in files.values() if pred(r)]
        return len(sel), sum(1 for r in sel if r["path"].startswith("src/"))

    lines_src = lambda pred: sum(r.get("lines", 0) for r in files.values()
                                 if pred(r) and r["path"].startswith("src/"))
    summary = {
        "base": base, "head": head,
        "files_total": len(files),
        "D": count(lambda r: r["verdict"] == "D"),
        "R": count(lambda r: r["verdict"] == "R"),
        "X": count(lambda r: r["verdict"] == "X"),
        "G": count(lambda r: r["verdict"] == "G"),
        "B": count(lambda r: r["verdict"] == "B"),
        "T": count(lambda r: r["verdict"] == "T"),
        "N": count(lambda r: r["verdict"] == "N"),
        "nontrivial_lines_src": {
            "D": lines_src(lambda r: r["verdict"] == "D"),
            "R": lines_src(lambda r: r["verdict"] == "R"),
            "N": lines_src(lambda r: r["verdict"] == "N"),
            "B": lines_src(lambda r: r["verdict"] == "B"),
            "T": lines_src(lambda r: r["verdict"] == "T"),
        },
        "total_lines_src": {
            v: sum(r.get("total_lines", 0) for r in files.values()
                   if r["verdict"] == v and r["path"].startswith("src/"))
            for v in ("D", "R", "X", "G", "B", "T", "N")},
        "R_lines_blamed_upstream_src": sum(
            round(r["lines"] * r["blame_pct"] / 100.0) for r in files.values()
            if r["verdict"] == "R" and r["path"].startswith("src/")),
        "status_counts": dict(Counter(r["status"] for r in files.values())),
        "base_files_missing_at_head": sorted(
            p for p in base_files if not ignored(p) and p not in head_blob),
        "renames_or_copies_in_src_scripts": moved_lines,
        "scrub_candidates_R_below_%d_blame" % BLAME_RULE_R: sorted(
            r["path"] for r in files.values()
            if r["verdict"] == "R" and r.get("blame_pct", 100) < BLAME_RULE_R),
        "full_rewrite_R_at_or_above_%d_blame" % BLAME_RULE_R: sorted(
            r["path"] for r in files.values()
            if r["verdict"] == "R" and r.get("blame_pct", 100) >= BLAME_RULE_R),
        "denylist_size": len(denylist),
    }

    os.makedirs(args.out, exist_ok=True)
    with open(os.path.join(args.out, "inventory.json"), "w") as f:
        json.dump({"summary": summary, "files": [files[p] for p in sorted(files)]},
                  f, indent=1, sort_keys=False)
        f.write("\n")
    # Keep the committed comment lines (the record of what was replaced and when).
    path = os.path.join(args.out, "derived-files.txt")
    comments = []
    if os.path.exists(path):
        with open(path, encoding="utf-8") as f:
            comments = [l for l in f.read().splitlines() if l.startswith("#")]
    with open(path, "w") as f:
        f.write("\n".join(comments + denylist) + "\n")

    print(json.dumps({k: v for k, v in summary.items()
                      if k not in ("base_files_missing_at_head",)}, indent=1))
    print("missing at head (deleted since the fork):", len(summary["base_files_missing_at_head"]))


if __name__ == "__main__":
    sys.exit(main())
