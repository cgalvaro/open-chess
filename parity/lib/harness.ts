/// <reference types="vite/client" />
// The parity test for one item: run an adapter (old or new) and compare its
// output with the golden recorded from the old code.
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { GOLDEN, ROOT, jsonView, readJson, stableStringify } from "./common";
import { POLICY, Rule, numbersMatch, rulesFor } from "./policy";

export interface Golden {
  item: string;
  recordedAt: string;
  adapter: string;
  sourceHash: string;
  fixturesHash: string;
  data: unknown;
}

export interface Difference {
  path: string;
  golden: unknown;
  actual: unknown;
}

/**
 * Walks golden and actual together. Everything is exact except the numeric
 * paths an item's rules loosen (parity/lib/policy.ts).
 */
export const compare = (golden: unknown, actual: unknown, rules: Rule[] = [], limit = 25): { count: number; first: Difference[] } => {
  const first: Difference[] = [];
  let count = 0;
  const note = (path: string, g: unknown, a: unknown) => {
    count++;
    if (first.length < limit) first.push({ path, golden: g, actual: a });
  };
  const walk = (g: unknown, a: unknown, path: string) => {
    if (typeof g === "number" && typeof a === "number") {
      if (!numbersMatch(rules, path, g, a)) note(path, g, a);
      return;
    }
    if (g === null || a === null || typeof g !== "object" || typeof a !== "object") {
      if (g !== a) note(path, g, a);
      return;
    }
    if (Array.isArray(g) !== Array.isArray(a)) return note(path, g, a);
    if (Array.isArray(g) && Array.isArray(a)) {
      if (g.length !== a.length) note(`${path}.length`, g.length, a.length);
      for (let i = 0; i < Math.min(g.length, a.length); i++) walk(g[i], a[i], `${path}[${i}]`);
      return;
    }
    const go = g as Record<string, unknown>;
    const ao = a as Record<string, unknown>;
    for (const k of new Set([...Object.keys(go), ...Object.keys(ao)])) {
      if (!(k in go)) note(`${path}.${k}`, undefined, ao[k]);
      else if (!(k in ao)) note(`${path}.${k}`, go[k], undefined);
      else walk(go[k], ao[k], `${path}.${k}`);
    }
  };
  walk(golden, actual, "$");
  return { count, first };
};

const adapters = import.meta.glob("../adapters/*.ts") as Record<string, () => Promise<{ run: () => Promise<unknown> }>>;

/** PARITY_ADAPTER=old|new forces one; otherwise the new adapter when it exists. */
export const pickAdapter = (item: string): "old" | "new" => {
  const forced = process.env.PARITY_ADAPTER;
  if (forced === "old" || forced === "new") return forced;
  return existsSync(join(ROOT, "parity/adapters", `${item}.new.ts`)) ? "new" : "old";
};

export const runParity = (item: string) => {
  describe(`parity ${item}`, () => {
    it("matches the golden recorded from the current code", { timeout: 300_000 }, async () => {
      const goldenPath = join(GOLDEN, `${item}.json`);
      if (!existsSync(goldenPath)) throw new Error(`no golden for ${item}: run npm run parity:record -- ${item}`);
      const golden = readJson<Golden>(goldenPath);
      const which = pickAdapter(item);
      const load = adapters[`../adapters/${item}.${which}.ts`];
      if (!load) throw new Error(`adapter parity/adapters/${item}.${which}.ts not found`);
      const mod = await load();
      const actual = jsonView(await mod.run());
      if (!(item in POLICY)) throw new Error(`no comparison policy for ${item} in parity/lib/policy.ts`);
      const rules = rulesFor(item);
      const result = compare(golden.data, actual, rules);
      mkdirSync(join(ROOT, "parity/reports"), { recursive: true });
      writeFileSync(
        join(ROOT, "parity/reports", `${item}.json`),
        stableStringify({
          item,
          adapter: which,
          goldenRecordedAt: golden.recordedAt,
          strict: !!process.env.PARITY_STRICT,
          rules: rules.map((r) => ({ path: r.path.source, mode: r.mode, ...(r.mode === "abs" ? { tol: r.tol } : {}) })),
          passed: result.count === 0,
          differences: result.count,
          first: result.first,
        }) + "\n"
      );
      expect(result.first).toEqual([]);
    });
  });
};
