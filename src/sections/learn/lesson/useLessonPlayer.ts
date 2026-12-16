// Drives one lesson on the board: the guided run, the takeaways, the recall
// quiz and its result. The pure state machines live in @/lib/lessons; this
// hook adds timing (opponent moves, refutations), the board position, hints,
// revisiting seen steps and the storage writes.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useMediaQuery } from "@mui/material";
import { useSetAtom } from "jotai";
import { Chess, Move } from "chess.js";
import type { BoardArrow, BoardHandle, SquareMark } from "@/components/board";
import type { Square } from "react-chessboard/dist/chessboard/types";
import {
  DEFAULT_MAX_TRIES,
  Lesson,
  LessonLine,
  LessonLineCard,
  LessonMistake,
  LessonStep,
  PlayerState,
  RecallState,
  currentStep,
  nextLine,
  playOpponent,
  recallLine,
  recallMove,
  recallNextLine,
  recallOpponent,
  recallStep,
  recordLessonCompletion,
  recordRecall,
  restartLine,
  startLesson,
  startRecall,
  submitMove,
} from "@/lib/lessons";
import { LessonPosition, resumeLesson } from "@/lib/lessons/learnPlan";
import { recordLearnActivity, saveLessonPosition } from "../data";
import { lessonGameAtom } from "../states";

export type Phase = "guided" | "summary" | "recall" | "result";
type Side1 = "w" | "b";

export type Feedback =
  | { kind: "expected"; san: string; side: Side1; num: string }
  | { kind: "alternative"; san: string; side: Side1; num: string; note: string }
  | {
      kind: "mistake";
      san: string;
      side: Side1;
      num: string;
      mistake: LessonMistake;
      /** Ply of the first refutation move. */
      startPly: number;
      /** Refutation moves played so far on the board. */
      shown: number;
      stage: "playing" | "back";
    }
  | { kind: "wrong"; san: string; side: Side1; num: string }
  | {
      kind: "hint";
      level: 1 | 2;
      san: string;
      side: Side1;
      num: string;
      piece: string;
    }
  | { kind: "correct"; san: string; side: Side1; num: string }
  | {
      kind: "recallWrong";
      san: string;
      side: Side1;
      num: string;
      triesLeft: number;
    }
  | { kind: "recallAlternative"; san: string; side: Side1; num: string }
  | { kind: "revealed"; san: string; side: Side1; num: string };

export interface RecallLineOutcome {
  lineId: string;
  title: string;
  errors: number;
  revealed: number;
  /** The spaced-review card after this quiz, if the line has one. */
  card?: LessonLineCard;
}

export interface RecallOutcome {
  lines: RecallLineOutcome[];
  /** False until the records are written. */
  saved: boolean;
  error?: string;
}

const PIECE_WORDS: Record<string, string> = {
  p: "pawn",
  n: "knight",
  b: "bishop",
  r: "rook",
  q: "queen",
  k: "king",
};

/** Ply index of the side to move in a FEN (0 = White's first move). */
export const plyOfFen = (fen: string): number => {
  const parts = fen.split(" ");
  const number = Math.max(1, parseInt(parts[5] ?? "1", 10) || 1);
  return (number - 1) * 2 + (parts[1] === "b" ? 1 : 0);
};

/** Move number label for the side to move: "3." or "3...". */
export const moveNumber = (fen: string): string => {
  const ply = plyOfFen(fen);
  return `${Math.floor(ply / 2) + 1}${ply % 2 ? "..." : "."}`;
};

const sideOfFen = (fen: string): Side1 =>
  fen.split(" ")[1] === "b" ? "b" : "w";

/** The board before step `i` of a line, with the previous move as last move. */
export const gameAt = (lesson: Lesson, line: LessonLine, i: number): Chess => {
  if (i <= 0 || !line.steps.length)
    return new Chess(line.steps[0]?.fen ?? line.startFen ?? lesson.startFen);
  const prev = line.steps[Math.min(i, line.steps.length) - 1];
  const chess = new Chess(prev.fen);
  chess.move(prev.san);
  return chess;
};

const uciSquares = (uci: string) => ({
  from: uci.slice(0, 2) as Square,
  to: uci.slice(2, 4) as Square,
});

