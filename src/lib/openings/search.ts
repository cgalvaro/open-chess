import {
  lineFromRecord,
  type OpeningLine,
  type OpeningLinesFile,
} from "./index";

/**
 * Searches the named lines for a name, an ECO code or a family. Matches that
 * start the name come first, then shorter lines (the family itself before its
 * deep variations). Words may come in any order: "caro advance" finds
 * "Caro-Kann Defense: Advance Variation".
 */
export const searchOpenings = (
  file: OpeningLinesFile,
  query: string,
  limit = 12
): OpeningLine[] => {
  const words = query
    .toLowerCase()
    .split(/[\s,:]+/)
    .filter(Boolean);
  if (words.length === 0) return [];
  const joined = words.join(" ");

  const scored: { line: OpeningLine; score: number }[] = [];
  for (const family of file.families) {
    for (const record of family.lines) {
      const line = lineFromRecord(family.name, record);
      const name = line.name.toLowerCase();
      const eco = line.eco.toLowerCase();
      const hit =
        eco === joined || words.every((w) => name.includes(w.toLowerCase()));
      if (!hit) continue;
      const starts = name.startsWith(joined) || eco === joined;
      scored.push({
        line,
        score: (starts ? 0 : 1000) + line.san.length,
      });
    }
  }
  scored.sort((a, b) => a.score - b.score);
  // Several lines can share a name and a code; the shortest one stands for them.
  const seen = new Set<string>();
  const out: OpeningLine[] = [];
  for (const { line } of scored) {
    const key = `${line.eco} ${line.name}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(line);
    if (out.length >= limit) break;
  }
  return out;
};
