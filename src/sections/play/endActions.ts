// What the end of a game offers next, shared by the side panel's recap and
// the card over the board.

import { LADDER, ladderIndex } from "@/lib/bots";
import { ladderGameHref } from "@/sections/ladder/hooks";
import { matchLine } from "@/sections/ladder/labels";
import type { PlaySession, SessionEnd } from "./session";

export interface RecapActions {
  matchText?: string;
  next?: { label: string; href: string };
  /** The next ladder opponent, when there is one. */
  nextBot?: (typeof LADDER)[number];
}

/** The match line and the "play next" link for a finished game. */
export const recapActions = (session: PlaySession): RecapActions => {
  const outcome = session.outcome;
  const index = session.botId ? ladderIndex(session.botId) : -1;
  const nextBot = index >= 0 ? LADDER[index + 1] : undefined;

  let matchText: string | undefined;
  let next: RecapActions["next"];
  if (session.mode === "ladder" && session.botId) {
    if (outcome?.matchOutcome === "won") {
      matchText = nextBot
        ? `Match won: ${nextBot.name} is unlocked`
        : "Match won: you beat the whole ladder";
      next = nextBot
        ? { label: `Play ${nextBot.name}`, href: ladderGameHref(nextBot.id) }
        : undefined;
    } else if (outcome?.matchOutcome === "lost") {
      matchText = `Match lost. A new match against ${session.opponentName} starts`;
      next = {
        label: "Start a new match",
        href: ladderGameHref(session.botId),
      };
    } else if (outcome?.matchResults) {
      matchText = matchLine(
        {
          results: outcome.matchResults,
          playerScore: outcome.playerScore ?? 0,
          botScore: outcome.botScore ?? 0,
          phase: outcome.matchResults.length >= 3 ? "decider" : "regular",
        },
        session.opponentName
      );
      next = { label: "Next game", href: ladderGameHref(session.botId) };
    } else {
      next = { label: "Next game", href: ladderGameHref(session.botId) };
    }
  } else if (session.mode === "friendly" && session.botId) {
    next = { label: "Play again", href: ladderGameHref(session.botId) };
  } else {
    next = { label: "New custom game", href: "/play?custom=open" };
  }
  return { matchText, next, nextBot };
};

/** The short line on the board: "Checkmate. You win", "Stalemate. Draw". */
export const endHeadline = (end: SessionEnd, opponentName: string): string => {
  if (end.reason === "resignation") {
    return end.result === "loss" ? "You resigned" : `${opponentName} resigned`;
  }
  if (end.reason === "checkmate") {
    return `Checkmate. ${end.result === "win" ? "You win" : `${opponentName} wins`}`;
  }
  if (end.reason === "stalemate") return "Stalemate. Draw";
  if (end.reason === "threefold repetition") return "Draw by repetition";
  return `Draw by ${end.reason}`;
};
