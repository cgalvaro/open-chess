import { Box, Button, TextField } from "@mui/material";
import { useMemo, useRef, useState } from "react";
import type { ChangeEvent } from "react";
import { UiIcon } from "@/components/ui";
import { getGameFromPgn } from "@/lib/chess";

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
  const [pasteNote, setPasteNote] = useState("");

  // A quiet read of the text, so the owner sees it is a game before adding.
  const ready = useMemo(() => {
    if (!pgn.trim()) return undefined;
    try {
      const game = getGameFromPgn(pgn);
      const head = game.getHeaders();
      const plies = game.history().length;
      if (!plies) return undefined;
      const who = (n?: string) => (n && n !== "?" ? n : undefined);
      const names =
        who(head.White) && who(head.Black)
          ? `${who(head.White)} against ${who(head.Black)}, `
          : "";
      const moves = Math.ceil(plies / 2);
      return `Ready: ${names}${moves} ${moves === 1 ? "move" : "moves"}.`;
    } catch {
      return undefined;
    }
  }, [pgn]);

  const paste = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text.trim()) {
        setPgn(text);
        setPasteNote("");
      } else setPasteNote("The clipboard is empty.");
    } catch {
      setPasteNote(
        "Your browser blocked reading the clipboard. Paste into the box instead."
      );
    }
  };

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
      {!error && (
        <Box
          role="status"
          sx={{
            display: ready || pasteNote ? "flex" : "none",
            alignItems: "center",
            gap: 0.75,
            fontSize: "var(--text-sm)",
            color: ready
              ? "var(--color-accent-soft-ink)"
              : "var(--color-muted)",
            fontWeight: ready ? 600 : 400,
          }}
        >
          {ready ? <UiIcon name="check" size={16} strokeWidth={2.4} /> : null}
          {ready ?? pasteNote}
        </Box>
      )}
      <Box sx={{ display: "flex", flexWrap: "wrap", gap: "var(--space-xs)" }}>
        <Button
          variant="outlined"
          onClick={() => void paste()}
          startIcon={<UiIcon name="copy" size={16} />}
          sx={{ minHeight: 44 }}
        >
          Paste from clipboard
        </Button>
        <Button
          variant="outlined"
          onClick={() => fileInput.current?.click()}
          startIcon={<UiIcon name="upload" size={16} />}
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
