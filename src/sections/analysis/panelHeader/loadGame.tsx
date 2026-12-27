import type { Chess } from "chess.js";
import { useAtomValue, useStore } from "jotai";
import { useRouter } from "next/router";
import { useCallback, useEffect, useRef } from "react";
import { useGameDatabase } from "@/hooks/useGameDatabase";
import { fetchLichessGame } from "@/lib/lichess";
import { countMoves, mainLineIdAt } from "@/lib/tree";
import LoadGameButton from "@/sections/loadGame/loadGameButton";
import { isMyName } from "@/sections/settings/accountsStore";
import { ownerOrientation } from "../orientation";
import {
  cursorAtom,
  evaluationProgressAtom,
  gameLoadedAtom,
  treeAtom,
} from "../states";
import { loadIncoming, orientationFromHeaders } from "./loadSource";

interface Props {
  variant?: "contained" | "outlined";
  /** The big full-width call to action of the empty screen. */
  hero?: boolean;
}

/**
 * The load action and the three ways a game reaches the board: the dialog,
 * a saved game opened from Games (?gameId=) and a Lichess game
 * (?lichessGameId=). Nothing is drawn while a review runs.
 */
export default function LoadGame({ variant, hero = false }: Props) {
  const store = useStore();
  const router = useRouter();
  const tree = useAtomValue(treeAtom);
  const gameLoaded = useAtomValue(gameLoadedAtom);
  const progress = useAtomValue(evaluationProgressAtom);
  const { gameFromUrl } = useGameDatabase();
  const lichessId = router.query.lichessGameId;
  const lichessOrientation = router.query.orientation;
  // ?ply= opens a saved game at one of its moves.
  const ply = Number(router.query.ply);

  // The source and text loaded last, so a saved game that comes back after a
  // save (or a repeated link) does not load again.
  const last = useRef<{ key: string; text: string } | undefined>(undefined);

  const fromDialog = useCallback(
    async (game: Chess, pgn: string) => {
      await router.replace(
        { pathname: router.pathname, query: {} },
        undefined,
        {
          shallow: true,
          scroll: false,
        }
      );
      last.current = undefined;
      loadIncoming(store, {
        pgn,
        fallbackPgn: game.pgn(),
        orientation: orientationFromHeaders(isMyName),
        keepEqual: false,
      });
    },
    [router, store]
  );

  useEffect(() => {
    if (!gameFromUrl) return;
    const key = `game:${gameFromUrl.id}`;
    if (last.current?.key === key && last.current.text === gameFromUrl.pgn) {
      return;
    }
    last.current = { key, text: gameFromUrl.pgn };
    loadIncoming(store, {
      pgn: gameFromUrl.pgn,
      orientation: ownerOrientation(
        gameFromUrl.white?.name,
        gameFromUrl.black?.name,
        isMyName
      ),
      gameEval: gameFromUrl.eval,
      keepEqual: true,
    });
    const at = ply > 0 ? mainLineIdAt(store.get(treeAtom), ply) : undefined;
    if (at !== undefined) store.set(cursorAtom, at);
  }, [gameFromUrl, store, ply]);

  useEffect(() => {
    if (typeof lichessId !== "string" || lichessId === "") return;
    const key = `lichess:${lichessId}`;
    const white = lichessOrientation !== "black";
    let active = true;
    void fetchLichessGame(lichessId).then((text) => {
      if (!active || typeof text !== "string") return;
      if (last.current?.key === key && last.current.text === text) return;
      last.current = { key, text };
      loadIncoming(store, { pgn: text, orientation: white, keepEqual: true });
    });
    return () => {
      active = false;
    };
  }, [lichessId, lichessOrientation, store]);

  if (progress > 0) return null;

  const hasGame = !!gameFromUrl || gameLoaded || countMoves(tree) > 0;

  return (
    <LoadGameButton
      setGame={fromDialog}
      label={hasGame ? "Load another" : "Load a game"}
      size={hero ? "large" : "medium"}
      variant={variant ?? (hasGame ? "outlined" : "contained")}
    />
  );
}
