import {
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  ToggleButton,
  ToggleButtonGroup,
} from "@mui/material";
import type { Chess } from "chess.js";
import NextLink from "next/link";
import { useSetAtom } from "jotai";
import { useState } from "react";
import { Meta, UiIcon } from "@/components/ui";
import type { UiIconName } from "@/components/ui";
import { useGameDatabase } from "@/hooks/useGameDatabase";
import { useLocalStorage } from "@/hooks/useLocalStorage";
import { getGameFromPgn } from "@/lib/chess";
import { importChessComGames } from "@/lib/chesscom";
import type { ChessComSavedGame } from "@/lib/chesscom";
import { getGameByUid } from "@/lib/storage/games";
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
  const [storedOrigin, setStoredOrigin] = useLocalStorage<GameOrigin>(
    ORIGIN_KEY,
    GameOrigin.ChessCom
  );
  // Keeps the choice working when storage is unavailable.
  const [chosen, setChosen] = useState<GameOrigin | null>(null);
  const origin = chosen ?? storedOrigin ?? GameOrigin.ChessCom;

  const [pgn, setPgn] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  // The id of a game just saved: the dialog then offers to review it.
  const [addedId, setAddedId] = useState<number | null>(null);
  const { addGame } = useGameDatabase();
  const setBoardOrientation = useSetAtom(boardOrientationAtom);

  const close = () => {
    setPgn("");
    setError("");
    setBusy(false);
    setAddedId(null);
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
    setBusy(true);
    try {
      const game = getGameFromPgn(text);
      let newId: number | null = null;
      if (setGame) {
        await setGame(game, text);
      } else if (saved) {
        const res = await importChessComGames([saved]);
        const uid = res?.addedUids?.[0];
        if (uid) {
          try {
            newId = (await getGameByUid(uid))?.id ?? null;
          } catch {
            // No id: the dialog just closes.
          }
        }
      } else {
        const match = await findStoredGame(text);
        if (match?.kind === "live") {
          setError("This game is already in Games.");
          setBusy(false);
          return;
        }
        newId = await addGame(game, text);
      }
      setBoardOrientation(boardOrientation ?? true);
      if (newId !== null && newId !== undefined) {
        setBusy(false);
        setAddedId(newId);
      } else {
        close();
      }
    } catch (e) {
      console.error(e);
      setError(
        e instanceof Error
          ? `This PGN could not be read. ${e.message}`
          : "This PGN could not be read."
      );
      setBusy(false);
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

  if (addedId !== null) {
    return (
      <Dialog
        open={open}
        onClose={close}
        maxWidth="xs"
        fullWidth
        aria-labelledby="game-added-title"
      >
        <DialogTitle id="game-added-title">Game added</DialogTitle>
        <DialogContent>
          <Meta>
            It is saved on this device. A review finds the moves that decided
            it.
          </Meta>
        </DialogContent>
        <DialogActions
          sx={{
            "@media (max-width: 599px)": {
              flexDirection: "column-reverse",
              alignItems: "stretch",
              "& .MuiButton-root": { width: "100%", marginLeft: 0 },
            },
          }}
        >
          <Button variant="text" onClick={close} sx={{ minHeight: 44 }}>
            Stay here
          </Button>
          <Button
            component={NextLink}
            href={`/analysis?gameId=${addedId}`}
            variant="contained"
            size="hero"
            onClick={close}
            autoFocus
          >
            Review now
          </Button>
        </DialogActions>
      </Dialog>
    );
  }

  return (
    <Dialog
      open={open}
      onClose={close}
      maxWidth="sm"
      fullWidth
      aria-labelledby="load-game-title"
      sx={{
        "& .MuiDialog-container": {
          "@media (min-width: 600px)": { alignItems: "flex-start" },
          "@media (max-width: 599px)": { alignItems: "flex-end" },
        },
        "& .MuiDialog-paper": {
          "@media (min-width: 600px)": { marginTop: "8vh" },
          // A bottom sheet on phones: as tall as its content, never a blank page.
          "@media (max-width: 599px)": {
            margin: 0,
            width: "100%",
            maxWidth: "100%",
            maxHeight: "92dvh",
            borderRadius: "var(--radius-panel) var(--radius-panel) 0 0",
          },
        },
      }}
    >
      <DialogTitle id="load-game-title" sx={{ paddingRight: "64px" }}>
        {setGame ? "Load a game" : "Add a game"}
      </DialogTitle>
      <IconButton
        aria-label="Close"
        onClick={close}
        sx={{
          position: "absolute",
          top: 10,
          right: 10,
          width: 44,
          height: 44,
          color: "var(--color-muted)",
        }}
      >
        <UiIcon name="close" size={20} />
      </IconButton>
      <DialogContent>
        <ToggleButtonGroup
          exclusive
          fullWidth
          value={origin}
          onChange={(_event, next: GameOrigin | null) => chooseOrigin(next)}
          aria-label="Where the game comes from"
          sx={{
            display: "grid",
            gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
            gap: "var(--space-xs)",
            padding: 0,
            background: "transparent",
            marginTop: "var(--space-xs)",
            "& .MuiToggleButtonGroup-grouped": {
              border: "1px solid var(--color-rule) !important",
              borderRadius: "var(--radius-control) !important",
              margin: 0,
              height: "auto",
              minHeight: 76,
              flexDirection: "column",
              gap: "6px",
              background: "var(--color-surface)",
              color: "var(--color-ink-2)",
            },
            "& .MuiToggleButtonGroup-grouped.Mui-selected": {
              background: "var(--color-accent-soft)",
              color: "var(--color-accent-soft-ink)",
              borderColor: "var(--color-accent) !important",
              boxShadow: "inset 0 0 0 1px var(--color-accent)",
            },
            "& .MuiToggleButtonGroup-grouped:focus-visible": {
              outline: "2px solid var(--color-focus)",
              outlineOffset: 2,
            },
          }}
        >
          {(
            [
              [GameOrigin.Pgn, "PGN", "games"],
              [GameOrigin.ChessCom, "Chess.com", "pawn"],
              [GameOrigin.Lichess, "Lichess", "swords"],
            ] as [GameOrigin, string, UiIconName][]
          ).map(([value, text, icon]) => (
            <ToggleButton key={value} value={value}>
              <UiIcon name={icon} size={22} />
              {text}
            </ToggleButton>
          ))}
        </ToggleButtonGroup>
        <Meta
          style={{
            marginTop: "var(--space-md)",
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
        {origin !== GameOrigin.Pgn && busy && !error ? (
          <Box
            role="status"
            sx={{
              marginTop: "var(--space-sm)",
              fontSize: "var(--text-sm)",
              fontWeight: 600,
              color: "var(--color-ink-2)",
            }}
          >
            Adding the game…
          </Box>
        ) : null}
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
      <DialogActions
        sx={{
          "@media (max-width: 599px)": {
            flexDirection: "column-reverse",
            alignItems: "stretch",
            "& .MuiButton-root": { width: "100%" },
          },
        }}
      >
        <Button variant="text" onClick={close} sx={{ minHeight: 44 }}>
          Cancel
        </Button>
        {origin === GameOrigin.Pgn ? (
          <Button
            variant="contained"
            size="hero"
            disabled={busy}
            onClick={() => void submit(pgn)}
          >
            {setGame ? "Load game" : "Add game"}
          </Button>
        ) : null}
      </DialogActions>
    </Dialog>
  );
}
