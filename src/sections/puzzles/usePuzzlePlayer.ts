import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useMediaQuery } from "@mui/material";
import { useAtom, useSetAtom } from "jotai";
import { Chess, Move } from "chess.js";
import type { BoardArrow, BoardHandle, SquareMark } from "@/components/board";
import type { Square } from "react-chessboard/dist/chessboard/types";
import { playIllegalMoveSound } from "@/lib/sounds";
import {
  applyUserMove,
  expectedMove,
  isMistakePuzzle,
  parseUci,
  revealSolution,
  startPuzzle,
  uciLineToSan,
  useHint as takeHint,
  type MistakePuzzle,
  type Puzzle,
  type PuzzleAttempt,
  type PuzzleCard,
  type PuzzleQuery,
  type PuzzleState,
} from "@/lib/puzzles";
import {
  pickNextPuzzle,
  recordPuzzleResult,
  type RecordedResult,
} from "./data";
import { puzzleGameAtom, puzzleSessionAtom } from "./states";

export type LoadStatus = "loading" | "ready" | "empty" | "error";
export type Phase = "intro" | "solving" | "replay" | "done";

export type Feedback =
  | { kind: "wrong"; san: string; square: string }
  | { kind: "correct"; san: string }
  | undefined;

export interface Outcome {
  solved: boolean;
  failure?: PuzzleAttempt["failure"];
  /** Undefined until the store answered. */
  recorded?: RecordedResult;
}

export interface PlayerInput {
  query: PuzzleQuery;
  rating: number;
  ratingReady: boolean;
  mistakes: MistakePuzzle[];
  mistakesReady: boolean;
}

const sideToMove = (fen: string): "w" | "b" =>
  fen.split(" ")[1] === "b" ? "b" : "w";

/** Ply index of the side to move in a FEN (0 = White's first move). */
export const plyOfFen = (fen: string): number => {
  const parts = fen.split(" ");
  const number = Math.max(1, parseInt(parts[5] ?? "1", 10) || 1);
  return (number - 1) * 2 + (parts[1] === "b" ? 1 : 0);
};

const chessAt = (fen: string, uci: readonly string[], count: number) => {
  const chess = new Chess(fen);
  for (const m of uci.slice(0, count)) chess.move(parseUci(m));
  return chess;
};

/**
 * The puzzle player: picks puzzles for the chosen mode, drives the board
 * (opponent moves animated through the board handle), checks the owner's
 * moves with the pure state machine and stores each result once.
 */
