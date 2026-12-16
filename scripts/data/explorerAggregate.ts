// Pass 2 of build-explorer: turns de-duplicated games into per position, per
// move statistics. Games are sorted by their move text so games that share an
// opening line are neighbours; the shared prefix is replayed once (a trie walk)
// instead of once per game.
import { Chess } from "chess.js";
import { positionKey } from "../../src/lib/explorer/key";

export interface AggGame {
  /** Space separated SAN tokens, at most maxPly of them. */
  moves: string;
  /** 2 white win, 1 draw, 0 black win. */
  result: 0 | 1 | 2;
  /** Mean of the two player ratings. */
  rating: number;
  year: number;
}

/** [games, whiteWins, draws, blackWins, ratingSum, lastYear] */
export type Stat = [number, number, number, number, number, number];
export type PositionMap = Map<string, Map<string, Stat>>;

interface Node {
  san: string;
  uci: string;
  keyBefore: string;
  keyAfter: string;
  stat: Stat;
}

const emptyStat = (): Stat => [0, 0, 0, 0, 0, 0];

const addStat = (into: Stat, from: Stat) => {
  into[0] += from[0];
  into[1] += from[1];
  into[2] += from[2];
  into[3] += from[3];
  into[4] += from[4];
  if (from[5] > into[5]) into[5] = from[5];
};

export interface AggregateResult {
  positions: PositionMap;
  /** Games dropped because a move was not legal. */
  illegal: number;
}

export const aggregateGames = (
  games: AggGame[],
  maxPly: number,
  onProgress?: (done: number) => void
): AggregateResult => {
  const sorted = games
    .slice()
    .sort((a, b) => (a.moves < b.moves ? -1 : a.moves > b.moves ? 1 : 0));
  const positions: PositionMap = new Map();
  const chess = new Chess();
  const startKey = positionKey(chess.fen());
  const stack: Node[] = [];
  let previous: string[] = [];
  let illegal = 0;

  const pop = () => {
    const node = stack.pop() as Node;
    chess.undo();
    if (node.stat[0] > 0) {
      let moves = positions.get(node.keyBefore);
      if (!moves) {
        moves = new Map();
        positions.set(node.keyBefore, moves);
      }
      const existing = moves.get(node.uci);
      if (existing) addStat(existing, node.stat);
      else moves.set(node.uci, node.stat);
      const parent = stack[stack.length - 1];
      if (parent) addStat(parent.stat, node.stat);
    }
  };

  let done = 0;
  for (const game of sorted) {
    const tokens = game.moves.split(" ").slice(0, maxPly);
    let lcp = 0;
    const limit = Math.min(tokens.length, previous.length);
    while (lcp < limit && tokens[lcp] === previous[lcp]) lcp++;
    // A game that is a strict prefix of the previous one still needs its own
    // leaf: back up one so its last move is re-created as a fresh node.
    if (lcp === tokens.length && lcp > 0) lcp--;
    while (stack.length > lcp) pop();

    let ok = true;
    let depth = lcp;
    for (; depth < tokens.length; depth++) {
      const keyBefore = depth === 0 ? startKey : stack[depth - 1].keyAfter;
      let move;
      try {
        move = chess.move(tokens[depth]);
      } catch {
        ok = false;
        break;
      }
      stack.push({
        san: tokens[depth],
        uci: move.from + move.to + (move.promotion ?? ""),
        keyBefore,
        keyAfter: depth + 1 < maxPly ? positionKey(chess.fen()) : "",
        stat: emptyStat(),
      });
    }
    if (ok) {
      const leaf = stack[stack.length - 1];
      leaf.stat[0] += 1;
      if (game.result === 2) leaf.stat[1] += 1;
      else if (game.result === 1) leaf.stat[2] += 1;
      else leaf.stat[3] += 1;
      leaf.stat[4] += game.rating;
      if (game.year > leaf.stat[5]) leaf.stat[5] = game.year;
      previous = tokens;
    } else {
      illegal++;
      // Drop the nodes this game created; they carry no statistics.
      while (stack.length > lcp) pop();
      previous = tokens.slice(0, lcp);
    }
    done++;
    if (onProgress && done % 5000 === 0) onProgress(done);
  }
  while (stack.length > 0) pop();
  return { positions, illegal };
};
