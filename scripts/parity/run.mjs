#!/usr/bin/env node
// npm run parity -- <item|all> [more items]: runs the parity suite for items.
//   PARITY_ADAPTER=old|new  force an adapter (default: new when it exists)
//   PARITY_STRICT=1         exact number equality instead of 1e-9
import { spawnSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const items = process.argv.slice(2).filter((a) => !a.startsWith("-"));
const filters = items.length === 0 || items.includes("all") ? [] : items.map((i) => `parity/${i}/`);
const vitest = join(root, "node_modules", "vitest", "vitest.mjs");
const r = spawnSync(process.execPath, [vitest, "run", "--config", "vitest.parity.config.ts", ...filters], {
  cwd: root,
  stdio: "inherit",
  env: { ...process.env, TZ: "UTC" },
});
process.exit(r.status ?? 1);
