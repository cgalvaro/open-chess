// What the coach reads: the owner's saved games, turned into facts once and
// kept while the page lives. A long collection is read in small steps, so the
// page never freezes.
import { useEffect, useMemo, useState } from "react";
import { buildGameFacts, type GameFacts } from "@/lib/insights";
import {
  listGames,
  subscribeGames,
  type StoredGame,
} from "@/lib/storage/games";
import {
  getOpening,
  getOutcome,
  getOwnerSide,
  parsePgnDate,
  readablePlayer,
  readKnownUsernames,
} from "@/sections/games/gameSummary";

/** Shorter games say nothing about how anyone plays. */
const MIN_PLIES = 10;

export type ReviewableGame = StoredGame & { side: "w" | "b" };

const isLongEnough = (pgn: string) => {
  const body = pgn.replace(/\[[^\]]*\]/g, "").replace(/\{[^}]*\}/g, "");
  return (
    (body.match(/[a-hKQRBNO][a-h1-8xO\-=+#QRBN]+/g)?.length ?? 0) >= MIN_PLIES
  );
};

const isFinished = (game: StoredGame) => !!game.result && game.result !== "*";

/** Finished games of the owner with no review yet, newest first. */
export const gamesToReview = (
  games: readonly StoredGame[],
  names: string[]
): ReviewableGame[] =>
  games
    .filter((g) => !g.eval && !g.deleted && isFinished(g))
    .flatMap((g) => {
      const side = getOwnerSide(g, names);
      return side && isLongEnough(g.pgn) ? [{ ...g, side }] : [];
    })
    .sort(
      (a, b) =>
        (parsePgnDate(b.date)?.getTime() ?? 0) -
          (parsePgnDate(a.date)?.getTime() ?? 0) || b.id - a.id
    );

export const opponentOf = (game: StoredGame, side: "w" | "b"): string =>
  side === "w"
    ? readablePlayer(game.black, "Black").name
    : readablePlayer(game.white, "White").name;

const cache = new Map<string, GameFacts | null>();

const factsOf = (game: StoredGame, side: "w" | "b"): GameFacts | null => {
  const key = `${game.uid}|${game.evalUpdatedAt ?? ""}|${side}|${game.id}`;
  const known = cache.get(key);
  if (known !== undefined) return known;
  const facts =
    buildGameFacts({
      id: game.id,
      uid: game.uid,
      pgn: game.pgn,
      side,
      opponent: opponentOf(game, side),
      outcome: getOutcome(game.result, side),
      opening: getOpening(game).name,
      playedAt: parsePgnDate(game.date)?.getTime(),
      eval: game.eval!,
    }) ?? null;
  cache.set(key, facts);
  return facts;
};

export interface CoachData {
  facts: GameFacts[];
  /** The owner's finished games still without a review. */
  waiting: number;
  /** Every saved game. */
  saved: number;
  /** Saved games where neither player is known to be the owner. */
  strangers: number;
}

export type CoachState =
  | { status: "loading" }
  | { status: "error"; retry: () => void }
  | { status: "ready"; data: CoachData };

const STEP_MS = 24;
const breathe = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

export const readCoachData = async (
  stopped: () => boolean = () => false
): Promise<CoachData | undefined> => {
  const games = await listGames();
  const names = readKnownUsernames();
  const facts: GameFacts[] = [];
  let strangers = 0;
  let since = performance.now();
  for (const game of games) {
    const side = getOwnerSide(game, names);
    if (!side) {
      strangers++;
      continue;
    }
    if (!game.eval) continue;
    const f = factsOf(game, side);
    if (f) facts.push(f);
    if (performance.now() - since > STEP_MS) {
      await breathe();
      if (stopped()) return undefined;
      since = performance.now();
    }
  }
  return {
    facts,
    waiting: gamesToReview(games, names).length,
    saved: games.length,
    strangers,
  };
};

/** The facts of every reviewed game, kept fresh while reviews come in. */
export const useCoachData = (): CoachState => {
  const [state, setState] = useState<CoachState>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let run = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const read = () => {
      const mine = ++run;
      readCoachData(() => mine !== run).then(
        (data) => {
          if (data && mine === run) setState({ status: "ready", data });
        },
        (error: unknown) => {
          console.error(error);
          if (mine === run)
            setState({
              status: "error",
              retry: () => {
                setState({ status: "loading" });
                setAttempt((n) => n + 1);
              },
            });
        }
      );
    };
    read();
    const unsubscribe = subscribeGames(() => {
      clearTimeout(timer);
      timer = setTimeout(read, 300);
    });
    return () => {
      run++;
      clearTimeout(timer);
      unsubscribe();
    };
  }, [attempt]);

  return state;
};

/** The last `count` games by date, or all of them. */
export const useLatest = (facts: GameFacts[] | undefined, count: number) =>
  useMemo(
    () =>
      (facts ?? [])
        .slice()
        .sort((a, b) => (b.playedAt ?? 0) - (a.playedAt ?? 0) || b.id - a.id)
        .slice(0, count),
    [facts, count]
  );
