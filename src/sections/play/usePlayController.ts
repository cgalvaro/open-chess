// Everything the game page does, in one hook: find or start the session from
// the URL, restore the board, run the opponent engine, store each move,
// detect the end and write the results once.

import { Chess } from "chess.js";
import { useAtom } from "jotai";
import { useRouter } from "next/router";
import { RefObject, useCallback, useEffect, useRef, useState } from "react";
import type { BoardHandle } from "@/components/board";
import {
  BotEngine,
  BotGameOverError,
  deriveLadderState,
  disposeSharedMaiaClient,
  isMaiaCached,
  ladderGames,
  LoadProgress,
} from "@/lib/bots";
import { foldRatings, ratingEvents } from "@/lib/rating";
import { newId, nowIso } from "@/lib/storage";
import { getAccountUsername } from "@/sections/settings/accountsStore";
import { ensureDefaultSeed } from "@/sections/ladder/seed";
import {
  BotUnavailableError,
  createOpponent,
  CustomSetup,
  customSession,
  ladderSession,
  PlayerInfo,
  requirePlayableBot,
} from "./newSession";
import {
  botReplyApplies,
  detectEnd,
  EngineChoice,
  moveSeed,
  PlaySession,
  restoreGame,
  turnColor,
  uciMoves,
} from "./session";
import { finalizeSession, loadSession, saveSession } from "./sessionStore";
import { gameAtom } from "./states";

export type PagePhase =
  | { kind: "loading" }
  | { kind: "empty" }
  | { kind: "error"; message: string }
  /** An unfinished game blocks the one asked for in the URL. */
  | { kind: "conflict"; pending: StartRequest; stored: PlaySession }
  | { kind: "ready" };

export type EngineState =
  | { kind: "idle" }
  | { kind: "loading"; progress?: LoadProgress; download: boolean }
  | { kind: "cancelled" }
  | { kind: "error"; message: string }
  | { kind: "ready" };

export type StartRequest =
  | { kind: "bot"; botId: string }
  | { kind: "custom"; setup: CustomSetup };

const first = (v: string | string[] | undefined) =>
  Array.isArray(v) ? v[0] : v;

/** Reads what the URL asks for: ?bot=pip or ?custom=1&opponent=...&elo=...&color=...&fen=... */
export const readStartRequest = (
  query: Record<string, string | string[] | undefined>
): StartRequest | undefined => {
  const bot = first(query.bot);
  if (bot) return { kind: "bot", botId: bot };
  if (first(query.custom)) {
    const color = first(query.color);
    const elo = Number(first(query.elo));
    return {
      kind: "custom",
      setup: {
        opponent: first(query.opponent) || "stockfish",
        elo: Number.isFinite(elo) ? elo : undefined,
        color: color === "black" || color === "random" ? color : "white",
        fen: first(query.fen) || undefined,
      },
    };
  }
  return undefined;
};

const playerInfo = async (rated: boolean): Promise<PlayerInfo> => {
  if (rated) await ensureDefaultSeed();
  const rating = foldRatings(await ratingEvents.list(), "play");
  const name =
    getAccountUsername("chesscom") || getAccountUsername("lichess") || "You";
  return { name, rating: rating.games > 0 ? rating.rating : undefined };
};

/** Throws BotUnavailableError for an unknown or locked bot. */
const playableBot = async (botId: string) =>
  requirePlayableBot(deriveLadderState(await ladderGames.list()).bots, botId);

/** Builds and stores the session a request asks for. */
const startSession = async (request: StartRequest): Promise<PlaySession> => {
  let session: PlaySession;
  if (request.kind === "bot") {
    const state = await playableBot(request.botId);
    session = ladderSession(state, await playerInfo(true), newId(), nowIso());
  } else {
    session = customSession(
      request.setup,
      await playerInfo(false),
      newId(),
      nowIso()
    );
  }
  await saveSession(session);
  return session;
};

