// Writes parity/fixtures/MANIFEST.json: sha256 and size of every fixture file,
// and the counts of each set. record.ts refuses to record when a fixture no
// longer matches, so goldens always belong to a known fixture set.
//   npx tsx scripts/parity/manifest.ts
import { readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";
import {
  FIXTURES,
  loadGames,
  loadPositions,
  sha256,
  stableStringify,
} from "../../parity/lib/common";

const walk = (dir: string): string[] =>
  readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });

export const fixtureFiles = () =>
  walk(FIXTURES)
    .filter((p) => !p.endsWith("MANIFEST.json"))
    .sort()
    .map((p) => ({
      path: relative(FIXTURES, p),
      bytes: statSync(p).size,
      sha256: sha256(readFileSync(p)),
    }));

if (require.main === module) {
  const files = fixtureFiles();
  const games = loadGames();
  const manifest = {
    note: "Checksums of the committed fixtures. Regenerate only on purpose, then re-record every golden.",
    counts: {
      games: games.length,
      gamePositions: games.reduce((n, g) => n + g.fens.length, 0),
      positions: loadPositions().length,
      evalFiles: files.filter(
        (f) => f.path.startsWith("evals/") && !f.path.endsWith("_meta.json")
      ).length,
      httpFiles: files.filter((f) => f.path.startsWith("http/")).length,
      files: files.length,
    },
    files,
  };
  writeFileSync(
    join(FIXTURES, "MANIFEST.json"),
    stableStringify(manifest) + "\n"
  );
  console.log(manifest.counts);
}
