import { Box, Button, TextField } from "@mui/material";
import { useRef } from "react";
import type { ChangeEvent } from "react";
import { UiIcon } from "@/components/ui";

const PLACEHOLDER = [
  '[White "You"]',
  '[Black "Opponent"]',
  "",
  "1. e4 e5 2. Nf3 Nc6 ...",
].join("\n");

interface GamePgnInputProps {
  pgn: string;
  setPgn: (pgn: string) => void;
  error?: string;
}

export default function GamePgnInput({
  pgn,
  setPgn,
  error,
}: GamePgnInputProps) {
  const fileInput = useRef<HTMLInputElement>(null);

  const onFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.target;
    const file = input.files?.[0];
    if (!file) return;
    try {
      setPgn(await file.text());
    } catch {
      // A file that cannot be read as text does nothing.
    } finally {
      // So the same file can be chosen again.
      input.value = "";
    }
  };

  return (
    <Box sx={{ display: "grid", gap: "var(--space-sm)" }}>
      <TextField
        label="PGN"
        value={pgn}
        onChange={(event) => setPgn(event.target.value)}
        multiline
        minRows={7}
        maxRows={14}
        fullWidth
        variant="outlined"
        placeholder={PLACEHOLDER}
        error={!!error}
        helperText={error || undefined}
        slotProps={{
          htmlInput: {
            "aria-label": "PGN text",
            spellCheck: false,
            sx: {
              fontFamily: "var(--font-mono)",
              fontSize: "var(--text-sm)",
            },
          },
          formHelperText: { role: "alert" },
        }}
      />
      <Box>
        <Button
          variant="outlined"
          size="small"
          onClick={() => fileInput.current?.click()}
          startIcon={<UiIcon name="upload" size={15} />}
          sx={{ minHeight: 44 }}
        >
          Open a .pgn file
        </Button>
        <input
          ref={fileInput}
          type="file"
          accept=".pgn"
          hidden
          data-testid="pgn-file-input"
          onChange={onFile}
        />
      </Box>
    </Box>
  );
}
