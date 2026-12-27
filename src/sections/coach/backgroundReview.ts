// The one background reviewer of the app, wired to the games store and the
// engine. It starts only when the owner asks, or by itself when they turned
// that on, and it steps aside on the screens that need the processor.
import { useAtomValue } from "jotai";
import { atomWithStorage } from "jotai/utils";
import { useRouter } from "next/router";
import { useEffect, useSyncExternalStore } from "react";
import { DEFAULT_ENGINE } from "@/constants";
import { createReviewer, type ReviewerDeps } from "@/lib/autoReview";
import {
  getGameById,
  listGames,
  setGameEval,
  subscribeGames,
} from "@/lib/storage/games";
import { getEvaluateParams, loadTree } from "@/lib/tree";
import { createEngine, isWasmSupported } from "@/lib/uci";
import { recordReviewActivity } from "@/sections/analysis/reviewActivity";
import { readKnownUsernames } from "@/sections/games/gameSummary";
import { gamesToReview, opponentOf } from "./data";

/** Quick enough for a long list, deep enough to be sure of a mistake. */
export const QUICK_DEPTH = 12;
const LINES = 2;
const LOCK = "open-chess-background-review";

const deps: ReviewerDeps = {
  loadJobs: async () =>
    gamesToReview(await listGames(), readKnownUsernames()).map((g) => ({
      id: g.id,
      label: opponentOf(g, g.side),
    })),
  createEngine: async () => {
    if (!isWasmSupported())
      throw new Error("This browser cannot run the engine");
    const engine = await createEngine(DEFAULT_ENGINE);
    // One core, or two on a machine with plenty: the owner is using it too.
    const workersNb = (navigator.hardwareConcurrency ?? 2) >= 8 ? 2 : 1;
    return {
      review: async (job, onProgress) => {
        const game = await getGameById(job.id);
        // Reviewed or deleted in the meantime.
        if (!game || game.eval) return undefined;
        const { fens, uciMoves } = getEvaluateParams(loadTree(game.pgn));
        if (!uciMoves.length) return undefined;
        return engine.evaluateGame({
          fens,
          uciMoves,
          depth: QUICK_DEPTH,
          multiPv: LINES,
          workersNb,
          setEvaluationProgress: onProgress,
          playersRatings: {
            white: game.white.rating,
            black: game.black.rating,
          },
        });
      },
      shutdown: () => engine.shutdown(),
    };
  },
  save: setGameEval,
  withLock: async (work) => {
    if (typeof navigator === "undefined" || !navigator.locks) {
      await work();
      return true;
    }
    return navigator.locks.request(
      LOCK,
      { ifAvailable: true },
      async (lock) => {
        if (!lock) return false;
        await work();
        return true;
      }
    );
  },
};

export const reviewer = createReviewer(deps);

/** Starting it by hand counts as a day of training; a silent run does not. */
export const startReviewing = () => {
  void recordReviewActivity();
  reviewer.start();
};

export const useReviewer = () =>
  useSyncExternalStore(
    reviewer.subscribe,
    reviewer.getStatus,
    reviewer.getStatus
  );

/** Review new games without asking. Off until the owner turns it on. */
export const autoReviewAtom = atomWithStorage("auto-review", false, undefined, {
  getOnInit: true,
});

/** Screens with an engine or a clock of their own. */
const BUSY = ["/analysis", "/play/game"];

/** Mounted once, with the other background services. */
export const useBackgroundReview = () => {
  const { pathname } = useRouter();
  const auto = useAtomValue(autoReviewAtom);

  useEffect(() => {
    reviewer.setPaused(BUSY.includes(pathname));
  }, [pathname]);

  useEffect(() => {
    if (!auto) return;
    // After the first screen has settled, and again when games come in.
    let timer = setTimeout(reviewer.start, 4000);
    const unsubscribe = subscribeGames(() => {
      if (reviewer.getStatus().state !== "idle") return;
      clearTimeout(timer);
      timer = setTimeout(reviewer.start, 4000);
    });
    return () => {
      clearTimeout(timer);
      unsubscribe();
    };
  }, [auto]);
};
