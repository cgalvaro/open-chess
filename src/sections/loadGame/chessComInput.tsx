import { getChessComUserRecentGames } from "@/lib/chesscom";
import type { ChessComSavedGame } from "@/lib/chesscom";
import { SearchTab } from "./searchTab";

interface ChessComInputProps {
  onSelect: (
    pgn: string,
    boardOrientation?: boolean,
    saved?: ChessComSavedGame
  ) => void;
}

export default function ChessComInput({ onSelect }: ChessComInputProps) {
  return (
    <SearchTab
      label="Chess.com username"
      storageKey="chesscom-username"
      delayMs={300}
      fetchGames={getChessComUserRecentGames}
      onPick={(game, orientation) =>
        onSelect(game.pgn, orientation, game.saved)
      }
    />
  );
}
