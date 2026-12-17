import { useEffect, useRef, type Ref } from "react";
import Board, { type BoardHandle } from "@/components/board";
import { Color } from "@/types/enums";
import { botMarkPiece } from "@/sections/ladder/labels";
import { ENGINE_NAMES } from "./newSession";
import { PlaySession, turnColor } from "./session";
import { useAtom, useAtomValue } from "jotai";
import { playGameEndSound } from "@/lib/sounds";
import EndCard from "./endCard";
import { usePlayRating } from "@/lib/bots";
import { endCardDismissedAtom, flippedAtom, gameAtom } from "./states";
interface Props {
  session: PlaySession;
  thinking: boolean;
  ref?: Ref<BoardHandle>;
  compact?: boolean;
  /** "contain" needs a container with a definite height. */
  fit?: "width" | "contain";
  justify?: "center" | "start" | "end";
}

/** The board of a game against a bot: the owner's side at the bottom. */
export default function PlayBoard({
  session,
  thinking,
  ref,
  compact = false,
  fit = "contain",
  justify = "center",
}: Props) {
  const game = useAtomValue(gameAtom);
  const playing = !session.end;
  const myTurn = turnColor(game) === session.playerColor;
  // After the game the strip shows the updated rating, not the pre-game one.
  const youRating = session.outcome?.ratingAfter ?? session.playerRating;
  // The same flag the Home and Play tiles read: a provisional rating shows
  // with a "?", as text, since the strip's rating is a plain number.
  const { rating: playRating } = usePlayRating();
  const settling = !session.outcome && playRating.provisional && !!youRating;
  const you = settling
    ? { name: `You (${Math.round(youRating)}?)`, rating: undefined }
    : { name: "You", rating: youRating ? Math.round(youRating) : undefined };
  const [flipped, setFlipped] = useAtom(flippedAtom);
  useEffect(() => {
    setFlipped(false);
  }, [session.uid, setFlipped]);
  const bot = {
    // Plain Stockfish carries its Elo in its name; the strip shows it once.
    name: session.botId ? session.opponentName : "Stockfish",
    rating: session.opponentElo,
  };
  // The end card shows once per game; a game that was already over when the
  // page opened (a reload) gets no sound.
  const [dismissed, setDismissed] = useAtom(endCardDismissedAtom);
  const endedAtMount = useRef(!!session.end);
  const ended = !!session.end;
  useEffect(() => {
    if (ended && !endedAtMount.current) void playGameEndSound();
  }, [ended]);
  const botSide = session.playerColor === "white" ? "black" : "white";
  const playerColor =
    session.playerColor === "white" ? Color.White : Color.Black;
  const orientation = flipped
    ? playerColor === Color.White
      ? Color.Black
      : Color.White
    : playerColor;

  return (
    <Board
      id="PlayBoard"
      ref={ref}
      justify={justify}
      fit={fit}
      compact={compact}
      canPlay={playerColor}
      interactive={playing && myTurn}
      gameAtom={gameAtom}
      whitePlayer={session.playerColor === "white" ? you : bot}
      blackPlayer={session.playerColor === "black" ? you : bot}
      boardOrientation={orientation}
      playerExtras={{
        [botSide]: {
          markPiece: session.botId ? botMarkPiece(session.botId) : undefined,
          subtitle:
            playing && thinking
              ? "Thinking"
              : `${ENGINE_NAMES[session.engine]} engine`,
        },
      }}
      premove
      frameOverlay={
        session.end && dismissed !== session.uid ? (
          <EndCard
            session={session}
            onDismiss={() => setDismissed(session.uid)}
          />
        ) : undefined
      }
      ariaLabel={`Game against ${session.opponentName}`}
    />
  );
}