export const usePuzzlePlayer = (input: PlayerInput) => {
  const { query, rating, ratingReady, mistakes, mistakesReady } = input;
  const [, setGame] = useAtom(puzzleGameAtom);
  const setSession = useSetAtom(puzzleSessionAtom);
  const reducedMotion = useMediaQuery("(prefers-reduced-motion: reduce)");
  const boardRef = useRef<BoardHandle>(null);

  const [status, setStatus] = useState<LoadStatus>("loading");
  const [error, setError] = useState<string>();
  const [puzzle, setPuzzle] = useState<Puzzle>();
  const [card, setCard] = useState<PuzzleCard>();
  const [pstate, setPState] = useState<PuzzleState>();
  const [phase, setPhase] = useState<Phase>("intro");
  const [feedback, setFeedback] = useState<Feedback>();
  const [hintLevel, setHintLevel] = useState(0);
  /** True once the solution was played out for the owner. */
  const [revealed, setRevealed] = useState(false);
  const [outcome, setOutcome] = useState<Outcome>();
  const [viewIndex, setViewIndex] = useState<number>();
  const [reloadKey, setReloadKey] = useState(0);

  const startedAt = useRef(0);
  const resolved = useRef(false);
  const shown = useRef(new Set<string>());
  const timers = useRef<number[]>([]);
  const ratingRef = useRef(rating);
  ratingRef.current = rating;
  const mistakesRef = useRef(mistakes);
  mistakesRef.current = mistakes;

  const delay = useCallback(
    (ms: number) => (reducedMotion ? Math.min(ms, 120) : ms),
    [reducedMotion]
  );
  const later = useCallback((fn: () => void, ms: number) => {
    timers.current.push(window.setTimeout(fn, ms));
  }, []);
  const clearTimers = () => {
    timers.current.forEach((t) => window.clearTimeout(t));
    timers.current = [];
  };

  /* ---------- loading a puzzle ---------- */

  const begin = useCallback(
    (next: Puzzle, nextCard?: PuzzleCard) => {
      clearTimers();
      resolved.current = false;
      shown.current.add(next.id);
      setPuzzle(next);
      setCard(nextCard);
      setPState(undefined);
      setOutcome(undefined);
      setFeedback(undefined);
      setHintLevel(0);
      setRevealed(false);
      setViewIndex(undefined);
      setPhase("intro");
      setGame(new Chess(next.fen));
      setStatus("ready");
      later(() => {
        const state = startPuzzle(next);
        boardRef.current?.animateMove(next.moves[0]);
        setPState(state);
        setPhase("solving");
        startedAt.current = Date.now();
      }, delay(650));
    },
    [setGame, later, delay]
  );

  const queryKey = `${query.mode}|${query.theme ?? ""}|${query.opening ?? ""}|${query.level}`;
  const ready = ratingReady && (query.mode !== "mine" || mistakesReady);
  // Mistakes are needed in review mode too, for cards made from own games.
  const reviewReady = query.mode !== "review" || mistakesReady;

  const loadNext = useCallback(async () => {
    setStatus("loading");
    setError(undefined);
    try {
      const result = await pickNextPuzzle({
        query,
        rating: ratingRef.current,
        mistakes: mistakesRef.current,
        skip: shown.current,
        now: new Date(),
      });
      if (result.kind === "puzzle") begin(result.puzzle, result.card);
      else {
        clearTimers();
        setPuzzle(undefined);
        setStatus("empty");
      }
    } catch (e) {
      setStatus("error");
      setError(e instanceof Error ? e.message : String(e));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queryKey, begin]);

  useEffect(() => {
    if (!ready || !reviewReady) return;
    shown.current = new Set();
    void loadNext();
    return clearTimers;
    // A new filter or mode starts a new run; rating changes do not reload.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queryKey, ready, reviewReady, reloadKey]);

  /* ---------- results ---------- */

  const resolve = useCallback(
    (solved: boolean, failure?: PuzzleAttempt["failure"]) => {
      if (resolved.current || !puzzle) return;
      resolved.current = true;
      setOutcome({ solved, failure });
      setSession((s) => {
        const streak = solved ? s.streak + 1 : 0;
        return {
          done: s.done + 1,
          solved: s.solved + (solved ? 1 : 0),
          streak,
          best: Math.max(s.best, streak),
        };
      });
      recordPuzzleResult({
        puzzle,
        mode: query.mode,
        solved,
        failure,
        ms: Date.now() - startedAt.current,
      })
        .then((recorded) => setOutcome((o) => (o ? { ...o, recorded } : o)))
        .catch(() =>
          setOutcome((o) =>
            o ? { ...o, recorded: { rated: false, queued: false } } : o
          )
        );
    },
    [puzzle, query.mode, setSession]
  );

  const finish = useCallback(() => {
    setPhase("done");
    setHintLevel(0);
  }, []);

  /* ---------- the owner's moves ---------- */

  const onMoveAttempt = useCallback(
    (move: Move): boolean => {
      if (phase !== "solving" || !pstate) return false;
      const result = applyUserMove(pstate, {
        from: move.from,
        to: move.to,
        promotion: move.promotion,
      });
      if (result.kind === "illegal") return false;
      if (result.kind === "wrong") {
        setPState(result.state);
        setFeedback({ kind: "wrong", san: move.san, square: move.to });
        playIllegalMoveSound();
        resolve(false, "wrong");
        return false;
      }
      setPState(result.state);
      setFeedback({ kind: "correct", san: result.san ?? move.san });
      setHintLevel(0);
      if (result.kind === "solved") {
        resolve(true);
        finish();
        return true;
      }
      // Correct: the opponent's scripted reply follows.
      const reply = result.reply;
      setPhase("replay");
      later(() => {
        if (reply) boardRef.current?.animateMove(reply.uci);
        if (result.state.solved) {
          resolve(true);
          finish();
        } else setPhase("solving");
      }, delay(420));
      return true;
    },
    [phase, pstate, resolve, finish, later, delay]
  );

  /* ---------- hint and solution ---------- */

  const hint = useCallback(() => {
    if (phase !== "solving" || !pstate) return;
    const { state } = takeHint(pstate);
    setPState(state);
    setHintLevel((h) => Math.min(h + 1, 2));
    resolve(false, "hint");
  }, [phase, pstate, resolve]);

  const showSolution = useCallback(() => {
    if (phase !== "solving" || !pstate) return;
    resolve(false, "solution");
    const remaining = pstate.puzzle.moves.slice(pstate.step);
    const shownState = revealSolution(pstate).state;
    setRevealed(true);
    setPhase("replay");
    setFeedback(undefined);
    setHintLevel(0);
    remaining.forEach((uci, i) => {
      later(
        () => boardRef.current?.animateMove(uci),
        delay(380) + i * delay(620)
      );
    });
    later(
      () => {
        setPState(shownState);
        finish();
      },
      delay(380) + remaining.length * delay(620)
    );
  }, [phase, pstate, resolve, later, delay, finish]);

  /* ---------- the solution line after the puzzle ---------- */

  const solution = useMemo(() => {
    if (!puzzle) return undefined;
    const extra = isMistakePuzzle(puzzle) ? puzzle.continuation : [];
    const uci = [...puzzle.moves, ...extra];
    return {
      uci,
      san: uciLineToSan(puzzle.fen, uci),
      startPly: plyOfFen(puzzle.fen),
      /** Moves that are part of the puzzle; the rest is engine continuation. */
      puzzleLength: puzzle.moves.length,
    };
  }, [puzzle]);

  /** Shows the position after `index + 1` moves of the solution line. */
  const viewMove = useCallback(
    (index: number) => {
      if (!puzzle || !solution || phase !== "done") return;
      const clamped = Math.max(-1, Math.min(index, solution.san.length - 1));
      setViewIndex(clamped);
      setGame(chessAt(puzzle.fen, solution.uci, clamped + 1));
    },
    [puzzle, solution, phase, setGame]
  );

  /** Index of the move shown on the board while stepping, or the puzzle's end. */
  const shownIndex =
    viewIndex ??
    (pstate ? Math.min(pstate.step, solution?.san.length ?? 0) - 1 : -1);

  /* ---------- board decorations ---------- */

  const expected = pstate ? expectedMove(pstate) : undefined;
  const arrows = useMemo<BoardArrow[]>(() => {
    if (phase === "solving" && hintLevel >= 2 && expected)
      return [
        {
          from: expected.from as Square,
          to: expected.to as Square,
          kind: "best",
        },
      ];
    return [];
  }, [phase, hintLevel, expected]);

  const squareMarks = useMemo<SquareMark[]>(() => {
    const marks: SquareMark[] = [];
    if (phase === "solving" && hintLevel >= 1 && expected)
      marks.push({
        square: expected.from as Square,
        ring: "best",
        highlight: "hint",
      });
    if (phase === "solving" && feedback?.kind === "wrong")
      marks.push({ square: feedback.square as Square, highlight: "bad" });
    return marks;
  }, [phase, hintLevel, expected, feedback]);

  const userColor =
    pstate?.userColor ??
    (puzzle ? (sideToMove(puzzle.fen) === "w" ? "b" : "w") : "w");

  return {
    boardRef,
    status,
    error,
    puzzle,
    card,
    pstate,
    phase,
    feedback,
    hintLevel,
    revealed,
    outcome,
    solution,
    shownIndex,
    userColor,
    arrows,
    squareMarks,
    onMoveAttempt,
    hint,
    showSolution,
    viewMove,
    next: loadNext,
    /** Opens one puzzle directly, for example a position from the owner's games. */
    play: begin,
    retry: () => setReloadKey((k) => k + 1),
  };
};

export type PuzzlePlayer = ReturnType<typeof usePuzzlePlayer>;
