// The game review button of the analysis panel (spec A09 section 10). It is
// always mounted on the analysis page, so it also owns the live evaluation
// of the board position through useCurrentPosition.
import { Button } from "@mui/material";
import { useAtom, useAtomValue, useSetAtom, useStore } from "jotai";
import { useCallback, useEffect } from "react";
import { useEngine } from "@/hooks/useEngine";
import { useGameDatabase } from "@/hooks/useGameDatabase";
import { usePlayersData } from "@/hooks/usePlayersData";
import { countMoves, getEvaluateParams } from "@/lib/tree";
import type { SavedEvals } from "@/types/eval";
import { useCurrentPosition } from "../hooks/useCurrentPosition";
import { recordReviewActivity } from "../reviewActivity";
import {
  attachReviewAtom,
  engineDepthAtom,
  engineMultiPvAtom,
  engineNameAtom,
  engineWorkersNbAtom,
  evaluationProgressAtom,
  gameAtom,
  gameEvalAtom,
  reviewRequestedAtom,
  savedEvalsAtom,
  treeAtom,
} from "../states";

export default function AnalyzeButton() {
  const store = useStore();
  const engineName = useAtomValue(engineNameAtom);
  const engine = useEngine(engineName);
  useCurrentPosition(engine);

  const tree = useAtomValue(treeAtom);
  const gameEval = useAtomValue(gameEvalAtom);
  const depth = useAtomValue(engineDepthAtom);
  const multiPv = useAtomValue(engineMultiPvAtom);
  const workersNb = useAtomValue(engineWorkersNbAtom);
  const [progress, setProgress] = useAtom(evaluationProgressAtom);
  const [reviewRequested, setReviewRequested] = useAtom(reviewRequestedAtom);
  const attachReview = useSetAtom(attachReviewAtom);
  const setSavedEvals = useSetAtom(savedEvalsAtom);
  const { setGameEval, gameFromUrl } = useGameDatabase();
  const { white, black } = usePlayersData(gameAtom);

  // A new engine starts with no review running.
  useEffect(() => {
    setProgress(0);
  }, [engine, setProgress]);

  const mainLineMoves = getEvaluateParams(tree).uciMoves.length;
  const readyToReview =
    !!engine && engine.getIsReady() && mainLineMoves > 0 && progress === 0;

  const startReview = useCallback(async () => {
    // The review is always of the main line, as it is now.
    const { fens, uciMoves } = getEvaluateParams(store.get(treeAtom));
    if (!engine || !engine.getIsReady() || fens.length === 0) return;
    if (store.get(evaluationProgressAtom) !== 0) return;

    let result;
    try {
      result = await engine.evaluateGame({
        fens,
        uciMoves,
        depth,
        multiPv,
        setEvaluationProgress: setProgress,
        playersRatings: { white: white.rating, black: black.rating },
        workersNb,
      });
    } catch (error) {
      // Decision Q2: a failed review frees the button again.
      setProgress(0);
      console.error(error);
      return;
    }
    setProgress(0);

    const attached = attachReview({
      gameEval: result,
      rootFen: fens[0],
      key: uciMoves.join(" "),
    });
    if (attached) {
      void recordReviewActivity();
      if (gameFromUrl) {
        setGameEval(gameFromUrl.id, result).catch((error: unknown) =>
          console.error(error)
        );
      }
    }

    // Evaluations belong to positions, so they stay useful either way.
    setSavedEvals((saved) => {
      const next: SavedEvals = { ...saved };
      fens.forEach((fen, i) => {
        const reviewed = result.positions[i];
        if (reviewed) next[fen] = { ...reviewed, engine: engineName };
      });
      return next;
    });
  }, [
    engine,
    store,
    depth,
    multiPv,
    workersNb,
    white.rating,
    black.rating,
    setProgress,
    attachReview,
    gameFromUrl,
    setGameEval,
    setSavedEvals,
    engineName,
  ]);

  useEffect(() => {
    if (!reviewRequested || gameEval || !readyToReview) return;
    setReviewRequested(false);
    void startReview();
  }, [
    reviewRequested,
    gameEval,
    readyToReview,
    setReviewRequested,
    startReview,
  ]);

  if (progress !== 0 || countMoves(tree) === 0 || mainLineMoves === 0) {
    return null;
  }

  return (
    <Button
      variant={gameEval ? "text" : "contained"}
      size="medium"
      disabled={!readyToReview}
      onClick={() => void startReview()}
    >
      {gameEval ? "Analyse again" : "Analyse game"}
    </Button>
  );
}
