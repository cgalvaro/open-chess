import { getLichessUserRecentGames } from "@/lib/lichess";
import { SearchTab } from "./searchTab";

interface LichessInputProps {
  onSelect: (pgn: string, boardOrientation?: boolean) => void;
}

export default function LichessInput({ onSelect }: LichessInputProps) {
  return (
    <SearchTab
      label="Lichess username"
      storageKey="lichess-username"
      delayMs={500}
      fetchGames={getLichessUserRecentGames}
      onPick={(game, orientation) => onSelect(game.pgn, orientation)}
    />
  );
}
