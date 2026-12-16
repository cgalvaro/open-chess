import {
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControl,
  InputLabel,
  MenuItem,
  OutlinedInput,
  Select,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  useMediaQuery,
} from "@mui/material";
import { useRouter } from "next/router";
import { useState } from "react";
import Slider from "@/components/slider";
import { Label, Meta } from "@/components/ui";
import { LADDER, MAIA_DOWNLOAD_MB, STOCKFISH_MAX_ELO } from "@/lib/bots";
import {
  clampStockfishElo,
  parseStartPosition,
  STOCKFISH_FLOOR,
} from "@/sections/play/newSession";
import { BotMark, SideTile } from "./BotMark";

interface Props {
  open: boolean;
  onClose: () => void;
  /** Bots the owner has reached (current and beaten); the others stay hidden. */
  playableIds: string[];
}

type ColorChoice = "white" | "black" | "random";

const TILE_SX = {
  minWidth: 104,
  height: 48,
  paddingX: "var(--space-md)",
  gap: "var(--space-xs)",
  justifyContent: "flex-start",
  fontSize: "var(--text-md)",
} as const;

const ENGINE_NOTE = {
  daro: "Daro engine",
  maia: "Maia, plays like a person",
  stockfish: "Stockfish",
} as const;

/**
 * A game outside the ladder: any opponent already reached, or Stockfish at a
 * chosen strength, with either colour and any starting position. Not rated,
 * and it never changes a match. Take back is allowed.
 */
export function CustomGameDialog({ open, onClose, playableIds }: Props) {
  const router = useRouter();
  const fullScreen = useMediaQuery("(max-width: 599px)");
  const bots = LADDER.filter((b) => playableIds.includes(b.id));
  const [opponent, setOpponent] = useState<string>("stockfish");
  const [elo, setElo] = useState(1500);
  const [color, setColor] = useState<ColorChoice>("white");
  const [position, setPosition] = useState("");
  const [positionError, setPositionError] = useState("");

  const bot = LADDER.find((b) => b.id === opponent);

  const start = () => {
    let fen: string | undefined;
    try {
      fen = parseStartPosition(position);
    } catch (error) {
      setPositionError(
        error instanceof Error && error.message.includes("over")
          ? error.message
          : "This position could not be read. Paste a FEN or a PGN."
      );
      return;
    }
    const query: Record<string, string> = { custom: "1", opponent, color };
    if (!bot) query.elo = String(clampStockfishElo(elo));
    if (fen) query.fen = fen;
    onClose();
    router.push({ pathname: "/play/game", query });
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      maxWidth="sm"
      fullWidth
      fullScreen={fullScreen}
      aria-labelledby="custom-game-title"
    >
      <DialogTitle id="custom-game-title">Custom game</DialogTitle>
      <DialogContent>
        <Box
          sx={{
            display: "grid",
            gap: "var(--space-lg)",
            paddingTop: "var(--space-xs)",
          }}
        >
          <Meta style={{ margin: 0 }}>
            Not rated and outside the ladder. Take back is allowed.
          </Meta>

          <Box sx={{ display: "grid", gap: "var(--space-xs)" }}>
            <FormControl fullWidth size="small">
              <InputLabel id="custom-opponent-label">Opponent</InputLabel>
              <Select
                labelId="custom-opponent-label"
                id="custom-opponent"
                input={<OutlinedInput label="Opponent" />}
                value={opponent}
                onChange={(e) => setOpponent(e.target.value)}
                renderValue={(value) => {
                  const b = LADDER.find((x) => x.id === value);
                  return b ? `${b.name}, ${b.elo}` : "Stockfish";
                }}
              >
                <MenuItem value="stockfish">
                  <Box sx={{ display: "grid" }}>
                    <span>Stockfish</span>
                    <Meta
                      style={{ margin: 0 }}
                    >{`Any strength from ${STOCKFISH_FLOOR}`}</Meta>
                  </Box>
                </MenuItem>
                {bots.map((b) => (
                  <MenuItem key={b.id} value={b.id}>
                    <Box
                      sx={{
                        display: "flex",
                        alignItems: "center",
                        gap: "var(--space-sm)",
                      }}
                    >
                      <BotMark botId={b.id} size={28} />
                      <Box sx={{ display: "grid" }}>
                        <span>
                          {b.name}{" "}
                          <Box
                            component="span"
                            sx={{ color: "var(--color-muted)" }}
                          >
                            {b.elo}
                          </Box>
                        </span>
                        <Meta style={{ margin: 0 }}>
                          {ENGINE_NOTE[b.engine]}
                        </Meta>
                      </Box>
                    </Box>
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
            <Meta style={{ margin: 0 }}>
              {bot
                ? bot.engine === "maia"
                  ? `${bot.name} plays at ${bot.elo} with Maia, which downloads ${MAIA_DOWNLOAD_MB} MB once.`
                  : `${bot.name} plays at ${bot.elo}, with the same openings as on the ladder.`
                : "Opponents appear here once you reach them on the ladder."}
            </Meta>
          </Box>

          {!bot && (
            <Slider
              label="Stockfish strength (Elo)"
              value={elo}
              setValue={setElo}
              min={STOCKFISH_FLOOR}
              max={STOCKFISH_MAX_ELO}
              step={10}
              size={12}
            />
          )}

          <Box>
            <Label
              id="custom-color-label"
              tone="default"
              style={{ marginBottom: 6 }}
            >
              You play
            </Label>
            <ToggleButtonGroup
              exclusive
              value={color}
              onChange={(_, value: ColorChoice | null) => {
                if (value) setColor(value);
              }}
              aria-labelledby="custom-color-label"
              sx={{ flexWrap: "wrap" }}
            >
              <ToggleButton value="white" sx={TILE_SX}>
                <SideTile side="white" /> White
              </ToggleButton>
              <ToggleButton value="black" sx={TILE_SX}>
                <SideTile side="black" /> Black
              </ToggleButton>
              <ToggleButton value="random" sx={TILE_SX}>
                Either
              </ToggleButton>
            </ToggleButtonGroup>
          </Box>

          <TextField
            label="Starting position (optional FEN or PGN)"
            variant="outlined"
            multiline
            minRows={2}
            value={position}
            onChange={(e) => {
              setPosition(e.target.value);
              setPositionError("");
            }}
            error={!!positionError}
            helperText={
              positionError || "Leave empty to start from the usual position."
            }
            slotProps={{
              htmlInput: {
                spellCheck: false,
                style: {
                  fontFamily: "var(--font-outlier)",
                  fontSize: "var(--text-sm)",
                },
              },
            }}
          />
        </Box>
      </DialogContent>
      <DialogActions>
        <Button variant="text" onClick={onClose}>
          Cancel
        </Button>
        <Button variant="contained" onClick={start}>
          Start game
        </Button>
      </DialogActions>
    </Dialog>
  );
}
