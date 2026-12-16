import {
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  ToggleButton,
  ToggleButtonGroup,
  useMediaQuery,
} from "@mui/material";
import type { Chess } from "chess.js";
import { useSetAtom } from "jotai";
import { useState } from "react";
import { Meta } from "@/components/ui";
import { useGameDatabase } from "@/hooks/useGameDatabase";
import { useLocalStorage } from "@/hooks/useLocalStorage";
import { getGameFromPgn } from "@/lib/chess";
import { importChessComGames } from "@/lib/chesscom";
import type { ChessComSavedGame } from "@/lib/chesscom";
import { boardOrientationAtom } from "@/sections/analysis/states";
import { GameOrigin } from "@/types/enums";
import ChessComInput from "./chessComInput";
import { findStoredGame } from "./duplicates";
import GamePgnInput from "./gamePgnInput";
import LichessInput from "./lichessInput";

interface NewGameDialogProps {
  open: boolean;
  onClose: () => void;
  setGame?: (game: Chess, pgn: string) => Promise<void>;
}

const ORIGIN_KEY = "preferred-game-origin";

const NOTES: Record<GameOrigin, string> = {
  [GameOrigin.Pgn]:
    "Paste the PGN text or open a .pgn file. It stays on this device.",
  [GameOrigin.ChessCom]:
    "Lists your games from the last two months. Only the username is sent to chess.com.",
  [GameOrigin.Lichess]:
    "Lists your recent games. Only the username is sent to lichess.org.",
};

export default function NewGameDialog({
  open,
  onClose,
  setGame,
}: NewGameDialogProps) {
  const fullScreen = useMediaQuery("(max-width: 599px)");
  const [storedOrigin, setStoredOrigin] = useLocalStorage<GameOrigin>(
    ORIGIN_KEY,
    GameOrigin.ChessCom
  );
  // Keeps the choice working when storage is unavailable.
  const [chosen, setChosen] = useState<GameOrigin | null>(null);
  const origin = chosen ?? storedOrigin ?? GameOrigin.ChessCom;

  const [pgn, setPgn] = useState("");
  const [error, setError] = useState("");
  const { addGame } = useGameDatabase();
  const setBoardOrientation = useSetAtom(boardOrientationAtom);

  const close = () => {
    setPgn("");
    setError("");
    onClose();
  };

  const submit = async (
    text: string,
    boardOrientation?: boolean,
    saved?: ChessComSavedGame
  ) => {
    if (!text.trim()) {
      setError("Paste a PGN first.");
      return;
    }
    try {
      const game = getGameFromPgn(text);
      if (setGame) {
        await setGame(game, text);
      } else if (saved) {
        await importChessComGames([saved]);
      } else {
        const match = await findStoredGame(text);
        if (match?.kind === "live") {
          setError("This game is already in Games.");
          return;
        }
        await addGame(game, text);
      }
      setBoardOrientation(boardOrientation ?? true);
      close();
    } catch (e) {
      console.error(e);
      setError(
        e instanceof Error
          ? `This PGN could not be read. ${e.message}`
          : "This PGN could not be read."
      );
    }
  };

  const chooseOrigin = (next: GameOrigin | null) => {
    if (!next || next === origin) return;
    setChosen(next);
    if (storedOrigin !== null) {
      try {
        setStoredOrigin(next);
      } catch {
        // Storage unavailable: the choice lasts for this page only.
      }
    }
    setError("");
  };

  const onPgnChange = (text: string) => {
    setPgn(text);
    setError("");
  };

  return (
    <Dialog
      open={open}
      onClose={close}
      maxWidth="sm"
      fullWidth
      fullScreen={fullScreen}
      aria-labelledby="load-game-title"
      sx={{
        "& .MuiDialog-container": {
          "@media (min-width: 600px)": { alignItems: "flex-start" },
        },
        "& .MuiDialog-paper": {
          "@media (min-width: 600px)": { marginTop: "8vh" },
        },
      }}
    >
      <DialogTitle id="load-game-title">
        {setGame ? "Load a game" : "Add a game"}
      </DialogTitle>
      <DialogContent>
        <ToggleButtonGroup
          exclusive
          size="small"
          value={origin}
          onChange={(_event, next: GameOrigin | null) => chooseOrigin(next)}
          aria-label="Where the game comes from"
          sx={{ marginTop: "var(--space-xs)" }}
        >
          {(
            [
              [GameOrigin.Pgn, "PGN"],
              [GameOrigin.ChessCom, "Chess.com"],
              [GameOrigin.Lichess, "Lichess"],
            ] as const
          ).map(([value, text]) => (
            <ToggleButton
              key={value}
              value={value}
              sx={{ minHeight: 44, paddingX: "var(--space-md)" }}
            >
              {text}
            </ToggleButton>
          ))}
        </ToggleButtonGroup>
        <Meta
          style={{
            marginTop: "var(--space-xs)",
            marginBottom: "var(--space-md)",
          }}
        >
          {NOTES[origin]}
        </Meta>
        {origin === GameOrigin.Pgn ? (
          <GamePgnInput pgn={pgn} setPgn={onPgnChange} error={error} />
        ) : origin === GameOrigin.ChessCom ? (
          <ChessComInput
            onSelect={(text, orientation, saved) =>
              void submit(text, orientation, saved)
            }
          />
        ) : (
          <LichessInput
            onSelect={(text, orientation) => void submit(text, orientation)}
          />
        )}
        {origin !== GameOrigin.Pgn && error ? (
          <Box
            role="alert"
            sx={{
              marginTop: "var(--space-sm)",
              fontSize: "var(--text-sm)",
              color: "var(--color-error)",
            }}
          >
            {error}
          </Box>
        ) : null}
      </DialogContent>
      <DialogActions>
        <Button variant="text" onClick={close} sx={{ minHeight: 44 }}>
          Cancel
        </Button>
        {origin === GameOrigin.Pgn ? (
          <Button
            variant="contained"
            onClick={() => void submit(pgn)}
            sx={{ minHeight: 44 }}
          >
            {setGame ? "Load game" : "Add game"}
          </Button>
        ) : null}
      </DialogActions>
    </Dialog>
  );
}
