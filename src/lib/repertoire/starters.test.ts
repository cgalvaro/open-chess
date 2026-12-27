import { describe, expect, it } from "vitest";
import { analyseCoverage } from "./coverage";
import { buildGraph, playOnKey } from "./graph";
import { loadShares, opponentPositions, shareOf } from "./shares";
import { planLines, STARTERS } from "./starters";
import { diskExplorer, NOW } from "./testing";
import { fenOfKey, START_KEY, turnOf } from "./types";

const explorer = diskExplorer();

describe.each(STARTERS)("starter: $name", (starter) => {
  it("is legal from the first move to the last and has one move per position", () => {
    const chosen = new Map<string, string>();
    for (const line of starter.lines) {
      let key = START_KEY;
      for (const uci of line) {
        const next = playOnKey(key, uci);
        expect(next, `${uci} in ${line.join(" ")}`).toBeDefined();
        if (turnOf(key) === starter.side) {
          expect(chosen.get(key) ?? uci).toBe(uci);
          chosen.set(key, uci);
        }
        key = next?.toKey as string;
      }
      expect(turnOf(key)).not.toBe(starter.side);
    }
  });

  it("plays moves masters play, against replies masters choose", async () => {
    const plan = planLines(buildGraph([], starter.side), starter.lines, NOW);
    for (const { data } of plan.put) {
      const stats = await explorer.lookup(fenOfKey(data.key));
      const share = shareOf(stats, data.uci);
      const own = turnOf(data.key) === starter.side;
      expect(share, `${data.uci} at ${data.key}`).toBeGreaterThan(
        own ? 0.05 : 0.03
      );
    }
  });

  it("is small and covers most games for the first moves", async () => {
    const graph = buildGraph(
      planLines(buildGraph([], starter.side), starter.lines, NOW).put.map(
        (p) => p.data
      ),
      starter.side
    );
    expect(graph.ownMoves.length).toBeGreaterThan(40);
    expect(graph.ownMoves.length).toBeLessThan(90);
    const shares = await loadShares(opponentPositions(graph), explorer.lookup);
    const { curve } = analyseCoverage(graph, shares, 8);
    expect(curve[1]).toBeGreaterThan(0.75);
    // The chance can only fall as the game goes on.
    curve
      .slice(1)
      .forEach((c, i) => expect(c).toBeLessThanOrEqual(curve[i] + 1e-9));
  });
});
