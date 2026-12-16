import { IconButton, Tooltip } from "@mui/material";
import { useAtomValue, useSetAtom } from "jotai";
import { useRouter } from "next/router";
import { useMemo, useState } from "react";
import { UiIcon } from "@/components/ui";
import { useGameDatabase } from "@/hooks/useGameDatabase";
import { setGameHeaders } from "@/lib/chess";
import { setGamePgn } from "@/lib/storage/games";
import {
  chessForMainLine,
  countMoves,
  GameTree,
  loadTree,
  setHeader,
  writePgn,
} from "@/lib/tree";
import {
  evaluationProgressAtom,
  gameEvalAtom,
  gameLoadedAtom,
  setTreeAtom,
  treeAtom,
} from "../states";
import { findStoredGame } from "@/sections/loadGame/duplicates";

/** The saved PGN as the tree writer would write it, to spot changes. */
const normalized = (pgn: string): string | undefined => {
  try {
    return writePgn(loadTree(pgn));
  } catch {
    return undefined;
  }
};

/**
 * Saves the game with its variations, comments and review to Games. An icon
 * button in the toolbar: the games icon, a green check once saved, and the
 * games icon again when a saved game has unsaved variations or comments.
 */
export default function SaveButton() {
  const tree = useAtomValue(treeAtom);
  const gameLoaded = useAtomValue(gameLoadedAtom);
  const gameEval = useAtomValue(gameEvalAtom);
  const evaluationProgress = useAtomValue(evaluationProgressAtom);
  const { addGame, setGameEval, gameFromUrl } = useGameDatabase();
  const router = useRouter();
  const setTree = useSetAtom(setTreeAtom);
  const [busy, setBusy] = useState(false);

  const pgn = useMemo(() => writePgn(tree), [tree]);
  const savedPgn = useMemo(
    () => (gameFromUrl ? normalized(gameFromUrl.pgn) : undefined),
    [gameFromUrl]
  );
  const hasMoves = countMoves(tree) > 0;
  const saved = !!gameFromUrl;
  const dirty = saved && savedPgn !== undefined && savedPgn !== pgn;
  const enableSave = !busy && ((!saved && hasMoves) || dirty);

  const save = async () => {
    if (!enableSave) return;
    setBusy(true);
    try {
      if (gameFromUrl) {
        await setGamePgn(gameFromUrl.id, pgn);
        return;
      }

      // Moves played from scratch get the app's headers (date, players).
      let toSave: GameTree = tree;
      const chess = chessForMainLine(tree);
      if (!gameLoaded) {
        setGameHeaders(chess);
        for (const [key, value] of Object.entries(chess.getHeaders())) {
          if (value && tree.headers[key] === undefined) {
            toSave = setHeader(toSave, key, value);
          }
        }
      }

      // The board keeps the headers it was saved with, so the saved game
      // opening from the address matches it and nothing reloads.
      if (toSave !== tree) setTree({ tree: toSave });
      const toSavePgn = writePgn(toSave);
      // A chess.com game already in Games (the automatic import, an earlier
      // save) is updated with the board's variations and comments, not
      // stored a second time.
      const match = await findStoredGame(toSavePgn);
      let gameId: number;
      if (match?.kind === "live" && match.id !== undefined) {
        gameId = match.id;
        await setGamePgn(gameId, toSavePgn);
      } else {
        gameId = await addGame(chess, toSavePgn);
      }
      if (gameEval) {
        await setGameEval(gameId, gameEval);
      }
      await router.replace(
        {
          query: { gameId },
          pathname: router.pathname,
        },
        undefined,
        { shallow: true, scroll: false }
      );
    } finally {
      setBusy(false);
    }
  };

  if (evaluationProgress || (!hasMoves && !saved)) return null;

  const label = dirty
    ? "Save changes to Games"
    : saved
      ? "Saved in Games"
      : "Save to Games";
  const done = saved && !dirty;

  return (
    <Tooltip title={label}>
      <span style={{ display: "inline-flex" }}>
        <IconButton
          onClick={save}
          disabled={!enableSave}
          aria-label={label}
          sx={{
            width: 40,
            height: 40,
            color: done ? "var(--color-accent)" : "var(--color-ink)",
            "&.Mui-disabled": {
              color: done ? "var(--color-accent)" : undefined,
            },
            "&::after": { content: '""', position: "absolute", inset: -2 },
          }}
        >
          <UiIcon name={done ? "check" : "games"} size={18} />
        </IconButton>
      </span>
    </Tooltip>
  );
}
