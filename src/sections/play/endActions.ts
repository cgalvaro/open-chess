// What the end of a game offers next, shared by the side panel's recap and
// the card over the board.

import { type GameRecord, LADDER, ladderIndex } from "@/lib/bots";
import { ladderGameHref } from "@/sections/ladder/hooks";
import type { PlaySession, SessionEnd } from "./session";

export interface RecapActions {
  /** What the game changed on the ladder ("Pip is unlocked"). */
  statusText?: string;
  /** Record against the bot with this game counted. */
  record?: GameRecord;
  next?: { label: string; href: string };
  /** The next ladder opponent, when there is one. */
  nextBot?: (typeof LADDER)[number];
}

/** The ladder line, the record and the "play next" link for a finished game. */
export const recapActions = (session: PlaySession): RecapActions => {
  const outcome = session.outcome;
  const index = session.botId ? ladderIndex(session.botId) : -1;
  const nextBot = index >= 0 ? LADDER[index + 1] : undefined;
  const record = session.botId ? outcome?.record : undefined;

  let statusText: string | undefined;
  let next: RecapActions["next"];
  if (session.mode === "ladder" && session.botId) {
    const result = session.end?.result;
    if (result === "win") {
      statusText = nextBot
        ? `${session.opponentName} is beaten and ${nextBot.name} is unlocked`
        : "You beat the whole ladder";
      next = nextBot
        ? { label: `Play ${nextBot.name}`, href: ladderGameHref(nextBot.id) }
        : { label: "Play again", href: ladderGameHref(session.botId) };
    } else {
      statusText = `${session.opponentName} is not beaten yet. Win a game to move up`;
      next = { label: "Play again", href: ladderGameHref(session.botId) };
    }
  } else if (session.mode === "friendly" && session.botId) {
    next = { label: "Play again", href: ladderGameHref(session.botId) };
  } else {
    next = { label: "New custom game", href: "/play?custom=open" };
  }
  return { statusText, record, next, nextBot };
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
