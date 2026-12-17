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
  fullWidth?: boolean;
}

export default function LoadGameButton({
  setGame,
  label = "Load a game",
  size,
  variant = "contained",
  fullWidth,
}: LoadGameButtonProps) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button
        variant={variant}
        size={size}
        fullWidth={fullWidth}
        onClick={() => setOpen(true)}
        startIcon={<UiIcon name="upload" size={size === "hero" ? 20 : 15} />}
        sx={{ minHeight: 44 }}
      >
        {label}
      </Button>
      <NewGameDialog
        open={open}
        onClose={() => setOpen(false)}
        setGame={setGame}
      />
    </>
  );
}
