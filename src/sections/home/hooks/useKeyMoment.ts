import { useMemo } from "react";
import type { HomeGame } from "@/lib/home/recentGames";
import { findKeyMoment, KeyMoment } from "@/sections/games/keyMoment";
import { GameSummaries } from "@/sections/games/useGameSummaries";
import { BlockState, loading, ready } from "./types";

export interface KeyMomentBlock {
  /** The newest reviewed game with a key moment, else the newest reviewed game. */
  game: HomeGame;
  /** Its costliest move for the owner, or undefined for a clean game. */
  moment?: KeyMoment;
}

/**
 * The plain-language key mistake of the latest reviewed game of the owner.
 * "ready" with no data means no game was reviewed yet.
 */
export const useKeyMoment = (
  recent: HomeGame[],
  { games, loaded }: Pick<GameSummaries, "games" | "loaded">
): BlockState<KeyMomentBlock | undefined> =>
  useMemo(() => {
    if (!loaded) return loading();
    const reviewed = recent.filter((g) => g.reviewed && g.ownerKnown);
    for (const h of reviewed.slice(0, 5)) {
      const raw = games.find((g) => g.id === h.id);
      const moment = raw ? findKeyMoment(raw, h.side) : undefined;
      if (moment) return ready({ game: h, moment });
    }
    return ready(reviewed[0] ? { game: reviewed[0] } : undefined);
  }, [recent, games, loaded]);
