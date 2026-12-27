import { useAtomValue, useSetAtom } from "jotai";
import { Chess, type Move } from "chess.js";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  answerItem,
  createQueue,
  openItems,
  pickLine,
  recordAnswer,
  shareOf,
  type GraphMove,
  type LineStep,
  type Queue,
  type RepertoireCard,
  type RepertoireGraph,
  type Shares,
  type Target,
} from "@/lib/repertoire";
import { playSoundFromMove } from "@/lib/sounds";
import { trainerGameAtom } from "./states";

/** A known move on the way is played quickly, a reply before a question slower. */
const PREFIX_MS = 190;
const REPLY_MS = 480;
const LINE_END_MS = 1000;

export type Phase =
  /** The app plays the moves up to the next question. */
  | "playing"
  /** A new move, shown on the board. */
  | "teach"
  /** From memory. */
  | "ask"
  /** Missed or asked for: the right move is shown and has to be played. */
  | "shown"
  | "lineEnd"
  | "done";

export interface Answered {
  move: GraphMove;
  sans: string[];
  correct: boolean;
  card?: RepertoireCard;
}

interface State {
  queue: Queue;
  line: LineStep[];
  index: number;
  phase: Phase;
  /** What was played instead, while the right move is shown. */
  wrong?: string;
  lines: number;
}

const uciOf = (move: Move) => move.from + move.to + (move.promotion ?? "");

/** Where the line stands after `index` moves: the next question, a move to play, or its end. */
const phaseAt = (queue: Queue, line: LineStep[], index: number): Phase => {
  const step = line[index];
  if (!step) return "lineEnd";
  if (!step.asked) return "playing";
  return queue.get(step.move.id)?.stage === "teach" ? "teach" : "ask";
};

export interface Trainer {
  phase: Phase;
  queue: Queue;
  step?: LineStep;
  sans: string[];
  index: number;
  wrong?: string;
  lines: number;
  history: Answered[];
  /** Milliseconds from the start to the last answer. */
  elapsed: number;
  saveError: boolean;
  onMoveAttempt: (move: Move) => boolean;
  onMove: (move: Move) => void;
  showAnswer: () => void;
  finish: () => void;
}

/**
 * Plays a session on the training board. The repertoire, the statistics and
 * the questions are fixed when it starts, so a sync in the middle changes
 * nothing under the owner's hands; each graded answer is stored at once.
 */
export const useTrainer = (
  graph: RepertoireGraph,
  shares: Shares,
  targets: Target[]
): Trainer => {
  const setGame = useSetAtom(trainerGameAtom);
  const game = useAtomValue(trainerGameAtom);
  const [startedAt] = useState(() => Date.now());
  const [elapsed, setElapsed] = useState(0);
  const [history, setHistory] = useState<Answered[]>([]);
  const [saveError, setSaveError] = useState(false);
  const nextLine = useCallback(
    (queue: Queue) =>
      pickLine(
        graph,
        queue,
        (m) => shareOf(shares.get(m.key), m.uci),
        Math.random
      ),
    [graph, shares]
  );
  const [state, setState] = useState<State>(() => {
    const queue = createQueue(targets);
    const line = nextLine(queue);
    return {
      queue,
      line,
      index: 0,
      phase: line.length ? phaseAt(queue, line, 0) : "done",
      lines: 0,
    };
  });
  const stateRef = useRef(state);
  useEffect(() => {
    stateRef.current = state;
  });

  const { line, index, phase, queue } = state;
  const step = line[index];

  // The board stands on the first `index` moves of the line.
  useEffect(() => {
    const chess = new Chess();
    let last: Move | undefined;
    for (const s of line.slice(0, index)) last = chess.move(s.move.san);
    setGame(chess);
    // The owner's own move already sounded on the board.
    if (last && !line[index - 1]?.asked) void playSoundFromMove(last);
  }, [line, index, setGame]);

  // The clock: known moves and replies play themselves, a finished line gives way to the next.
  useEffect(() => {
    if (phase === "playing") {
      const beforeQuestion = Boolean(line[index + 1]?.asked);
      const id = window.setTimeout(
        () =>
          setState((s) => ({
            ...s,
            index: s.index + 1,
            phase: phaseAt(s.queue, s.line, s.index + 1),
          })),
        beforeQuestion ? REPLY_MS : PREFIX_MS
      );
      return () => window.clearTimeout(id);
    }
    if (phase !== "lineEnd") return undefined;
    const id = window.setTimeout(() => {
      const current = stateRef.current;
      const lines = current.lines + 1;
      const next = openItems(current.queue).length
        ? nextLine(current.queue)
        : [];
      setState(
        next.length
          ? {
              ...current,
              line: next,
              index: 0,
              phase: phaseAt(current.queue, next, 0),
              lines,
            }
          : { ...current, phase: "done", lines }
      );
    }, LINE_END_MS);
    return () => window.clearTimeout(id);
  }, [phase, index, line, nextLine]);

  /** Applies an answer to the queue, stores the grade and logs it. */
  const answer = useCallback(
    (current: State, correct: boolean): Queue => {
      const at = current.line[current.index];
      if (!at) return current.queue;
      const item = current.queue.get(at.move.id);
      const result = answerItem(current.queue, at.move.id, correct);
      setElapsed(Date.now() - startedAt);
      if (item?.stage !== "teach") {
        const entry: Answered = {
          move: at.move,
          sans: current.line.slice(0, current.index + 1).map((s) => s.move.san),
          correct,
        };
        const add = (card?: RepertoireCard) =>
          setHistory((h) => [{ ...entry, card }, ...h]);
        if (result.grade)
          recordAnswer(at.move, result.grade === "pass", new Date())
            .then(add)
            .catch(() => {
              setSaveError(true);
              add();
            });
        else add();
      }
      return result.queue;
    },
    [startedAt]
  );

  const reveal = useCallback(
    (wrong?: string) => {
      const current = stateRef.current;
      if (current.phase !== "ask") {
        // Another try at a move that is already on show changes nothing.
        if (wrong) setState((s) => ({ ...s, wrong }));
        return;
      }
      const nextQueue = answer(current, false);
      setState({ ...current, queue: nextQueue, phase: "shown", wrong });
    },
    [answer]
  );

  const onMoveAttempt = (move: Move): boolean => {
    if (!step || uciOf(move) === step.move.uci) return true;
    reveal(move.san);
    return false;
  };

  const onMove = () => {
    const current = stateRef.current;
    if (!current.line[current.index]) return;
    const nextQueue =
      current.phase === "shown" ? current.queue : answer(current, true);
    const at = current.index + 1;
    setState({
      ...current,
      queue: nextQueue,
      index: at,
      phase: phaseAt(nextQueue, current.line, at),
      wrong: undefined,
    });
  };

  return {
    phase,
    queue,
    step,
    sans: game.history(),
    index,
    wrong: state.wrong,
    lines: state.lines,
    history,
    elapsed,
    saveError,
    onMoveAttempt,
    onMove,
    showAnswer: () => reveal(),
    finish: () => setState((s) => ({ ...s, phase: "done" })),
  };
};
