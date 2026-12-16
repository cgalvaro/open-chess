// Saved games for the screens (spec A09 section 7). Every read and write goes
// through the storage layer (src/lib/storage/games), never IndexedDB directly.
import type { Chess } from "chess.js";
import { atom, useAtom } from "jotai";
import { useRouter } from "next/router";
import { useEffect, useState } from "react";
import { formatGameToDatabase } from "@/lib/chess";
import {
  addGame as storeGame,
  deleteGame as removeGame,
  getGameById,
  listGames,
  setGameEval as storeGameEval,
  subscribeGames,
  type StoredGame,
} from "@/lib/storage/games";
import { loadTree, writePgn } from "@/lib/tree";
import type { GameEval } from "@/types/eval";

// Shared by every mounted instance (one jotai store per page).
const gamesListAtom = atom<StoredGame[]>([]);
const fetchGamesAtom = atom(false);
const databaseReadyAtom = atom(false);

/** The PGN to store: the tree writer's output when the given PGN reads. */
const pgnToStore = (fallback: string, pgn?: string): string => {
  if (typeof pgn !== "string" || pgn === "") return fallback;
  try {
    return writePgn(loadTree(pgn));
  } catch {
    return fallback;
  }
};

const getGame = async (gameId: number): Promise<StoredGame | undefined> => {
  try {
    return await getGameById(gameId);
  } catch {
    return undefined;
  }
};

const addGame = async (game: Chess, pgn?: string): Promise<number> => {
  const record = formatGameToDatabase(game);
  return storeGame({ ...record, pgn: pgnToStore(record.pgn, pgn) });
};

const setGameEval = (gameId: number, evaluation: GameEval): Promise<void> =>
  storeGameEval(gameId, evaluation);

const deleteGame = (gameId: number): Promise<void> => removeGame(gameId);

export const useGameDatabase = (shouldFetchGames?: boolean) => {
  const [games, setGames] = useAtom(gamesListAtom);
  const [fetchGames, setFetchGames] = useAtom(fetchGamesAtom);
  const [isReady, setIsReady] = useAtom(databaseReadyAtom);
  const router = useRouter();
  const queryGameId = router.query.gameId;
  const urlKey = typeof queryGameId === "string" ? queryGameId : undefined;

  // The game of ?gameId=, tagged with the parameter it was loaded for, so a
  // value left from an earlier parameter is never shown.
  const [loaded, setLoaded] = useState<{
    key: string;
    game: StoredGame | undefined;
  }>();

  useEffect(() => {
    if (shouldFetchGames !== undefined) setFetchGames(shouldFetchGames);
  }, [shouldFetchGames, setFetchGames]);

  // Opening the connection once also migrates old rows.
  useEffect(() => {
    if (isReady) return;
    listGames().then(
      () => setIsReady(true),
      (error: unknown) => console.error(error)
    );
  }, [isReady, setIsReady]);

  useEffect(() => {
    if (!fetchGames) return;
    let active = true;
    const load = () => {
      listGames().then(
        (list) => {
          if (active) setGames(list);
        },
        (error: unknown) => console.error(error)
      );
    };
    load();
    const unsubscribe = subscribeGames(load);
    return () => {
      active = false;
      unsubscribe();
    };
  }, [fetchGames, setGames]);

  useEffect(() => {
    if (urlKey === undefined) return;
    let active = true;
    const id = parseInt(urlKey);
    const load = () => {
      void getGame(id).then((game) => {
        if (active) setLoaded({ key: urlKey, game });
      });
    };
    load();
    const unsubscribe = subscribeGames(load);
    return () => {
      active = false;
      unsubscribe();
    };
  }, [urlKey]);

  const gameFromUrl =
    urlKey !== undefined && loaded?.key === urlKey ? loaded.game : undefined;

  return {
    addGame,
    setGameEval,
    getGame,
    deleteGame,
    games,
    isReady,
    gameFromUrl,
  };
};
