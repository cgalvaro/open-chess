// What the board and the panels show for the position on the board, and the
// live evaluation of that position (spec A09 section 9).
import { useAtom, useAtomValue, useStore } from "jotai";
import { useEffect } from "react";
import { getEvaluateGameParams } from "@/lib/chess";
import { findOpening } from "@/lib/openings";
import { getMovesClassification } from "@/lib/review";
import { mainLineIndex } from "@/lib/tree";
import type { UciEngine } from "@/lib/uci";
import type { CurrentPosition, PositionEval } from "@/types/eval";
import {
  boardAtom,
  currentPositionAtom,
  cursorAtom,
  engineDepthAtom,
  engineMultiPvAtom,
  gameEvalAtom,
  savedEvalsAtom,
  treeAtom,
} from "../states";

const firstLines = (position: PositionEval, multiPv: number): PositionEval => ({
  ...position,
  lines: position.lines.slice(0, multiPv),
});

/** Stands for a window position nobody evaluated (only the last move counts). */
const placeholderPosition = (): PositionEval => ({
  lines: [{ pv: [], depth: 0, multiPv: 1, cp: 1 }],
});

export const useCurrentPosition = (engine: UciEngine | null) => {
  const store = useStore();
  const [position, setPosition] = useAtom(currentPositionAtom);
  const gameEval = useAtomValue(gameEvalAtom);
  const board = useAtomValue(boardAtom);
  const tree = useAtomValue(treeAtom);
  const cursor = useAtomValue(cursorAtom);
  const depth = useAtomValue(engineDepthAtom);
  const multiPv = useAtomValue(engineMultiPvAtom);
  const moveIdx = mainLineIndex(tree, cursor);

  useEffect(() => {
    // Once a newer run starts (or the page leaves) this one writes nothing.
    let active = true;

    const history = board.history({ verbose: true });
    const shown: CurrentPosition = { lastMove: history.at(-1) };

    if (moveIdx !== undefined) {
      shown.currentMoveIdx = moveIdx;
      const reviewed = gameEval?.positions[moveIdx];
      if (reviewed) {
        shown.eval = firstLines(reviewed, multiPv);
        const previous =
          moveIdx > 0 ? gameEval?.positions[moveIdx - 1] : undefined;
        shown.lastEval = previous ? firstLines(previous, multiPv) : undefined;
      }
    }

    if (shown.eval?.opening === undefined) {
      for (let i = history.length - 1; i >= 0; i -= 1) {
        const name = findOpening(history[i].after)?.name;
        if (name) {
          shown.opening = name;
          break;
        }
      }
    }

    setPosition(shown);

    const canEvaluate =
      !shown.eval &&
      engine !== null &&
      engine.getIsReady() &&
      !board.isCheckmate() &&
      !board.isStalemate();

    if (engine && canEvaluate) {
      const evaluate = async (
        fen: string,
        onPartial?: (partial: PositionEval) => void
      ): Promise<PositionEval | undefined> => {
        const cached = store.get(savedEvalsAtom)[fen];
        if (
          cached &&
          cached.engine === engine.name &&
          cached.lines.length >= multiPv &&
          (cached.lines[0]?.depth ?? 0) >= depth
        ) {
          const result = firstLines(cached, multiPv);
          if (active) onPartial?.(result);
          return result;
        }
        if (!engine.getIsReady()) throw new Error("Engine not ready");
        const result = await engine.evaluatePositionWithUpdate({
          fen,
          depth,
          multiPv,
          setPartialEval: onPartial
            ? (partial) => {
                if (active) onPartial(partial);
              }
            : undefined,
        });
        // A stopped or overtaken search answers without lines.
        if (!active || result.lines.length === 0) return undefined;
        store.set(savedEvalsAtom, (saved) => ({
          ...saved,
          [fen]: { ...result, engine: engine.name },
        }));
        return result;
      };

      const run = async () => {
        const current = await evaluate(board.fen(), (partial) =>
          setPosition({ ...shown, eval: partial })
        );
        if (!current || !active || history.length === 0) return;

        // Classify the last move from a short window ending here.
        const { fens, uciMoves } = getEvaluateGameParams(board);
        const fenCount = board.turn() === "w" ? 3 : 4;
        const windowFens = fens.slice(-fenCount);
        const windowMoves = uciMoves.slice(-(fenCount - 1));
        const before = await evaluate(fens[fens.length - 2]);
        if (!before || !active) return;

        const last = windowFens.length - 1;
        const positions = windowFens.map((_, i) =>
          i === last ? current : i === last - 1 ? before : placeholderPosition()
        );
        const classified = getMovesClassification(
          positions,
          windowMoves,
          windowFens
        );
        setPosition({
          ...shown,
          eval: classified[classified.length - 1],
          lastEval: classified[classified.length - 2],
        });
      };

      run().catch((error: unknown) => {
        if (active) console.error(error);
      });
    }

    return () => {
      active = false;
      if (engine?.getIsReady()) void engine.stopAllCurrentJobs();
    };
  }, [store, setPosition, gameEval, board, moveIdx, engine, depth, multiPv]);

  return position;
};
