import { useEffect, useMemo, useState } from "react";
import { explorer } from "@/lib/explorer";
import {
  buildGraph,
  cardsOf,
  countStates,
  gameLine,
  loadShares,
  opponentPositions,
  repertoireMoves,
  type Cards,
  type GameLine,
  type RepertoireGraph,
  type Shares,
  type Side,
} from "@/lib/repertoire";
import {
  COLLECTIONS,
  listGames,
  subscribeGames,
  useRecords,
} from "@/lib/storage";
import { parsePgnDate, readKnownUsernames } from "@/sections/games/gameSummary";
import { subscribeAccounts } from "@/sections/settings/accountsStore";

/** Re-reads the clock every minute, so moves become due at midnight. */
export const useNow = (): Date => {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(id);
  }, []);
  return now;
};

export interface Repertoire {
  loading: boolean;
  error: Error | null;
  graph: RepertoireGraph;
  cards: Cards;
}

/** One side's repertoire, live across tabs and sync. */
export const useRepertoire = (side: Side): Repertoire => {
  const moves = useRecords(repertoireMoves);
  const srs = useRecords<unknown>(COLLECTIONS.srsCards);
  const graph = useMemo(
    () =>
      buildGraph(
        moves.records.map((r) => r.data),
        side
      ),
    [moves.records, side]
  );
  const cards = useMemo(
    () => cardsOf(srs.records.map((r) => r.data)),
    [srs.records]
  );
  return {
    loading: moves.loading || srs.loading,
    error: moves.error ?? srs.error,
    graph,
    cards,
  };
};

export interface MasterData {
  /**
   * A repertoire together with the statistics of all its positions. While a
   * changed repertoire is looked up this is still the previous pair, so no
   * figure is ever computed from half the data.
   */
  settled?: { graph: RepertoireGraph; shares: Shares };
  error?: string;
  retry: () => void;
}

export const useMasterData = (graph: RepertoireGraph): MasterData => {
  const [attempt, setAttempt] = useState(0);
  const [settled, setSettled] = useState<MasterData["settled"]>();
  const [failed, setFailed] = useState<{ attempt: number; message: string }>();
  useEffect(() => {
    let active = true;
    loadShares(opponentPositions(graph), explorer.lookup)
      .then((shares) => {
        if (!active) return;
        setSettled({ graph, shares });
        setFailed(undefined);
      })
      .catch((error: unknown) => {
        if (active)
          setFailed({
            attempt,
            message:
              error instanceof Error ? error.message : "Something went wrong",
          });
      });
    return () => {
      active = false;
    };
  }, [graph, attempt]);
  // The figures of another side, or of a repertoire that was still empty, would
  // be wrong here rather than a moment old.
  const usable =
    settled &&
    (settled.graph === graph ||
      (settled.graph.side === graph.side && settled.graph.ownMoves.length > 0));
  return {
    settled: usable ? settled : undefined,
    error: failed?.attempt === attempt ? failed.message : undefined,
    retry: () => setAttempt((n) => n + 1),
  };
};

export interface OwnerGames {
  loading: boolean;
  error?: string;
  /** Saved games, usable or not. */
  saved: number;
  /** Newest first. */
  lines: GameLine[];
}

const BATCH = 20;

/** The openings of the saved games, read in small steps so the page stays responsive. */
export const useOwnerGames = (): OwnerGames => {
  const [state, setState] = useState<OwnerGames>({
    loading: true,
    saved: 0,
    lines: [],
  });
  const [version, setVersion] = useState(0);
  useEffect(() => {
    const bump = () => setVersion((v) => v + 1);
    const stops = [subscribeGames(bump), subscribeAccounts(bump)];
    return () => stops.forEach((stop) => stop());
  }, []);
  useEffect(() => {
    let active = true;
    const read = async () => {
      const games = await listGames();
      const names = readKnownUsernames();
      const lines: GameLine[] = [];
      for (let i = 0; i < games.length; i++) {
        if (i > 0 && i % BATCH === 0) {
          await new Promise((resolve) => setTimeout(resolve));
          if (!active) return;
        }
        const line = gameLine(games[i], names);
        if (line) lines.push(line);
      }
      const time = (l: GameLine) => parsePgnDate(l.date)?.getTime() ?? 0;
      lines.sort((a, b) => time(b) - time(a) || b.id - a.id);
      if (active) setState({ loading: false, saved: games.length, lines });
    };
    read().catch((error: unknown) => {
      if (active)
        setState({
          loading: false,
          saved: 0,
          lines: [],
          error:
            error instanceof Error ? error.message : "Something went wrong",
        });
    });
    return () => {
      active = false;
    };
  }, [version]);
  return state;
};

export interface RepertoireDue {
  loading: boolean;
  /** Moves to review now, both sides. */
  due: number;
  /** Moves never trained, both sides. */
  fresh: number;
  /** The owner's moves in both repertoires. */
  total: number;
  /** Training for the side with the most to do, or the page when there is nothing. */
  href: string;
}

/** What the repertoire asks for today, for Home. */
export const useRepertoireDue = (): RepertoireDue => {
  const now = useNow();
  const moves = useRecords(repertoireMoves);
  const srs = useRecords<unknown>(COLLECTIONS.srsCards);
  return useMemo(() => {
    const data = moves.records.map((r) => r.data);
    const cards = cardsOf(srs.records.map((r) => r.data));
    const white = countStates(buildGraph(data, "w").ownMoves, cards, now);
    const black = countStates(buildGraph(data, "b").ownMoves, cards, now);
    const todo = white.due + black.due + white.new + black.new;
    const side =
      black.due > white.due ||
      (black.due === white.due && black.new > white.new)
        ? "black"
        : "white";
    return {
      loading: moves.loading || srs.loading,
      due: white.due + black.due,
      fresh: white.new + black.new,
      total: white.total + black.total,
      href: todo > 0 ? `/repertoire?side=${side}&view=train` : "/repertoire",
    };
  }, [moves.records, moves.loading, srs.records, srs.loading, now]);
};
