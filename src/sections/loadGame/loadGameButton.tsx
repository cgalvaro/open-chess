import { Button } from "@mui/material";
import type { ButtonProps } from "@mui/material";
import type { Chess } from "chess.js";
import { useState } from "react";
import { UiIcon } from "@/components/ui";
import NewGameDialog from "./loadGameDialog";

interface LoadGameButtonProps {
  setGame?: (game: Chess, pgn: string) => Promise<void>;
  label?: string;
  size?: ButtonProps["size"];
  variant?: ButtonProps["variant"];
  color?: ButtonProps["color"];
  fullWidth?: boolean;
  /** When given, the parent owns the dialog (so it outlives this button). */
  onOpen?: () => void;
}

export default function LoadGameButton({
  setGame,
  label = "Load a game",
  size,
  variant = "contained",
  color,
  fullWidth,
  onOpen,
}: LoadGameButtonProps) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button
        variant={variant}
        color={color}
        size={size}
        fullWidth={fullWidth}
        onClick={() => (onOpen ? onOpen() : setOpen(true))}
        startIcon={<UiIcon name="upload" size={size === "hero" ? 20 : 15} />}
        sx={{ minHeight: 44 }}
      >
        {label}
      </Button>
      {onOpen ? null : (
        <NewGameDialog
          open={open}
          onClose={() => setOpen(false)}
          setGame={setGame}
        />
      )}
    </>
  );
}
