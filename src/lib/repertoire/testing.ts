import { Chess } from "chess.js";
import { readFileSync } from "node:fs";
import type { ExplorerPosition } from "@/lib/explorer/types";
import { createExplorer } from "@/lib/explorer/lookup";
import { buildGraph, type RepertoireGraph } from "./graph";
import { planLines } from "./starters";
import type { Shares } from "./shares";
import { START_KEY, type Side } from "./types";
import { positionKey } from "@/lib/explorer/key";

// Test helpers: repertoires written in SAN and made-up master statistics.

export const uciLine = (sans: string): string[] => {
  const chess = new Chess();
  return sans.split(" ").map((san) => {
    const m = chess.move(san);
    return m.from + m.to + (m.promotion ?? "");
  });
};

export const keyAfter = (sans: string): string => {
  const chess = new Chess();
  if (sans) sans.split(" ").forEach((san) => chess.move(san));
  return positionKey(chess.fen());
};

export const NOW = new Date(2026, 11, 27, 12);

export const graphOf = (
  side: Side,
  lines: string[],
  now = NOW
): RepertoireGraph =>
  buildGraph(
    planLines(buildGraph([], side), lines.map(uciLine), now).put.map(
      (e) => e.data
    ),
    side
  );

/** sharesOf({ "e4": { c5: 60, e5: 40 } }): games by reply after a line. */
export const sharesOf = (
  table: Record<string, Record<string, number>>
): Shares =>
  new Map(
    Object.entries(table).map(([line, replies]) => {
      const key = line ? keyAfter(line) : START_KEY;
      const games = Object.values(replies).reduce((a, b) => a + b, 0);
      const position = {
        key,
        games,
        moves: Object.entries(replies)
          .map(([san, n]) => ({
            uci: uciLine(line ? `${line} ${san}` : san).at(-1) as string,
            san,
            games: n,
          }))
          .sort((a, b) => b.games - a.games),
      };
      return [key, position as unknown as ExplorerPosition];
    })
  );

/** The explorer over the files of the checkout. */
export const diskExplorer = () =>
  createExplorer(async (url) =>
    JSON.parse(readFileSync(`public${url}`, "utf8"))
  );
