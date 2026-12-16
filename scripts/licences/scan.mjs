#!/usr/bin/env node
// Licence scan of the packages that reach the production bundle.
//
//   node scripts/licences/scan.mjs [--json] [--quiet]
//
// Walks package-lock.json from the root package's production dependencies
// (dependencies, optionalDependencies and installed peerDependencies, then
// theirs, transitively) with Node's module resolution, reads each installed
// package.json for its licence and, when the field is missing, the package's
// licence file. Prints a table and a count per licence, and exits 1 when a
// copyleft licence (GPL, AGPL, LGPL, MPL, EPL, CDDL, EUPL, SSPL, CC-BY-SA) or an
// unknown licence is found outside the allow-list below. Dev dependencies are
// never walked: they do not reach `out/`.

import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";

const ROOT = resolve(import.meta.dirname, "..", "..");
const args = new Set(process.argv.slice(2));

// Build-time tools that sit in the production graph but never reach `out/`.
// Matching is by package name; a trailing "*" matches a scope prefix.
const ALLOW = [
  {
    match: "sharp",
    why: "optional build-time image tool of next; images are unoptimised, nothing from it is in out/",
  },
  {
    match: "@img/*",
    why: "libvips and sharp native binaries (LGPL-3.0 parts), optional, build time only",
  },
  {
    match: "eslint-plugin-deprecation",
    why: "lint tool, dev only",
  },
];

// Licences settled by reading a package's files by hand, used only when
// neither the package.json field nor a licence file gives an answer.
const MANUAL = {};

const COPYLEFT =
  /\b(A?GPL|LGPL|MPL|EPL|CDDL|EUPL|SSPL|CC-BY-SA)\b|GNU (AFFERO |LESSER |LIBRARY )?GENERAL PUBLIC|MOZILLA PUBLIC|ECLIPSE PUBLIC|COMMON DEVELOPMENT AND DISTRIBUTION|EUROPEAN UNION PUBLIC|SERVER SIDE PUBLIC|SHARE-?ALIKE/i;

const readJson = (path) => JSON.parse(readFileSync(path, "utf8"));

const lock = readJson(join(ROOT, "package-lock.json"));
const entries = lock.packages ?? {};

const nameOf = (path) => path.slice(path.lastIndexOf("node_modules/") + 13);

// Node resolution inside the lockfile tree: from the requiring package's
// folder, look in its node_modules, then in each parent's, then at the root.
const resolveDep = (fromPath, dep) => {
  let base = fromPath;
  for (;;) {
    const candidate = base
      ? `${base}/node_modules/${dep}`
      : `node_modules/${dep}`;
    if (entries[candidate]) return candidate;
    if (!base) return null;
    const cut = base.lastIndexOf("/node_modules/");
    base = cut === -1 ? "" : base.slice(0, cut);
  }
};

const reached = new Map(); // lockfile path -> set of reasons
const queue = [""];
const seen = new Set([""]);
while (queue.length) {
  const from = queue.shift();
  const entry = entries[from] ?? {};
  const deps = {
    ...(entry.dependencies ?? {}),
    ...(entry.optionalDependencies ?? {}),
  };
  for (const peer of Object.keys(entry.peerDependencies ?? {})) deps[peer] = "";
  for (const dep of Object.keys(deps)) {
    const target = resolveDep(from, dep);
    if (!target) continue; // optional or peer dependency that is not in the tree
    if (!seen.has(target)) {
      seen.add(target);
      queue.push(target);
    }
    if (!reached.has(target)) reached.set(target, new Set());
  }
}

const normalise = (value) => {
  if (!value) return null;
  if (typeof value === "string") return value.trim();
  if (Array.isArray(value)) {
    const parts = value.map(normalise).filter(Boolean);
    return parts.length ? parts.join(" OR ") : null;
  }
  if (typeof value === "object" && value.type) return String(value.type).trim();
  return null;
};

const LICENCE_FILE = /^(licen[cs]e|copying|unlicen[cs]e)(\b|[._-])/i;

const classifyText = (text) => {
  const t = text.replace(/\s+/g, " ");
  if (/GNU AFFERO GENERAL PUBLIC/i.test(t)) return "AGPL (licence file)";
  if (/GNU LESSER GENERAL PUBLIC|GNU LIBRARY GENERAL PUBLIC/i.test(t))
    return "LGPL (licence file)";
  if (/GNU GENERAL PUBLIC/i.test(t)) return "GPL (licence file)";
  if (/Mozilla Public License/i.test(t)) return "MPL (licence file)";
  if (/Apache License,? Version 2\.0/i.test(t)) return "Apache-2.0";
  if (/Permission is hereby granted, free of charge/i.test(t)) return "MIT";
  if (
    /Permission to use, copy, modify, and\/or distribute this software for any purpose with or without fee is hereby granted, provided that/i.test(
      t
    )
  )
    return "ISC";
  if (
    /Permission to use, copy, modify, and\/or distribute this software for any purpose with or without fee is hereby granted\./i.test(
      t
    )
  )
    return "0BSD";
  if (/Redistribution and use in source and binary forms/i.test(t)) {
    return /endorse or promote products/i.test(t)
      ? "BSD-3-Clause"
      : "BSD-2-Clause";
  }
  if (
    /This is free and unencumbered software released into the public domain/i.test(
      t
    )
  )
    return "Unlicense";
  if (/CC0 1\.0|Creative Commons Zero/i.test(t)) return "CC0-1.0";
  return null;
};

