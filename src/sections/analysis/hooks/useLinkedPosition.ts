import { useSetAtom } from "jotai";
import { useRouter } from "next/router";
import { useEffect, useRef } from "react";
import { treeFromLink } from "@/lib/tree";
import {
  cursorAtom,
  evaluationProgressAtom,
  gameEvalAtom,
  gameLoadedAtom,
  reviewedLineAtom,
  reviewRequestedAtom,
  treeAtom,
  treeNoticeAtom,
} from "../states";

const first = (value: string | string[] | undefined) =>
  Array.isArray(value) ? value[0] : value;

/**
 * Opens a position or a line passed by another screen in the address:
 * ?fen=, ?pgn=, ?moves=e4,c6 (with an optional ?ply=). Puzzles, the
 * explorer and lessons link here this way. A saved game (?gameId=) wins.
 */
export function useLinkedPosition() {
  const router = useRouter();
  const setTree = useSetAtom(treeAtom);
  const setCursor = useSetAtom(cursorAtom);
  const setEval = useSetAtom(gameEvalAtom);
  const setReviewed = useSetAtom(reviewedLineAtom);
  const setLoaded = useSetAtom(gameLoadedAtom);
  const setRequested = useSetAtom(reviewRequestedAtom);
  const setProgress = useSetAtom(evaluationProgressAtom);
  const setNotice = useSetAtom(treeNoticeAtom);
  const applied = useRef<string>(undefined);

  const { gameId, fen, pgn, moves, ply } = router.query;

  useEffect(() => {
    if (!router.isReady || gameId !== undefined) return;
    const params = {
      fen: first(fen),
      pgn: first(pgn),
      moves: first(moves),
      ply: first(ply),
    };
    const key = JSON.stringify(params);
    if (!params.fen && !params.pgn && !params.moves) return;
    if (applied.current === key) return;
    applied.current = key;

    try {
      const linked = treeFromLink(params);
      if (!linked) return;
      setTree(linked.tree);
      setCursor(linked.nodeId);
      setEval(undefined);
      setReviewed(undefined);
      setProgress(0);
      setRequested(false);
      // A full game (players in its headers) counts as loaded.
      setLoaded(!!linked.tree.headers.White);
    } catch {
      setNotice({
        message: "The position in this link could not be read",
      });
    }
  }, [
    router.isReady,
    gameId,
    fen,
    pgn,
    moves,
    ply,
    setTree,
    setCursor,
    setEval,
    setReviewed,
    setLoaded,
    setRequested,
    setProgress,
    setNotice,
  ]);
}