/** True when a stored unfinished session is the one the request asks for. */
const sameGame = (session: PlaySession, request: StartRequest) =>
  request.kind === "bot" &&
  session.mode !== "custom" &&
  session.botId === request.botId;

/** A game where the player has not moved yet can be dropped without a result. */
const playerHasMoved = (session: PlaySession) => {
  const firstPlayerPly =
    turnColor(restoreGame({ startFen: session.startFen, moves: [] })) ===
    session.playerColor
      ? 0
      : 1;
  return session.moves.length > firstPlayerPly;
};

interface StartResolution {
  stored?: PlaySession;
  next?: PlaySession;
  /** An unfinished game stands in the way of the one asked for. */
  conflict?: StartRequest;
}

/** Start resolutions in flight, by URL query: React strict mode runs the effect twice, which must not create two sessions. */
const startsInFlight = new Map<string, Promise<StartResolution>>();

const resolveStart = (
  key: string,
  request: StartRequest | undefined
): Promise<StartResolution> => {
  const running = startsInFlight.get(key);
  if (running) return running;
  const promise = (async (): Promise<StartResolution> => {
    const stored = await loadSession();
    // A locked bot is refused before any offer to resign the running game.
    if (request?.kind === "bot") await playableBot(request.botId);
    if (!request) return { stored, next: stored };
    if (stored && !stored.end && sameGame(stored, request)) {
      return { stored, next: stored };
    }
    if (stored && !stored.end && playerHasMoved(stored)) {
      return { stored, conflict: request };
    }
    return { stored, next: await startSession(request) };
  })();
  startsInFlight.set(key, promise);
  const clear = () => {
    if (startsInFlight.get(key) === promise) startsInFlight.delete(key);
  };
  promise.then(clear, clear);
  return promise;
};

export interface PlayController {
  phase: PagePhase;
  session?: PlaySession;
  engine: EngineState;
  thinking: boolean;
  finalizing: boolean;
  finalizeError?: string;
  resign: () => void;
  takeBack: () => void;
  canTakeBack: boolean;
  cancelDownload: () => void;
  retryEngine: () => void;
  switchEngine: (engine: EngineChoice) => void;
  resumeStored: () => void;
  replaceStored: () => void;
  retryFinalize: () => void;
}