const rows = [];
for (const path of [...reached.keys()].sort()) {
  const lockEntry = entries[path];
  const name = lockEntry.name ?? nameOf(path);
  const dir = join(ROOT, path);
  const installed = existsSync(join(dir, "package.json"));
  let licence = null;
  let source = "";
  let version = lockEntry.version ?? "";
  if (installed) {
    const pkg = readJson(join(dir, "package.json"));
    version = pkg.version ?? version;
    licence = normalise(pkg.license) ?? normalise(pkg.licenses);
    if (licence) source = "package.json";
    if (!licence || /^SEE LICEN[CS]E IN/i.test(licence)) {
      const files = readdirSync(dir).filter((f) => LICENCE_FILE.test(f));
      for (const file of files) {
        const found = classifyText(readFileSync(join(dir, file), "utf8"));
        if (found) {
          licence = found;
          source = `file ${file}`;
          break;
        }
      }
    }
  } else {
    licence = normalise(lockEntry.license);
    source = licence
      ? "lockfile (not installed on this platform)"
      : "not installed";
  }
  if (!licence && MANUAL[name]) {
    licence = MANUAL[name];
    source = "manual";
  }
  rows.push({
    name,
    version,
    licence: licence ?? "UNKNOWN",
    source,
    lockHasLicence: Boolean(lockEntry.license),
    installed,
  });
}

// An SPDX expression is copyleft when every OR-alternative contains a
// copyleft term ("MIT OR GPL-3.0" can be taken as MIT).
const isCopyleft = (expr) =>
  expr
    .replace(/[()]/g, " ")
    .split(/\s+OR\s+/i)
    .every((alt) => COPYLEFT.test(alt));

const allowFor = (name) =>
  ALLOW.find((a) =>
    a.match.endsWith("*")
      ? name.startsWith(a.match.slice(0, -1))
      : a.match === name
  );

const failures = [];
for (const row of rows) {
  const allow = allowFor(row.name);
  if (row.licence === "UNKNOWN" && row.installed) {
    row.status = "UNKNOWN";
    failures.push(row);
  } else if (row.licence !== "UNKNOWN" && isCopyleft(row.licence)) {
    if (allow) row.status = `allowed: ${allow.why}`;
    else {
      row.status = "COPYLEFT";
      failures.push(row);
    }
  } else if (allow) {
    row.status = `allow-listed tool: ${allow.why}`;
  } else {
    row.status = row.installed ? "ok" : "ok (not installed here)";
  }
}

if (args.has("--json")) {
  console.log(JSON.stringify({ rows, failures }, null, 2));
} else {
  if (!args.has("--quiet")) {
    const w = (key) =>
      Math.min(
        48,
        Math.max(key.length, ...rows.map((r) => String(r[key]).length))
      );
    const cols = ["name", "version", "licence", "source"];
    const widths = cols.map(w);
    const line = (vals) =>
      vals.map((v, i) => String(v).padEnd(widths[i])).join("  ");
    console.log(line(cols) + "  status");
    for (const r of rows)
      console.log(line(cols.map((c) => r[c])) + "  " + r.status);
    console.log("");
  }
  const counts = {};
  for (const r of rows) counts[r.licence] = (counts[r.licence] ?? 0) + 1;
  console.log(`Packages reaching the production graph: ${rows.length}`);
  console.log(
    `Installed: ${rows.filter((r) => r.installed).length}, platform binaries not installed here: ${rows.filter((r) => !r.installed).length}`
  );
  const noLock = rows.filter((r) => !r.lockHasLicence);
  console.log(
    `Lockfile entry without a licence field: ${noLock.length}, resolved from installed files: ${noLock.filter((r) => r.installed && r.licence !== "UNKNOWN").length}`
  );
  console.log(
    `Resolved from a licence file: ${rows.filter((r) => r.source.startsWith("file")).length}, by hand: ${rows.filter((r) => r.source === "manual").length}`
  );
  console.log("Per licence:");
  for (const [lic, n] of Object.entries(counts).sort(
    (a, b) => b[1] - a[1] || a[0].localeCompare(b[0])
  ))
    console.log(`  ${String(n).padStart(4)}  ${lic}`);
  if (failures.length) {
    console.log("\nFAIL: copyleft or unknown licences outside the allow-list:");
    for (const f of failures)
      console.log(`  ${f.name}@${f.version}: ${f.licence} (${f.status})`);
  } else {
    console.log("\nOK: no copyleft or unknown licence outside the allow-list.");
  }
}
process.exit(failures.length ? 1 : 0);