export const stepArrows = (step: LessonStep | undefined): BoardArrow[] =>
  (step?.arrows ?? []).map((a) => ({
    from: a.from as Square,
    to: a.to as Square,
    kind: a.kind ?? "idea",
  }));

export const stepMarks = (step: LessonStep | undefined): SquareMark[] =>
  (step?.squares ?? []).map((s) =>
    s.kind === "key"
      ? { square: s.square as Square, ring: true }
      : { square: s.square as Square, highlight: s.kind }
  );

export interface LessonPlayerOptions {
  lesson: Lesson;
  /** "lesson": guided run then recall. "review": recall of `reviewLines` only. */
  mode: "lesson" | "review";
  reviewLines?: string[];
  /** Where to resume a guided run. */
  resume?: LessonPosition;
}

export const useLessonPlayer = ({
  lesson,
  mode,
  reviewLines,
  resume,
}: LessonPlayerOptions) => {
  const setGame = useSetAtom(lessonGameAtom);
  const boardRef = useRef<BoardHandle>(null);
  const reducedMotion = useMediaQuery("(prefers-reduced-motion: reduce)");
  const ms = useCallback(
    (n: number) => (reducedMotion ? Math.min(n, 150) : n),
    [reducedMotion]
  );

  const recallIds = useMemo(() => {
    const ids = (reviewLines ?? []).filter((id) =>
      lesson.lines.some((l) => l.id === id)
    );
    return ids.length ? ids : undefined;
  }, [lesson, reviewLines]);

  const [phase, setPhase] = useState<Phase>(
    mode === "review" ? "recall" : "guided"
  );
  const [player, setPlayer] = useState<PlayerState>(() =>
    resume ? resumeLesson(lesson, resume) : startLesson(lesson)
  );
  const [recall, setRecall] = useState<RecallState | undefined>(() =>
    mode === "review" ? startRecall(lesson, recallIds) : undefined
  );
  const [feedback, setFeedback] = useState<Feedback>();
  /** The last opponent move and its note. */
  const [reply, setReply] = useState<{ step: LessonStep; ply: number }>();
  /** Index of a seen step being revisited, or null when live. */
  const [view, setView] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [hint, setHint] = useState<0 | 1 | 2>(0);
  const [revealArrow, setRevealArrow] = useState<BoardArrow>();
  const [outcome, setOutcome] = useState<RecallOutcome>();
  const [resumed, setResumed] = useState(
    !!resume && (resume.lineIndex > 0 || resume.stepIndex > 0)
  );

  const timers = useRef<number[]>([]);
  const later = useCallback((fn: () => void, delay: number) => {
    timers.current.push(window.setTimeout(fn, delay));
  }, []);
  const clearTimers = useCallback(() => {
    timers.current.forEach((t) => window.clearTimeout(t));
    timers.current = [];
  }, []);
  useEffect(() => clearTimers, [clearTimers]);

  const guidedLine = lesson.lines[player.lineIndex];
  const quizLine = recall ? recallLine(lesson, recall) : undefined;

  // First position on the board.
  useEffect(() => {
    if (mode === "review" && recall) {
      setGame(gameAt(lesson, recallLine(lesson, recall), 0));
    } else {
      setGame(gameAt(lesson, lesson.lines[player.lineIndex], player.stepIndex));
    }
    // Only when the lesson changes; later positions come from the actions.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lesson.id]);

  /** Plays a move with the animation, or jumps there if the board disagrees. */
  const animate = useCallback(
    (san: string, fallback: () => Chess) => {
      const played = boardRef.current?.animateMove(san);
      if (!played) setGame(fallback());
    },
    [setGame]
  );

  /* ---------- opponent moves ---------- */

  useEffect(() => {
    if (phase !== "guided" || player.status !== "opponent") return;
    if (busy || view !== null) return;
    const step = currentStep(lesson, player);
    if (!step) return;
    const t = window.setTimeout(
      () => {
        const line = lesson.lines[player.lineIndex];
        animate(step.san, () => gameAt(lesson, line, player.stepIndex + 1));
        setPlayer(playOpponent(lesson, player).state);
        setReply({ step, ply: plyOfFen(step.fen) });
      },
      ms(player.stepIndex === 0 ? 800 : 650)
    );
    return () => window.clearTimeout(t);
  }, [phase, player, busy, view, lesson, animate, ms]);

  useEffect(() => {
    if (phase !== "recall" || !recall || recall.status !== "opponent") return;
    if (busy) return;
    const line = recallLine(lesson, recall);
    const step = line.steps[recall.stepIndex];
    const t = window.setTimeout(
      () => {
        animate(step.san, () => gameAt(lesson, line, recall.stepIndex + 1));
        setRecall(recallOpponent(lesson, recall));
      },
      ms(recall.stepIndex === 0 ? 800 : 600)
    );
    return () => window.clearTimeout(t);
  }, [phase, recall, busy, lesson, animate, ms]);

  /* ---------- storage ---------- */

  useEffect(() => {
    if (mode !== "lesson" || phase !== "guided") return;
    if (player.status === "finished") return;
    if (player.lineIndex === 0 && player.stepIndex === 0) return;
    saveLessonPosition(lesson, player).catch(() => undefined);
  }, [mode, phase, lesson, player]);

  useEffect(() => {
    if (player.status === "lineDone")
      recordLearnActivity().catch(() => undefined);
  }, [player.status]);

  /* ---------- the owner's moves ---------- */

  const startRefutation = useCallback(
    (mistake: LessonMistake, san: string, side: Side1, state: PlayerState) => {
      const step = currentStep(lesson, state)!;
      const line = lesson.lines[state.lineIndex];
      const after = new Chess(step.fen);
      after.move(mistake.san);
      const base: Feedback = {
        kind: "mistake",
        san,
        side,
        num: moveNumber(step.fen),
        mistake,
        startPly: plyOfFen(after.fen()),
        shown: 0,
        stage: "playing",
      };
      clearTimers();
      setBusy(true);
      setFeedback(base);
      const gap = ms(900);
      mistake.refutation.forEach((ref, i) => {
        later(
          () => {
            boardRef.current?.animateMove(ref.san);
            setFeedback({ ...base, shown: i + 1 });
          },
          gap * (i + 1)
        );
      });
      later(
        () => {
          setGame(gameAt(lesson, line, state.stepIndex));
          setFeedback({
            ...base,
            shown: mistake.refutation.length,
            stage: "back",
          });
          setBusy(false);
        },
        gap * mistake.refutation.length + ms(1500)
      );
    },
    [lesson, later, clearTimers, ms, setGame]
  );

  /** Plays a known mistake and its refutation again. */
  const replayMistake = useCallback(() => {
    if (feedback?.kind !== "mistake" || busy || phase !== "guided") return;
    const step = currentStep(lesson, player);
    if (!step) return;
    animate(feedback.mistake.san, () => {
      const c = new Chess(step.fen);
      c.move(feedback.mistake.san);
      return c;
    });
    startRefutation(feedback.mistake, feedback.san, feedback.side, player);
  }, [feedback, busy, phase, lesson, player, animate, startRefutation]);

  const onMoveAttempt = useCallback(
    (move: Move): boolean => {
      if (busy || view !== null) return false;
      const input = { from: move.from, to: move.to, promotion: move.promotion };
      const side = move.color;
      const num = moveNumber(move.before);
      if (phase === "guided") {
        if (player.status !== "learner") return false;
        const { state, verdict } = submitMove(lesson, player, input);
        setHint(0);
        setResumed(false);
        switch (verdict.kind) {
          case "expected":
            setPlayer(state);
            setFeedback({ kind: "expected", san: move.san, side, num });
            return true;
          case "alternative":
            setPlayer(state);
            setFeedback({
              kind: "alternative",
              san: move.san,
              side,
              num,
              note: verdict.alternative.note,
            });
            return false;
          case "mistake":
            setPlayer(state);
            startRefutation(verdict.mistake, move.san, side, state);
            return true;
          case "wrong":
            setPlayer(state);
            setFeedback({ kind: "wrong", san: move.san, side, num });
            return false;
          default:
            return false;
        }
      }
      if (phase === "recall" && recall && recall.status === "learner") {
        const step = recallStep(lesson, recall)!;
        const { state, verdict } = recallMove(lesson, recall, input);
        switch (verdict.kind) {
          case "correct":
            setRecall(state);
            setFeedback({ kind: "correct", san: move.san, side, num });
            return true;
          case "alternative":
            setFeedback({
              kind: "recallAlternative",
              san: move.san,
              side,
              num,
            });
            return false;
          case "wrong":
            setRecall(state);
            setFeedback({
              kind: "recallWrong",
              san: move.san,
              side,
              num,
              triesLeft: DEFAULT_MAX_TRIES - state.tries,
            });
            return false;
          case "revealed": {
            const line = recallLine(lesson, recall);
            const at = recall.stepIndex;
            setRecall(state);
            setFeedback({
              kind: "revealed",
              san: step.san,
              side,
              num: moveNumber(step.fen),
            });
            setBusy(true);
            setRevealArrow({ ...uciSquares(step.uci), kind: "best" });
            later(() => {
              animate(step.san, () => gameAt(lesson, line, at + 1));
            }, ms(700));
            later(() => {
              setRevealArrow(undefined);
              setBusy(false);
            }, ms(1500));
            return false;
          }
          default:
            return false;
        }
      }
      return false;
    },
    [
      busy,
      view,
      phase,
      player,
      recall,
      lesson,
      startRefutation,
      later,
      animate,
      ms,
    ]
  );

  /* ---------- controls ---------- */

  const goLive = useCallback(() => {
    if (view === null) return;
    setView(null);
    setGame(gameAt(lesson, guidedLine, player.stepIndex));
  }, [view, lesson, guidedLine, player.stepIndex, setGame]);

  const showStep = useCallback(
    (i: number) => {
      if (phase !== "guided" || busy) return;
      if (i >= player.stepIndex) {
        goLive();
        return;
      }
      if (i < 0) return;
      setView(i);
      setGame(gameAt(lesson, guidedLine, i));
    },
    [phase, busy, player.stepIndex, goLive, lesson, guidedLine, setGame]
  );

  const back = useCallback(
    () => showStep((view ?? player.stepIndex) - 1),
    [showStep, view, player.stepIndex]
  );
  const forward = useCallback(() => {
    if (view === null) return;
    showStep(view + 1);
  }, [showStep, view]);

  const takeHint = useCallback(() => {
    if (phase !== "guided" || busy || player.status !== "learner") return;
    if (view !== null) goLive();
    const step = currentStep(lesson, player);
    if (!step) return;
    const level: 1 | 2 = hint >= 1 ? 2 : 1;
    const piece =
      new Chess(step.fen).get(step.uci.slice(0, 2) as Square)?.type ?? "p";
    setHint(level);
    setFeedback({
      kind: "hint",
      level,
      san: step.san,
      side: sideOfFen(step.fen),
      num: moveNumber(step.fen),
      piece: PIECE_WORDS[piece] ?? "piece",
    });
  }, [phase, busy, player, view, goLive, lesson, hint]);

  const finishGuided = useCallback(
    (state: PlayerState) => {
      setPhase("summary");
      recordLessonCompletion(lesson, state)
        .then(() => recordLearnActivity())
        .catch(() => undefined);
    },
    [lesson]
  );

  const continueLine = useCallback(() => {
    if (phase !== "guided" || player.status !== "lineDone" || busy) return;
    const s = nextLine(lesson, player);
    setFeedback(undefined);
    setReply(undefined);
    setView(null);
    setHint(0);
    setPlayer(s);
    if (s.status === "finished") {
      finishGuided(s);
      return;
    }
    setGame(gameAt(lesson, lesson.lines[s.lineIndex], 0));
  }, [phase, player, busy, lesson, finishGuided, setGame]);

  const restart = useCallback(() => {
    if (phase !== "guided") return;
    clearTimers();
    setBusy(false);
    const s = restartLine(lesson, player);
    setPlayer(s);
    setFeedback(undefined);
    setReply(undefined);
    setView(null);
    setHint(0);
    setGame(gameAt(lesson, lesson.lines[s.lineIndex], 0));
  }, [phase, clearTimers, lesson, player, setGame]);

  const restartLesson = useCallback(() => {
    clearTimers();
    setBusy(false);
    const s = startLesson(lesson);
    setResumed(false);
    setPhase("guided");
    setPlayer(s);
    setRecall(undefined);
    setOutcome(undefined);
    setFeedback(undefined);
    setReply(undefined);
    setView(null);
    setHint(0);
    setGame(gameAt(lesson, lesson.lines[0], 0));
  }, [clearTimers, lesson, setGame]);

  const beginRecall = useCallback(() => {
    const r = startRecall(lesson, recallIds);
    clearTimers();
    setBusy(false);
    setRecall(r);
    setOutcome(undefined);
    setFeedback(undefined);
    setReply(undefined);
    setView(null);
    setPhase("recall");
    setGame(gameAt(lesson, recallLine(lesson, r), 0));
  }, [lesson, recallIds, clearTimers, setGame]);

  const finishRecall = useCallback(
    (s: RecallState) => {
      setRecall(s);
      setPhase("result");
      setFeedback(undefined);
      const lines = s.results.map((r) => ({
        lineId: r.lineId,
        title: lesson.lines.find((l) => l.id === r.lineId)?.title ?? r.lineId,
        errors: r.errors,
        revealed: r.revealed,
      }));
      setOutcome({ lines, saved: false });
      recordRecall(lesson, s)
        .then(({ cards }) => {
          setOutcome({
            lines: lines.map((l) => ({
              ...l,
              card: cards.find((c) => c.lineId === l.lineId),
            })),
            saved: true,
          });
          return recordLearnActivity();
        })
        .catch((e: unknown) =>
          setOutcome({
            lines,
            saved: false,
            error: e instanceof Error ? e.message : String(e),
          })
        );
    },
    [lesson]
  );

  const continueRecall = useCallback(() => {
    if (phase !== "recall" || !recall || recall.status !== "lineDone" || busy)
      return;
    const s = recallNextLine(lesson, recall);
    if (s.status === "finished") {
      finishRecall(s);
      return;
    }
    setRecall(s);
    setFeedback(undefined);
    setGame(gameAt(lesson, recallLine(lesson, s), 0));
  }, [phase, recall, busy, lesson, finishRecall, setGame]);

  /* ---------- what the board shows ---------- */

  const shownIndex = view ?? player.stepIndex;
  const shownStep =
    phase === "guided" ? guidedLine.steps[shownIndex] : undefined;

  const arrows = useMemo<BoardArrow[]>(() => {
    if (phase === "recall") return revealArrow ? [revealArrow] : [];
    if (phase !== "guided" || busy) return [];
    if (view === null && player.status !== "learner") return [];
    const list = stepArrows(shownStep);
    if (view === null && hint === 2 && shownStep) {
      const m = uciSquares(shownStep.uci);
      return [
        ...list.filter((a) => !(a.from === m.from && a.to === m.to)),
        { ...m, kind: "best" },
      ];
    }
    return list;
  }, [phase, revealArrow, busy, view, player.status, shownStep, hint]);

  const squareMarks = useMemo<SquareMark[]>(() => {
    if (phase !== "guided" || busy) return [];
    if (view === null && player.status !== "learner") return [];
    const marks = stepMarks(shownStep);
    if (view === null && hint >= 1 && shownStep) {
      const from = shownStep.uci.slice(0, 2) as Square;
      return [
        ...marks.filter((m) => m.square !== from),
        { square: from, highlight: "hint", ring: "best" },
      ];
    }
    return marks;
  }, [phase, busy, view, player.status, shownStep, hint]);

  const interactive =
    !busy &&
    ((phase === "guided" && view === null && player.status === "learner") ||
      (phase === "recall" && recall?.status === "learner"));

  return {
    lesson,
    mode,
    phase,
    player,
    recall,
    guidedLine,
    quizLine,
    feedback,
    reply,
    view,
    shownIndex,
    shownStep,
    busy,
    hint,
    outcome,
    resumed,
    boardRef,
    arrows,
    squareMarks,
    interactive,
    onMoveAttempt,
    actions: {
      back,
      forward,
      goLive,
      showStep,
      hint: takeHint,
      continueLine,
      restart,
      restartLesson,
      beginRecall,
      continueRecall,
      replayMistake,
    },
  };
};

export type LessonPlayer = ReturnType<typeof useLessonPlayer>;
