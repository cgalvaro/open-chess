import { Box, FormControlLabel, Switch } from "@mui/material";
import { useAtomLocalStorage } from "@/hooks/useAtomLocalStorage";
import {
  showBestMoveArrowAtom,
  showPlayerMoveIconAtom,
} from "../analysis/states";

/** The two board marks of the analysis: the best-move arrow and the badge. */
export default function ArrowOptions() {
  const [showArrow, setShowArrow] = useAtomLocalStorage(
    "show-arrow-best-move",
    showBestMoveArrowAtom
  );
  const [showIcon, setShowIcon] = useAtomLocalStorage(
    "show-icon-player-move",
    showPlayerMoveIconAtom
  );

  return (
    <Box
      sx={{ display: "flex", flexDirection: "column", gap: "var(--space-2xs)" }}
    >
      <FormControlLabel
        control={
          <Switch
            checked={showArrow}
            onChange={(_, checked) => setShowArrow(checked)}
          />
        }
        label="Arrow for the engine's best move"
      />
      <FormControlLabel
        control={
          <Switch
            checked={showIcon}
            onChange={(_, checked) => setShowIcon(checked)}
          />
        }
        label="Quality badge on the played move"
      />
    </Box>
  );
}
