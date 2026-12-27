import type { GraphMove, RepertoireGraph } from "./graph";
import { reachableFrom } from "./graph";
import { cardId, stateOfMove, type Cards } from "./srs";
import { START_KEY } from "./types";

/**
 * A training session: which moves are asked, which line is played next and
 * what an answer does to the queue. Pure; the player adds the clock and the
 * board, the store writes the cards.
 */

export type TargetKind = "review" | "new" | "practice";

export interface Target {
  move: GraphMove;
  kind: TargetKind;
}

export interface PlanOptions {
  maxNew: number;
  maxReviews?: number;
  /** Only moves reached from this position. */
  under?: string;
}

/**
 * What to train now. Reviews first, the longest overdue before the rest, then
 * new moves in the order the owner is likely to need them.
 */
export const planSession = (
  graph: RepertoireGraph,
  cards: Cards,
  reach: ReadonlyMap<string, number>,
  now: Date,
  { maxNew, maxReviews = 60, under }: PlanOptions
): Target[] => {
  const scope = under ? reachableFrom(graph, under) : undefined;
  const moves = graph.ownMoves.filter((m) => !scope || scope.has(m.key));
  const likely = (a: GraphMove, b: GraphMove) =>
    (reach.get(b.key) ?? 0) - (reach.get(a.key) ?? 0) ||
    a.data.addedAt.localeCompare(b.data.addedAt) ||
    (a.id < b.id ? -1 : 1);
  const due = moves
    .filter((m) => stateOfMove(m, cards, now) === "due")
    .sort(
      (a, b) =>
        (cards.get(cardId(a))?.due ?? "").localeCompare(
          cards.get(cardId(b))?.due ?? ""
        ) || likely(a, b)
    )
    .slice(0, maxReviews);
  const fresh = moves
    .filter((m) => stateOfMove(m, cards, now) === "new")
    .sort(likely)
    .slice(0, maxNew);
  return [
    ...due.map((move): Target => ({ move, kind: "review" })),
    ...fresh.map((move): Target => ({ move, kind: "new" })),
  ];
};

/** Extra practice when nothing is due: the weakest moves first. */
export const planPractice = (
  graph: RepertoireGraph,
  cards: Cards,
  { max, under }: { max: number; under?: string }
): Target[] => {
  const scope = under ? reachableFrom(graph, under) : undefined;
  return graph.ownMoves
    .filter((m) => cards.has(cardId(m)) && (!scope || scope.has(m.key)))
    .map((move) => ({ move, card: cards.get(cardId(move)) }))
    .sort(
      (a, b) =>
        (a.card?.box ?? 0) - (b.card?.box ?? 0) ||
        (a.card?.lastReviewedAt ?? "").localeCompare(
          b.card?.lastReviewedAt ?? ""
        ) ||
        (a.move.id < b.move.id ? -1 : 1)
    )
    .slice(0, max)
    .map(({ move }) => ({ move, kind: "practice" }));
};

/** teach: the move is shown. ask: from memory. again: missed, asked once more. */
export type Stage = "teach" | "ask" | "again";

export interface QueueItem extends Target {
  stage: Stage;
  misses: number;
  done: boolean;
}

export type Queue = ReadonlyMap<string, QueueItem>;

export const createQueue = (targets: readonly Target[]): Queue =>
  new Map(
    targets.map((t) => [
      t.move.id,
      {
        ...t,
        stage: t.kind === "new" ? "teach" : "ask",
        misses: 0,
        done: false,
      },
    ])
  );

export const openItems = (queue: Queue): QueueItem[] =>
  [...queue.values()].filter((item) => !item.done);

/**
 * What an answer does. `grade` is set when the card must be written: the first
 * answer of a review counts, later tries only close the item. A new move is
 * graded when it was played from memory.
 */
export const answerItem = (
  queue: Queue,
  id: string,
  correct: boolean
): { queue: Queue; grade?: "pass" | "miss" } => {
  const item = queue.get(id);
  if (!item || item.done) return { queue };
  const next = new Map(queue);
  if (item.stage === "teach") {
    if (correct) next.set(id, { ...item, stage: "ask" });
    return { queue: next };
  }
  if (correct) {
    next.set(id, { ...item, done: true });
    return { queue: next, grade: item.stage === "ask" ? "pass" : undefined };
  }
  next.set(id, {
    ...item,
    misses: item.misses + 1,
    stage: item.kind === "new" ? "ask" : "again",
  });
  return {
    queue: next,
    grade: item.kind !== "new" && item.stage === "ask" ? "miss" : undefined,
  };
};

export interface LineStep {
  move: GraphMove;
  /** The owner has to find this one. */
  asked: boolean;
}

/** Positions from which an open item can still be reached. */
const livePositions = (
  graph: RepertoireGraph,
  open: ReadonlySet<string>
): Set<string> => {
  const into = new Map<string, string[]>();
  const live = new Set<string>();
  for (const move of [...graph.ownMoves, ...graph.replies]) {
    into.set(move.toKey, [...(into.get(move.toKey) ?? []), move.key]);
    if (open.has(move.id)) live.add(move.key);
  }
  const stack = [...live];
  while (stack.length) {
    for (const key of into.get(stack.pop() as string) ?? []) {
      if (live.has(key)) continue;
      live.add(key);
      stack.push(key);
    }
  }
  return live;
};

/**
 * The next line, from the starting position. Where the opponent has a choice,
 * only replies that lead to an open item are played, each as often as masters
 * play it. The line ends with its last asked move.
 */
export const pickLine = (
  graph: RepertoireGraph,
  queue: Queue,
  shareOfReply: (move: GraphMove) => number,
  random: () => number
): LineStep[] => {
  const open = new Set(openItems(queue).map((item) => item.move.id));
  if (open.size === 0) return [];
  const live = livePositions(graph, open);
  const steps: LineStep[] = [];
  const seen = new Set<string>();
  let key = START_KEY;
  while (live.has(key) && !seen.has(key)) {
    seen.add(key);
    const position = graph.positions.get(key);
    if (!position) break;
    let move = position.main;
    if (!position.own) {
      const choices = position.moves.filter(
        (m) => live.has(m.toKey) && !seen.has(m.toKey)
      );
      // Replies masters never play still get a turn.
      const weights = choices.map((m) => Math.max(0.005, shareOfReply(m)));
      let at = random() * weights.reduce((sum, w) => sum + w, 0);
      move =
        choices.find((_, i) => (at -= weights[i]) < 0) ??
        choices[choices.length - 1];
    }
    if (!move) break;
    steps.push({ move, asked: open.has(move.id) });
    key = move.toKey;
  }
  const last = steps.reduce((end, step, i) => (step.asked ? i + 1 : end), 0);
  return steps.slice(0, last);
};

export interface SessionSummary {
  reviews: number;
  /** Reviews (or practice) right at the first try. */
  firstTry: number;
  learned: number;
  missed: GraphMove[];
  answered: number;
}

/** Real counts only: items still open are not counted as answered. */
export const summarise = (queue: Queue): SessionSummary => {
  const items = [...queue.values()];
  const asked = items.filter(
    (i) => i.kind !== "new" && (i.done || i.misses > 0)
  );
  const learned = items.filter((i) => i.kind === "new" && i.done).length;
  return {
    reviews: asked.length,
    firstTry: asked.filter((i) => i.misses === 0).length,
    learned,
    missed: items.filter((i) => i.misses > 0).map((i) => i.move),
    answered: asked.length + learned,
  };
};