export function usePlayController(
  boardRef: RefObject<BoardHandle | null>
): PlayController {
  const router = useRouter();
  const [game, setGame] = useAtom(gameAtom);
  const [phase, setPhase] = useState<PagePhase>({ kind: "loading" });
  const [session, setSession] = useState<PlaySession>();
  const [engine, setEngine] = useState<EngineState>({ kind: "idle" });
  const [engineAttempt, setEngineAttempt] = useState(0);
  const [thinking, setThinking] = useState(false);
  const [finalizing, setFinalizing] = useState(false);
  const [finalizeError, setFinalizeError] = useState<string>();
  const botRef = useRef<BotEngine | null>(null);
  const sessionRef = useRef<PlaySession | undefined>(undefined);
  const moveRequestRef = useRef<AbortController | null>(null);
  const storedRef = useRef<PlaySession | undefined>(undefined);

  const adopt = useCallback(
    (s: PlaySession) => {
      sessionRef.current = s;
      setSession(s);
      setGame(restoreGame(s));
      setPhase({ kind: "ready" });
    },
    [setGame]
  );

  const runFinalize = useCallback(async (s: PlaySession) => {
    setFinalizing(true);
    setFinalizeError(undefined);
    try {
      const done = await finalizeSession(s);
      if (sessionRef.current?.uid === done.uid) {
        sessionRef.current = done;
        setSession(done);
      }
    } catch (error) {
      console.error(error);
      setFinalizeError(
        "The result could not be saved on this device. Try again."
      );
    } finally {
      setFinalizing(false);
    }
  }, []);

  /* ---------- 1. find or start the session ---------- */

  const queryKey = router.isReady ? JSON.stringify(router.query) : null;
  useEffect(() => {
    if (queryKey === null) return;
    let active = true;
    const request = readStartRequest(JSON.parse(queryKey));
    (async () => {
      try {
        const resolved = await resolveStart(queryKey, request);
        storedRef.current = resolved.stored;
        if (resolved.conflict) {
          if (active) {
            setPhase({
              kind: "conflict",
              pending: resolved.conflict,
              stored: resolved.stored!,
            });
          }
          return;
        }
        const next = resolved.next;
        if (!active) return;
        if (request) router.replace("/play/game", undefined, { shallow: true });
        if (!next) {
          setPhase({ kind: "empty" });
          return;
        }
        adopt(next);
        if (next.end && !next.finalized) runFinalize(next);
      } catch (error) {
        if (!(error instanceof BotUnavailableError)) console.error(error);
        if (active) {
          setPhase({
            kind: "error",
            message:
              error instanceof Error && error.message
                ? error.message
                : "The game could not be opened.",
          });
        }
      }
    })();
    return () => {
      active = false;
    };
    // router is stable enough; the query decides.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queryKey, adopt, runFinalize]);

  const resumeStored = useCallback(() => {
    const stored = storedRef.current;
    if (stored) adopt(stored);
    router.replace("/play/game", undefined, { shallow: true });
  }, [adopt, router]);

  /** Resigns the stored game (it counts) and starts the one asked for. */
  const replaceStored = useCallback(async () => {
    if (phase.kind !== "conflict") return;
    const stored = storedRef.current;
    setPhase({ kind: "loading" });
    try {
      if (stored && !stored.end) {
        const chess = restoreGame(stored);
        const ended: PlaySession = {
          ...stored,
          end: detectEnd(chess, stored.playerColor, true)!,
        };
        await saveSession(ended);
        await finalizeSession(ended);
      }
      const next = await startSession(phase.pending);
      router.replace("/play/game", undefined, { shallow: true });
      adopt(next);
    } catch (error) {
      console.error(error);
      setPhase({ kind: "error", message: "The new game could not start." });
    }
  }, [phase, adopt, router]);

  /* ---------- 2. the opponent engine ---------- */

  const engineKey = session ? `${session.uid}:${session.engine}` : "";
  const ended = !!session?.end;
  useEffect(() => {
    const s = sessionRef.current;
    if (!s || s.end) return;
    let active = true;
    const bot = createOpponent(s);
    botRef.current = bot;
    (async () => {
      const download = s.engine === "maia" && !(await isMaiaCached());
      if (!active) return;
      setEngine({ kind: "loading", download });
      try {
        await bot.load((progress) => {
          if (active) setEngine({ kind: "loading", progress, download });
        });
        if (active) setEngine({ kind: "ready" });
      } catch (error) {
        if (!active) return;
        console.error(error);
        setEngine((prev) =>
          prev.kind === "cancelled"
            ? prev
            : {
                kind: "error",
                message:
                  s.engine === "maia"
                    ? "The Maia model could not be loaded. Check the connection and try again."
                    : "The engine could not start.",
              }
        );
      }
    })();
    return () => {
      active = false;
      bot.dispose();
      if (botRef.current === bot) botRef.current = null;
    };
  }, [engineKey, ended, engineAttempt]);

  // The Maia client is shared across bots so switching opponent keeps the
  // model loaded, but nothing may stay alive once the game page is left: the
  // worker and the ONNX session (tens of MB) go with the page. The model comes
  // back from Cache Storage when a game starts again.
  useEffect(() => () => disposeSharedMaiaClient(), []);

  const cancelDownload = useCallback(() => {
    setEngine({ kind: "cancelled" });
    disposeSharedMaiaClient();
  }, []);

  const retryEngine = useCallback(() => setEngineAttempt((n) => n + 1), []);

  const switchEngine = useCallback((choice: EngineChoice) => {
    const s = sessionRef.current;
    if (!s) return;
    const next = { ...s, engine: choice };
    sessionRef.current = next;
    setSession(next);
    saveSession(next).catch(console.error);
  }, []);

  /* ---------- 3. moves: store, detect the end, let the bot answer ---------- */

  const fen = game.fen();
  const engineReady = engine.kind === "ready";
  useEffect(() => {
    const s = sessionRef.current;
    if (!s || s.end || phase.kind !== "ready") return;
    const moves = uciMoves(game);
    let current = s;
    if (moves.join(" ") !== s.moves.join(" ")) {
      current = { ...s, moves };
    }
    const end = detectEnd(game, s.playerColor);
    if (end) current = { ...current, end };
    if (current !== s) {
      sessionRef.current = current;
      setSession(current);
      saveSession(current).catch(console.error);
    }
    if (end) {
      runFinalize(current);
      return;
    }

    if (!engineReady || turnColor(game) === s.playerColor) return;
    const bot = botRef.current;
    if (!bot) return;
    const controller = new AbortController();
    moveRequestRef.current = controller;
    setThinking(true);
    bot
      .getMove({
        fen: game.fen(),
        history: moves,
        startFen: s.startFen,
        elo: s.opponentElo,
        opponentElo: s.playerRating ?? s.opponentElo,
        seed: moveSeed(s.uid, moves.length),
        signal: controller.signal,
      })
      .then(({ uci }) => {
        // Resigning while the bot thinks ends the game: its reply is not
        // played, so the board stays the saved game.
        if (
          !botReplyApplies(sessionRef.current, controller.signal.aborted, moves)
        ) {
          return;
        }
        setThinking(false);
        const played = boardRef.current?.animateMove(uci);
        if (!played) {
          // No board handle (not mounted yet): play on the atom directly.
          const next = new Chess();
          next.loadPgn(game.pgn());
          next.move({
            from: uci.slice(0, 2),
            to: uci.slice(2, 4),
            promotion: uci[4],
          });
          setGame(next);
        }
      })
      .catch((error) => {
        if (controller.signal.aborted) return;
        setThinking(false);
        if (error instanceof BotGameOverError) return;
        console.error(error);
        setEngine({ kind: "error", message: "The engine stopped. Try again." });
      });
    return () => {
      controller.abort();
      if (moveRequestRef.current === controller) moveRequestRef.current = null;
      setThinking(false);
    };
    // The game is the trigger; the rest is read from refs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fen, engineReady, phase.kind]);

  /* ---------- 4. actions ---------- */

  const resign = useCallback(() => {
    const s = sessionRef.current;
    if (!s || s.end) return;
    const end = detectEnd(game, s.playerColor, true)!;
    const next = { ...s, moves: uciMoves(game), end };
    sessionRef.current = next;
    // Cancel the bot's pending reply: the game is over.
    moveRequestRef.current?.abort();
    moveRequestRef.current = null;
    setThinking(false);
    setSession(next);
    saveSession(next)
      .then(() => runFinalize(next))
      .catch(console.error);
  }, [game, runFinalize]);

  const myTurn = !!session && turnColor(game) === session.playerColor;
  const plies = game.history().length;
  const canTakeBack =
    !!session &&
    session.mode === "custom" &&
    !session.end &&
    (myTurn ? plies >= 2 : plies >= 1);

  const takeBack = useCallback(() => {
    const s = sessionRef.current;
    if (!s || s.mode !== "custom" || s.end) return;
    const moves = uciMoves(game);
    const mine = turnColor(game) === s.playerColor;
    const keep = moves.slice(0, Math.max(0, moves.length - (mine ? 2 : 1)));
    setGame(restoreGame({ startFen: s.startFen, moves: keep }));
  }, [game, setGame]);

  const retryFinalize = useCallback(() => {
    const s = sessionRef.current;
    if (s?.end) runFinalize(s);
  }, [runFinalize]);

  return {
    phase,
    session,
    engine,
    thinking,
    finalizing,
    finalizeError,
    resign,
    takeBack,
    canTakeBack,
    cancelDownload,
    retryEngine,
    switchEngine,
    resumeStored,
    replaceStored,
    retryFinalize,
  };
}
