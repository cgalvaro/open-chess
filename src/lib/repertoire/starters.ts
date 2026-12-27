import { planLine, type Change } from "./edit";
import { buildGraph, type RepertoireGraph } from "./graph";
import { STARTER_LINES } from "./starters.data";
import { type Side } from "./types";

export interface Starter {
  id: string;
  side: Side;
  name: string;
  description: string;
  /** UCI moves to the position that stands for it in pictures. */
  face: string[];
  /** Lines of UCI moves from the starting position. */
  lines: string[][];
}

const starter = (
  id: string,
  side: Side,
  name: string,
  description: string,
  face: string
): Starter => ({
  id,
  side,
  name,
  description,
  face: face.split(" "),
  lines: STARTER_LINES[id].map((line) => line.split(" ")),
});

/**
 * Small, sound starts. The opening is chosen by hand; every move after that is
 * the one masters play most (tools/makeStarters.ts), and a test checks it
 * against the explorer data.
 */
export const STARTERS: Starter[] = [
  starter(
    "italian",
    "w",
    "Italian Game",
    "1.\u00a0e4 with natural development, and an answer to the Sicilian, the French and the Caro-Kann.",
    "e2e4 e7e5 g1f3 b8c6 f1c4"
  ),
  starter(
    "queens-gambit",
    "w",
    "Queen's Gambit",
    "1.\u00a0d4 and 2.\u00a0c4: a space advantage and clear plans against every main defence.",
    "d2d4 d7d5 c2c4"
  ),
  starter(
    "caro-qgd",
    "b",
    "Caro-Kann and Queen's Gambit Declined",
    "A solid pawn centre against 1.\u00a0e4 and 1.\u00a0d4, with few forced lines to remember.",
    "e2e4 c7c6 d2d4 d7d5"
  ),
  starter(
    "open-games-slav",
    "b",
    "1...\u00a0e5 and the Slav",
    "Classical play against 1.\u00a0e4, and the Slav against 1.\u00a0d4 to keep the light bishop free.",
    "e2e4 e7e5 g1f3 b8c6"
  ),
];

/** Adds several lines as one change. */
export const planLines = (
  graph: RepertoireGraph,
  lines: readonly (readonly string[])[],
  now: Date
): Change => {
  const put = new Map<string, Change["put"][number]>();
  let current = graph;
  for (const line of lines) {
    const { change } = planLine(current, line, now);
    if (change.put.length === 0) continue;
    for (const entry of change.put) put.set(entry.id, entry);
    current = buildGraph(
      [
        ...[...current.moves.values()]
          .filter((m) => !put.has(m.id))
          .map((m) => m.data),
        ...[...put.values()].map((e) => e.data),
      ],
      graph.side
    );
  }
  return { put: [...put.values()], remove: [] };
};
