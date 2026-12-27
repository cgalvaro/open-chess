import {
  isAnswered,
  ownMovesAfter,
  playOnKey,
  type GraphMove,
  type GraphPosition,
  type RepertoireGraph,
} from "./graph";
import type { Shares } from "./shares";
import { stateOfMove, type Cards, type MoveState } from "./srs";
import { START_KEY } from "./types";

/**
 * The repertoire as a picture: one cell per pair "their reply, your answer",
 * one row per move, and the width is the chance of meeting it when the
 * opponent chooses as masters do. Pure: the tree, then its layout in pixels.
 */

export type MapState = MoveState | "gap" | "beyond";

export interface MapNode {
  /** Path of UCI moves from the start. */
  id: string;
  ucis: string[];
  sans: string[];
  /** The owner's move number, 1 for the top row. */
  move: number;
  reply?: { uci: string; san: string };
  answer?: GraphMove;
  state: MapState;
  /** Chance of meeting it in a game, 0 to 1. */
  mass: number;
  /** gap: nothing at all is prepared after the parent. */
  lineEnds?: boolean;
  /** beyond: the owner's moves past the end of the master games. */
  hidden?: number;
  children: MapNode[];
}

/** Branches rarer than this are drawn as part of their parent only. */
const MIN_MASS = 0.0005;

const byMass = (a: MapNode, b: MapNode) =>
  Number(a.state === "gap") - Number(b.state === "gap") ||
  b.mass - a.mass ||
  (a.id < b.id ? -1 : 1);

export const buildMap = (
  graph: RepertoireGraph,
  shares: Shares,
  cards: Cards,
  now: Date,
  rows: number
): MapNode[] => {
  const answerNode = (
    position: GraphPosition | undefined,
    base: Pick<MapNode, "ucis" | "sans" | "move" | "reply" | "mass">
  ): MapNode => {
    const main = position?.main;
    if (!main)
      return { ...base, id: base.ucis.join("/"), state: "gap", children: [] };
    const ucis = [...base.ucis, main.uci];
    const sans = [...base.sans, main.san];
    return {
      ...base,
      id: ucis.join("/"),
      ucis,
      sans,
      answer: main,
      state: stateOfMove(main, cards, now),
      children:
        base.move < rows && base.mass >= MIN_MASS
          ? repliesTo(main.toKey, ucis, sans, base.move + 1, base.mass)
          : [],
    };
  };

  const repliesTo = (
    key: string,
    ucis: string[],
    sans: string[],
    move: number,
    mass: number
  ): MapNode[] => {
    const recorded = graph.positions.get(key)?.moves ?? [];
    const stats = shares.get(key);
    const id = ucis.join("/");
    if (!stats || stats.games <= 0) {
      const hidden = recorded.reduce((n, r) => n + ownMovesAfter(graph, r), 0);
      return hidden > 0
        ? [
            {
              id: `${id}/beyond`,
              ucis,
              sans,
              move,
              state: "beyond",
              mass,
              hidden,
              children: [],
            },
          ]
        : [];
    }
    if (recorded.length === 0)
      return [
        {
          id: `${id}/end`,
          ucis,
          sans,
          move,
          state: "gap",
          mass,
          lineEnds: true,
          children: [],
        },
      ];
    return stats.moves
      .map((m): MapNode => {
        const reply = { uci: m.uci, san: m.san };
        const known = recorded.find((r) => r.uci === m.uci);
        const base = {
          ucis: [...ucis, m.uci],
          sans: [...sans, m.san],
          move,
          reply,
          mass: (mass * m.games) / stats.games,
        };
        const toKey = known?.toKey ?? playOnKey(key, m.uci)?.toKey;
        return toKey && (known || isAnswered(graph, toKey))
          ? answerNode(graph.positions.get(toKey), base)
          : { ...base, id: base.ucis.join("/"), state: "gap", children: [] };
      })
      .sort(byMass);
  };

  if (graph.moves.size === 0) return [];
  if (graph.side === "b") return repliesTo(START_KEY, [], [], 1, 1);
  const root = graph.positions.get(START_KEY);
  return root?.main
    ? [answerNode(root, { ucis: [], sans: [], move: 1, mass: 1 })]
    : [];
};

export const findNode = (
  nodes: readonly MapNode[],
  id: string
): MapNode | undefined => {
  for (const node of nodes) {
    if (node.id === id) return node;
    if (id.startsWith(`${node.id}/`)) return findNode(node.children, id);
  }
  return undefined;
};

export interface MapCell {
  id: string;
  row: number;
  x: number;
  width: number;
  /** One branch, or several too narrow to draw one by one. */
  nodes: MapNode[];
  state: MapState;
  mass: number;
  parentId?: string;
}

/**
 * Places the tree in `width` pixels. Branches narrower than `minCell` are
 * joined: the covered ones into one cell, the gaps into another. A joined cell
 * still narrower than `minJoined` is not drawn.
 */
export const layoutMap = (
  roots: readonly MapNode[],
  { width, minCell, minJoined = 6 }: MapLayoutOptions
): MapCell[] => {
  const cells: MapCell[] = [];
  const total = roots.reduce((sum, n) => sum + n.mass, 0);
  if (total <= 0 || width <= 0) return cells;

  const place = (
    nodes: readonly MapNode[],
    left: number,
    row: number,
    perMass: number,
    parentId?: string
  ) => {
    let x = left;
    const joined: Record<"covered" | "gap", MapNode[]> = {
      covered: [],
      gap: [],
    };
    const flush = (kind: "covered" | "gap") => {
      const group = joined[kind];
      if (group.length === 0) return;
      const mass = group.reduce((sum, n) => sum + n.mass, 0);
      const w = mass * perMass;
      if (w >= minJoined) {
        const states = new Set(group.map((n) => n.state));
        const state = states.has("due")
          ? "due"
          : states.has("new")
            ? "new"
            : group[0].state;
        cells.push({
          id: group.length === 1 ? group[0].id : `${group[0].id}+`,
          row,
          x,
          width: w,
          nodes: group,
          state,
          mass,
          parentId,
        });
      }
      x += w;
    };
    const ordered = [...nodes].sort(byMass);
    let gapsStarted = false;
    for (const node of ordered) {
      const isGap = node.state === "gap";
      if (isGap && !gapsStarted) {
        gapsStarted = true;
        flush("covered");
      }
      const w = node.mass * perMass;
      if (w < minCell) {
        joined[isGap ? "gap" : "covered"].push(node);
        continue;
      }
      cells.push({
        id: node.id,
        row,
        x,
        width: w,
        nodes: [node],
        state: node.state,
        mass: node.mass,
        parentId,
      });
      place(node.children, x, row + 1, perMass, node.id);
      x += w;
    }
    if (!gapsStarted) flush("covered");
    flush("gap");
  };

  place(roots, 0, 0, width / total);
  return cells;
};

export interface MapLayoutOptions {
  width: number;
  minCell: number;
  minJoined?: number;
}
