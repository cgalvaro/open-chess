import { useEffect, useMemo, useState } from "react";
import { useGameDatabase } from "@/hooks/useGameDatabase";
import { subscribeAccounts } from "@/sections/settings/accountsStore";
import {
  GameSummary,
  OpeningNamer,
  readKnownUsernames,
  sortNewestFirst,
  summarizeGame,
} from "./gameSummary";

export interface GameSummaries {
  summaries: GameSummary[];
  /** Raw rows, for lookups by id (PGN copy, key moments). */
  games: ReturnType<typeof useGameDatabase>["games"];
  /** False until the database has answered at least once. */
  loaded: boolean;
  deleteGame: (id: number) => Promise<void>;
  knownNames: string[];
}

/**
 * Saved games as display summaries, newest first. `loaded` waits a beat after
 * the database opens so an empty state never flashes before rows arrive.
 */
export const useGameSummaries = (): GameSummaries => {
  const { games, deleteGame, isReady } = useGameDatabase(true);
  const [knownNames, setKnownNames] = useState<string[]>([]);
  const [settled, setSettled] = useState(false);
  // The openings table is large: load it after the first render, then name
  // the openings of games that have no header and no review.
  const [namer, setNamer] = useState<{ fn: OpeningNamer }>();

  useEffect(() => {
    let active = true;
    import("./openingFromMoves")
      .then((m) => {
        if (active) setNamer({ fn: m.openingFromMoves });
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  // Names change when the owner saves them, or when an import, a sync or
  // another tab brings them (see settings/syncedSettings.ts).
  useEffect(() => {
    const read = () => {
      const next = readKnownUsernames();
      setKnownNames((prev) =>
        prev.join("\n") === next.join("\n") ? prev : next
      );
    };
    read();
    const stop = subscribeAccounts(read);
    window.addEventListener("storage", read);
    return () => {
      stop();
      window.removeEventListener("storage", read);
    };
  }, []);

  useEffect(() => {
    if (!isReady) return;
    const t = window.setTimeout(() => setSettled(true), 250);
    return () => window.clearTimeout(t);
  }, [isReady]);

  const summaries = useMemo(() => {
    const today = new Date();
    return games
      .map((g) => summarizeGame(g, knownNames, today, namer?.fn))
      .sort(sortNewestFirst);
  }, [games, knownNames, namer]);

  return {
    summaries,
    games,
    loaded: games.length > 0 || settled,
    deleteGame,
    knownNames,
  };
};
